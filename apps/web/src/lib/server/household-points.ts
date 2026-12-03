import { sql } from 'drizzle-orm';
import type { MemberPointsTotal, PointsActivity } from '../household-points.ts';
import { db } from './drizzle.ts';

const PAGE_SIZE = 25;

/** The same ledger sum as memberPointsBalance, and the same net rule as memberWeekPoints. */
export async function loadPointsTotals(
	householdId: string,
	since: Date | null,
) {
	const { rows } = await db.execute<MemberPointsTotal>(sql`
		select m.id, m.display_name as "displayName",
			m.avatar_color as "avatarColor", m.avatar_initial as "avatarInitial",
			coalesce(sum(l.delta), 0)::int as balance,
			greatest(0, coalesce(sum(l.delta) filter (
				where l.reason in ('completion', 'reversal')
				${since ? sql`and l.created_at >= ${since.toISOString()}::timestamptz` : sql.empty()}
			), 0))::int as earned
		from household_members m
		left join points_ledger l on l.member_id = m.id and l.household_id = m.household_id
		where m.household_id = ${householdId} and m.removed_at is null
		group by m.id
		order by balance desc, m.display_name, m.id
	`);
	return rows;
}

export async function loadPointsActivity({
	householdId,
	since,
	memberId,
	before,
}: {
	householdId: string;
	since: Date | null;
	memberId: string | null;
	before: string | null;
}) {
	// The cursor is an entry ID. Compare its timestamp inside Postgres so rows
	// with the same millisecond keep their full timestamp precision.
	const { rows } = await db.execute<PointsActivity>(sql`
		with activity_page as (
			select l.* from points_ledger l
			where l.household_id = ${householdId}
				${since ? sql`and l.created_at >= ${since.toISOString()}::timestamptz` : sql.empty()}
				${memberId ? sql`and l.member_id = ${memberId}` : sql.empty()}
				${
					before
						? sql`
					and (l.created_at, l.id) < (
						select cursor_row.created_at, cursor_row.id from points_ledger cursor_row
						where cursor_row.id = ${before} and cursor_row.household_id = ${householdId}
					)`
						: sql.empty()
				}
			order by l.created_at desc, l.id desc
			limit ${PAGE_SIZE + 1}
		)
		select l.id, l.created_at::text as "createdAt", l.delta, l.reason,
			l.adjustment_kind as "adjustmentKind", l.note,
			json_build_object(
				'id', m.id, 'displayName', m.display_name,
				'avatarColor', m.avatar_color, 'avatarInitial', m.avatar_initial
			) as member,
			c.title as "choreTitle", s.title as "stageTitle", r.reward_title as "rewardTitle",
			case when cc.done_by_member_id is not null
				or ci.assigned_member_id <> l.member_id then m.display_name end as "doneByName",
			assignee.display_name as "assigneeName",
			coalesce(actor.display_name, auth_actor.name) as "actorName"
		from activity_page l
		join household_members m on m.id = l.member_id and m.household_id = l.household_id
		left join chore_completions cc on cc.id = l.completion_id and cc.household_id = l.household_id
		left join chore_instances ci on ci.id = l.stage_instance_id and ci.household_id = l.household_id
		left join chore_stages s on s.id = l.stage_id and s.household_id = l.household_id
		left join chores c on c.id = coalesce(cc.chore_id, ci.chore_id, s.chore_id)
			and c.household_id = l.household_id
		left join household_members assignee on assignee.id = coalesce(cc.member_id, ci.assigned_member_id)
			and assignee.household_id = l.household_id
		left join reward_claims r on r.id = l.reward_claim_id and r.household_id = l.household_id
		left join household_members actor on actor.user_id = l.created_by and actor.household_id = l.household_id
		left join neon_auth."user" auth_actor on auth_actor.id = l.created_by
		order by l.created_at desc, l.id desc
	`);
	const entries = rows.slice(0, PAGE_SIZE).map((row) => ({
		...row,
		createdAt: new Date(row.createdAt).toISOString(),
	}));
	return {
		entries,
		next: rows.length > PAGE_SIZE ? entries.at(-1)?.id : undefined,
	};
}
