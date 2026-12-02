ALTER TABLE "chores" ADD COLUMN "frequency_history" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
GRANT UPDATE (frequency_history) ON public.chores TO authenticated_backend;
--> statement-breakpoint

-- Member removal must use the schedule that owned the instance, including
-- a first weekly/monthly window shortened by a frequency change.
CREATE FUNCTION app.chore_period_end(chore public.chores, start_date date)
RETURNS date LANGUAGE plpgsql IMMUTABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
	schedule jsonb;
	kind text;
	anchor date;
	length integer;
BEGIN
	SELECT era INTO schedule
	FROM jsonb_array_elements(chore.frequency_history) WITH ORDINALITY AS history(era, position)
	WHERE start_date < (era->>'until')::date
	ORDER BY position LIMIT 1;
	kind := coalesce(schedule->>'frequency', chore.frequency::text);
	IF kind = 'weekly' THEN
		RETURN start_date + (7 - extract(isodow FROM start_date)::integer);
	ELSIF kind = 'monthly' THEN
		RETURN (date_trunc('month', start_date) + interval '1 month - 1 day')::date;
	ELSIF kind = 'every_n_weeks' THEN
		IF schedule IS NULL THEN
			anchor := chore.anchor_date;
			length := chore.interval_weeks * 7;
		ELSE
			anchor := (schedule->>'anchorDate')::date;
			length := (schedule->>'intervalWeeks')::integer * 7;
		END IF;
		anchor := anchor - (extract(isodow FROM anchor)::integer - 1);
		RETURN anchor + ((start_date - anchor) / length + 1) * length - 1;
	END IF;
	RETURN start_date;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION app.remove_household_member(
	member uuid,
	move_points_to uuid DEFAULT NULL,
	acting_as uuid DEFAULT NULL
) RETURNS integer
	LANGUAGE plpgsql VOLATILE SECURITY DEFINER
	SET search_path = pg_catalog, public
	AS $$
	DECLARE
		uid uuid := app.current_user_id();
		target public.household_members%ROWTYPE;
		actor public.household_members%ROWTYPE;
		recipient public.household_members%ROWTYPE;
		hh_timezone text;
		today date;
		balance bigint;
		moved integer := 0;
	BEGIN
		IF uid IS NULL THEN
			RAISE EXCEPTION 'not signed in'
				USING ERRCODE = '42501', HINT = 'not-signed-in';
		END IF;

		-- Unlocked: is the caller in the member's household at all?
		SELECT * INTO target FROM public.household_members m
		WHERE m.id = member AND m.removed_at IS NULL;
		IF NOT FOUND OR NOT app.is_household_member(target.household_id) THEN
			RAISE EXCEPTION 'member not found'
				USING ERRCODE = 'P0002', HINT = 'member-not-found';
		END IF;
		IF NOT app.is_household_parent(target.household_id) THEN
			RAISE EXCEPTION 'only a parent can remove a member'
				USING ERRCODE = '42501', HINT = 'not-parent';
		END IF;

		SELECT h.timezone INTO hh_timezone FROM public.households h
		WHERE h.id = target.household_id
		FOR UPDATE;

		-- Again under the locks: the member and the caller as they are now.
		SELECT * INTO target FROM public.household_members m
		WHERE m.id = member AND m.removed_at IS NULL
		FOR UPDATE;
		IF NOT FOUND THEN
			RAISE EXCEPTION 'member not found'
				USING ERRCODE = 'P0002', HINT = 'member-not-found';
		END IF;
		SELECT * INTO actor FROM public.household_members m
		WHERE m.household_id = target.household_id AND m.user_id = uid
			AND m.removed_at IS NULL;
		IF NOT FOUND OR actor.role NOT IN ('owner', 'parent') THEN
			RAISE EXCEPTION 'only a parent can remove a member'
				USING ERRCODE = '42501', HINT = 'not-parent';
		END IF;
		IF acting_as IS NOT NULL AND acting_as <> actor.id THEN
			RAISE EXCEPTION 'leave the kid profile to remove a member'
				USING ERRCODE = '42501', HINT = 'kid-profile';
		END IF;
		IF target.id = actor.id THEN
			RAISE EXCEPTION 'you can''t remove yourself'
				USING ERRCODE = '22023', HINT = 'self';
		END IF;
		IF target.role <> 'kid' AND actor.role <> 'owner' THEN
			RAISE EXCEPTION 'only an owner can remove a parent'
				USING ERRCODE = '42501', HINT = 'not-owner';
		END IF;
		IF target.role = 'owner' AND NOT EXISTS (
			SELECT 1 FROM public.household_members o
			WHERE o.household_id = target.household_id AND o.role = 'owner'
				AND o.removed_at IS NULL AND o.id <> target.id
		) THEN
			RAISE EXCEPTION 'the household''s only owner can''t be removed'
				USING ERRCODE = '22023', HINT = 'last-owner';
		END IF;

		IF move_points_to IS NOT NULL THEN
			SELECT * INTO recipient FROM public.household_members m
			WHERE m.id = move_points_to AND m.household_id = target.household_id
				AND m.removed_at IS NULL AND m.role = 'kid' AND m.id <> target.id;
			IF NOT FOUND OR target.role <> 'kid' THEN
				RAISE EXCEPTION 'points can only move from a kid to another kid in the household'
					USING ERRCODE = '22023', HINT = 'invalid-recipient';
			END IF;

			SELECT coalesce(sum(l.delta), 0) INTO balance FROM public.points_ledger l
			WHERE l.member_id = target.id AND l.household_id = target.household_id;
			moved := greatest(least(balance, 2147483647), -2147483648)::integer;
			IF moved <> 0 THEN
				-- `transfer`, so the web app's bonus-points list leaves them out
				-- (it isn't a gift).
				INSERT INTO public.points_ledger (
					household_id, member_id, delta, reason, adjustment_kind, note, created_by
				)
				VALUES
					(target.household_id, target.id, -moved, 'adjustment', 'transfer',
					 left('Moved from ' || target.display_name || ' to ' || recipient.display_name || ' (duplicate profile)', 200),
					 uid),
					(target.household_id, recipient.id, moved, 'adjustment', 'transfer',
					 left('Moved from ' || target.display_name || ' (duplicate profile)', 200),
					 uid);
			END IF;
		END IF;

		-- Pending favours involving them: lock the instances, then decline.
		PERFORM 1 FROM public.chore_instances ci
		WHERE ci.id IN (
			SELECT cc.instance_id FROM public.chore_completions cc
			WHERE cc.household_id = target.household_id
				AND cc.approval_status = 'pending'
				AND (cc.member_id = target.id OR cc.done_by_member_id = target.id)
		)
		ORDER BY ci.id
		FOR UPDATE;
		DELETE FROM public.chore_stage_progress sp
		USING public.chore_completions cc
		WHERE cc.household_id = target.household_id
			AND cc.approval_status = 'pending'
			AND (cc.member_id = target.id OR cc.done_by_member_id = target.id)
			AND sp.instance_id = cc.instance_id
			AND sp.completed_by_member_id IS NOT DISTINCT FROM cc.done_by_member_id;
		UPDATE public.chore_completions cc
		SET approval_status = 'declined', decided_by_member_id = actor.id, decided_at = now()
		WHERE cc.household_id = target.household_id
			AND cc.approval_status = 'pending'
			AND (cc.member_id = target.id OR cc.done_by_member_id = target.id);

		-- Out of every rotation; the 0009 trigger hands their turn on.
		DELETE FROM public.chore_rotation_members rm
		WHERE rm.member_id = target.id AND rm.household_id = target.household_id;

		UPDATE public.chores c
		SET assigned_member_id = NULL, updated_at = now()
		WHERE c.household_id = target.household_id AND c.assigned_member_id = target.id;

		-- Their open instances from today on: the rotation's turn now, or nobody.
		today := (now() AT TIME ZONE hh_timezone)::date;
		PERFORM 1 FROM public.chore_instances ci
		WHERE ci.household_id = target.household_id AND ci.assigned_member_id = target.id
		ORDER BY ci.id
		FOR UPDATE;
		UPDATE public.chore_instances ci
		SET assigned_member_id = (
				SELECT r.current_member_id FROM public.chore_rotations r
				WHERE r.chore_id = ci.chore_id
			)
		FROM public.chores c
		WHERE c.id = ci.chore_id
			AND ci.household_id = target.household_id
			AND ci.assigned_member_id = target.id
			-- Include any occurrence window that is still open today.
			AND app.chore_period_end(c, ci.period_start) >= today
			AND NOT EXISTS (
				SELECT 1 FROM public.chore_completions cc
				WHERE cc.instance_id = ci.id
					AND cc.reopened_at IS NULL
					AND cc.approval_status <> 'declined'
			);

		UPDATE public.chore_reminders cr
		SET dismissed_at = now()
		WHERE cr.household_id = target.household_id
			AND cr.assignee_member_id = target.id
			AND cr.dismissed_at IS NULL;

		IF target.user_id IS NOT NULL THEN
			DELETE FROM public.household_invites i
			WHERE i.household_id = target.household_id
				AND i.invited_by = target.user_id
				AND i.accepted_at IS NULL;
			UPDATE public.device_profiles d
			SET active_member_id = NULL
			WHERE d.user_id = target.user_id AND d.active_member_id IS NOT NULL;
		END IF;
		UPDATE public.device_profiles d
		SET active_member_id = NULL
		WHERE d.active_member_id = target.id;
		DELETE FROM public.household_member_pins p WHERE p.member_id = target.id;

		UPDATE public.household_members m
		SET removed_at = now(), user_id = NULL, updated_at = now()
		WHERE m.id = target.id;

		RETURN moved;
	END
	$$;
