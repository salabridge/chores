import {
	choreCompletions,
	choreInstances,
	choreRotationMembers,
	choreRotations,
	choreSkips,
	choreStageProgress,
	choreStages,
	chores,
	householdMembers,
} from '@chore/db';
import { householdStreaks } from '@chore/db/household-streaks';
import {
	chorePeriodStart,
	earliestPeriodStart,
	scheduleAt,
} from '@chore/db/recurrence';
import type { AuthenticatedTx } from '@chore/db/rls';
import { SCREEN_STREAK_LOOKBACK_DAYS, skipKey } from '@chore/db/streaks';
import { and, eq, gte, inArray, isNull, ne } from 'drizzle-orm';
import {
	buildNotes,
	buildWorkload,
	type ChoreStatus,
	type ChoreStatusRow,
	dueText,
	type HouseholdOverview,
	handoffText,
	percentOf,
	rotationChain,
	sortRows,
	type UpcomingRotation,
} from '../overview.ts';
import { choreColumnsWithTotalPoints } from './chore-points.ts';
import { db } from './drizzle.ts';
import { householdClock } from './household-today.ts';

// Reads for the Household Overview (SB-46). Like the rotation loops, the web
// app talks to Postgres as the table owner, so every query is scoped by the
// `householdId` from the caller's own profile and the page load must be
// parent-only.

export async function loadHouseholdOverview(
	householdId: string,
	now: Date = new Date(),
): Promise<HouseholdOverview> {
	const [
		choreRows,
		memberRows,
		rotationRows,
		loopMemberRows,
		{ today },
		streaks,
	] = await Promise.all([
		db
			.select(choreColumnsWithTotalPoints)
			.from(chores)
			.where(
				and(eq(chores.householdId, householdId), isNull(chores.archivedAt)),
			),
		db
			// Removed members (SB-84) too, for the names of what they did today;
			// the workload below lists only current ones.
			.select({
				id: householdMembers.id,
				name: householdMembers.displayName,
				removedAt: householdMembers.removedAt,
			})
			.from(householdMembers)
			.where(eq(householdMembers.householdId, householdId)),
		db
			.select()
			.from(choreRotations)
			.where(eq(choreRotations.householdId, householdId)),
		db
			.select({
				choreId: choreRotationMembers.choreId,
				memberId: choreRotationMembers.memberId,
				position: choreRotationMembers.position,
				eligible: choreRotationMembers.eligible,
				reason: choreRotationMembers.exclusionReason,
			})
			.from(choreRotationMembers)
			.where(eq(choreRotationMembers.householdId, householdId)),
		householdClock(householdId, now),
		// The same family streak (SB-28) the kids see on Today, the Rewards Shop
		// and the Streak tab; see member-stats.ts for why the owner client can
		// run it.
		householdStreaks(db as unknown as AuthenticatedTx, householdId, {
			now,
			lookbackDays: SCREEN_STREAK_LOOKBACK_DAYS,
		}),
	]);

	// Only occurrence windows still open today can have a relevant skip.
	const skipRead = db
		.select({
			choreId: choreSkips.choreId,
			periodStart: choreSkips.periodStart,
		})
		.from(choreSkips)
		.where(
			and(
				eq(choreSkips.householdId, householdId),
				gte(choreSkips.periodStart, earliestPeriodStart(choreRows, today)),
			),
		);

	const names = new Map(memberRows.map((m) => [m.id, m.name]));
	const rotations = new Map(rotationRows.map((r) => [r.choreId, r]));
	const choreById = new Map(choreRows.map((c) => [c.id, c]));

	// Today's period for each chore; a chore that doesn't occur today (a
	// weekends chore on a weekday) isn't due, so it has no row.
	// A skipped rotation turn has already moved on, so its loop stays listed.
	const dueChores = choreRows.flatMap((chore) => {
		const periodStart = chorePeriodStart(chore.frequency, today, chore);
		if (!periodStart) return [];
		return [{ chore, periodStart }];
	});
	const choreIds = dueChores.map((d) => d.chore.id);

	const [skips, instances, stages] = await Promise.all([
		skipRead,
		choreIds.length
			? db
					.select()
					.from(choreInstances)
					.where(
						and(
							eq(choreInstances.householdId, householdId),
							inArray(choreInstances.choreId, choreIds),
							gte(
								choreInstances.periodStart,
								earliestPeriodStart(choreRows, today),
							),
						),
					)
			: Promise.resolve([]),
		choreIds.length
			? db
					.select({ id: choreStages.id, choreId: choreStages.choreId })
					.from(choreStages)
					.where(
						and(
							eq(choreStages.householdId, householdId),
							inArray(choreStages.choreId, choreIds),
						),
					)
			: Promise.resolve([]),
	]);
	const skipped = new Set(skips.map((s) => skipKey(s.choreId, s.periodStart)));

	const visibleDueChores = dueChores.filter(
		({ chore, periodStart }) =>
			chore.type !== 'personal' || !skipped.has(skipKey(chore.id, periodStart)),
	);

	const instanceByChore = new Map(
		instances.flatMap((i) => {
			const due = visibleDueChores.find((d) => d.chore.id === i.choreId);
			return due && due.periodStart === i.periodStart
				? [[i.choreId, i] as const]
				: [];
		}),
	);
	const instanceIds = [...instanceByChore.values()].map((i) => i.id);

	const [completions, progress] = instanceIds.length
		? await Promise.all([
				db
					.select({
						id: choreCompletions.id,
						instanceId: choreCompletions.instanceId,
						memberId: choreCompletions.memberId,
						doneByMemberId: choreCompletions.doneByMemberId,
						status: choreCompletions.approvalStatus,
						escalatedAt: choreCompletions.escalatedAt,
					})
					.from(choreCompletions)
					.where(
						and(
							eq(choreCompletions.householdId, householdId),
							inArray(choreCompletions.instanceId, instanceIds),
							isNull(choreCompletions.reopenedAt),
							// A declined favour isn't open (SB-79).
							ne(choreCompletions.approvalStatus, 'declined'),
						),
					),
				db
					.select({ instanceId: choreStageProgress.instanceId })
					.from(choreStageProgress)
					.where(
						and(
							eq(choreStageProgress.householdId, householdId),
							inArray(choreStageProgress.instanceId, instanceIds),
						),
					),
			])
		: [[], []];

	// Only approved completions make a chore done (and reopenable); a favour
	// waiting for an OK (SB-79) is reported separately.
	const approved = completions.filter((c) => c.status === 'approved');
	const pendingByInstance = new Map(
		completions.flatMap((c) =>
			c.status === 'pending' ? [[c.instanceId, c] as const] : [],
		),
	);
	const completionByInstance = new Map(
		approved.map((c) => [c.instanceId, c.id]),
	);
	// Whoever did it: the doer when someone did it for the assignee (SB-74).
	const completerByInstance = new Map(
		approved.map((c) => [c.instanceId, c.doneByMemberId ?? c.memberId]),
	);
	const doerByInstance = new Map(
		approved.flatMap((c) =>
			c.doneByMemberId ? [[c.instanceId, c.doneByMemberId] as const] : [],
		),
	);
	const stageCount = (choreId: string) =>
		stages.filter((s) => s.choreId === choreId).length;
	const doneCount = (instanceId: string) =>
		progress.filter((p) => p.instanceId === instanceId).length;

	const rows: ChoreStatusRow[] = visibleDueChores.map(({ chore }) => {
		const instance = instanceByChore.get(chore.id) ?? null;
		const rotation = rotations.get(chore.id) ?? null;
		const isLoop = chore.type === 'rotation';
		const completionId = instance
			? (completionByInstance.get(instance.id) ?? null)
			: null;
		const total = stageCount(chore.id);
		const done = instance ? doneCount(instance.id) : 0;

		const assigneeId = isLoop
			? (instance?.assignedMemberId ?? rotation?.currentMemberId ?? null)
			: (instance?.assignedMemberId ?? chore.assignedMemberId);
		const assigneeName = assigneeId ? (names.get(assigneeId) ?? null) : null;
		const doerId =
			instance && completionId ? doerByInstance.get(instance.id) : undefined;
		const doerName = doerId ? names.get(doerId) : undefined;
		const pending = instance ? pendingByInstance.get(instance.id) : undefined;
		const pendingDoerName = pending?.doneByMemberId
			? names.get(pending.doneByMemberId)
			: undefined;
		const pendingFavour = pending
			? {
					completionId: pending.id,
					doneBy:
						pending.doneByMemberId && pendingDoerName
							? { memberId: pending.doneByMemberId, name: pendingDoerName }
							: null,
					escalated: pending.escalatedAt !== null,
				}
			: null;

		let status: ChoreStatus = 'todo';
		if (completionId) status = 'completed';
		else if (total > 0 && done > 0) status = 'staged';
		else if (isLoop) status = 'active-turn';

		const due = dueText({
			today,
			status,
			stageProgress: total > 0 ? { done, total } : null,
			dueLabel: chore.dueLabel,
			dueTime: chore.dueTime,
			weekdays: chore.weekdays,
			intervalWeeks: chore.intervalWeeks,
			anchorDate: chore.anchorDate,
			dayOfMonth: chore.dayOfMonth,
			dueWeekday: chore.dueWeekday,
			...scheduleAt(chore.frequency, today, chore),
		});
		const owner = isLoop
			? (rotation?.scopeLabel ?? 'Household rotation')
			: assigneeName
				? `${assigneeName}'s personal chore`
				: 'Personal chore';

		return {
			choreId: chore.id,
			instanceId: instance?.id ?? null,
			completionId,
			title: chore.title,
			context: `${owner} • ${due}`,
			assignee:
				assigneeId && assigneeName
					? { memberId: assigneeId, name: assigneeName }
					: null,
			doneBy: doerId && doerName ? { memberId: doerId, name: doerName } : null,
			pendingFavour,
			status,
			points: chore.points,
			isLoop,
		};
	});

	const sorted = sortRows(rows.sort((a, b) => a.title.localeCompare(b.title)));

	const loopRows = sorted.filter((r) => r.isLoop);
	const dueSoon = loopRows.filter((r) => r.status !== 'completed');
	const completedToday = sorted.filter((r) => r.status === 'completed').length;

	const exclusions = loopMemberRows
		.filter((e) => !e.eligible)
		.flatMap((e) => {
			const member = names.get(e.memberId);
			const chore = choreById.get(e.choreId);
			return member && chore
				? [
						`${member} is excluded from ${chore.title}${e.reason ? `: ${e.reason}` : ''}.`,
					]
				: [];
		});

	// Who did (or holds) each of today's chores. A finished chore counts for
	// whoever completed it: a loop's turn has already moved on, and a chore done
	// as a favour (SB-74) counts for the doer.
	const workload = buildWorkload(
		memberRows.filter((m) => m.removedAt === null),
		sorted.flatMap((r) => {
			const done = r.status === 'completed';
			const completer = r.instanceId
				? completerByInstance.get(r.instanceId)
				: null;
			const memberId = done
				? (completer ?? r.assignee?.memberId)
				: r.assignee?.memberId;
			return memberId ? [{ memberId, title: r.title, done }] : [];
		}),
	);

	const rowByChore = new Map(sorted.map((r) => [r.choreId, r]));
	const upcoming: UpcomingRotation[] = rotationRows
		.flatMap((rotation) => {
			const chore = choreById.get(rotation.choreId);
			if (!chore || !rotation.currentMemberId) return [];
			const row = rowByChore.get(chore.id);
			const dueToday = !!row && row.status !== 'completed';
			// No row at all means the chore doesn't occur today (a weekends chore on a
			// weekday), which is not the same as today's turn being done.
			const doneToday = row?.status === 'completed';
			const { order, resetAt } = rotationChain(
				loopMemberRows
					.filter((m) => m.choreId === chore.id)
					.flatMap((m) => {
						const name = names.get(m.memberId);
						return name ? [{ ...m, name }] : [];
					}),
				rotation.currentMemberId,
			);
			return [
				{
					choreId: chore.id,
					title: chore.title,
					handoff: handoffText({
						today,
						dueToday,
						doneToday,
						dueTime: chore.dueTime,
						dueLabel: chore.dueLabel,
						frequency: chore.frequency,
						frequencyHistory: chore.frequencyHistory,
						weekdays: chore.weekdays,
						intervalWeeks: chore.intervalWeeks,
						anchorDate: chore.anchorDate,
						dayOfMonth: chore.dayOfMonth,
						dueWeekday: chore.dueWeekday,
					}),
					dueToday,
					order,
					resetAt,
				},
			];
		})
		.sort(
			(a, b) =>
				Number(b.dueToday) - Number(a.dueToday) ||
				a.title.localeCompare(b.title),
		);

	const currentTurn = new Map(
		rotationRows.flatMap((r) => {
			const name = r.currentMemberId ? names.get(r.currentMemberId) : null;
			return name ? [[r.choreId, name] as const] : [];
		}),
	);
	const notes = buildNotes({ exclusions, rows: sorted, currentTurn });

	return {
		workload,
		rotations: upcoming,
		notes,
		rows: sorted,
		stats: {
			totalChores: choreRows.length,
			sharedLoops: choreRows.filter((c) => c.type === 'rotation').length,
			personalChores: choreRows.filter((c) => c.type === 'personal').length,
			activeRotations: rotationRows.filter((r) => r.currentMemberId).length,
			rotationsDueSoon: dueSoon.length,
			dueSoonTitles: dueSoon.map((r) => r.title),
			completedToday,
			dueToday: sorted.length,
			completedPercent: percentOf(completedToday, sorted.length),
			streakDays: streaks.family.days,
			exceptions: exclusions.length,
			firstException: exclusions[0] ?? null,
		},
	};
}
