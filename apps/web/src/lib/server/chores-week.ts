import {
	choreCompletions,
	choreInstances,
	choreStageProgress,
	choreStages,
	chores,
	householdMembers,
} from '@chore/db';
import { addDays, earliestPeriodStart } from '@chore/db/recurrence';
import { and, eq, gte, inArray, isNull, lte } from 'drizzle-orm';
import {
	buildChoresWeek,
	type ChoresWeek,
	parseWeekParam,
	type WeekMember,
} from '../chores-week.ts';
import { loadCalendarData } from './calendar.ts';
import { choreTotalPoints } from './chore-points.ts';
import { db } from './drizzle.ts';
import { householdClock } from './household-today.ts';

// The read behind the Chore week (SB-106), the Today tab's Week view. As with
// the other web-side modules, the web app talks to Postgres as the table
// owner, so RLS doesn't apply: every query is scoped by the household, which
// must be the one of the caller's own profile. Any member may see the whole
// household's week, as the Whole family scope does.

/**
 * One week of the household's chores. `weekParam` is the page's `week` query
 * parameter: any date in the week, or missing/invalid for the current week,
 * in the household's time zone.
 */
export async function loadChoresWeek(
	householdId: string,
	weekParam: string | null,
	now: Date = new Date(),
): Promise<ChoresWeek> {
	const { today } = await householdClock(householdId, now);
	const weekStart = parseWeekParam(weekParam, today);
	const weekEnd = addDays(weekStart, 6);
	// A future week's forecast walks forward from today's turn.
	const from = today < weekStart ? today : weekStart;

	const [data, pointRows, members, stageRows] = await Promise.all([
		loadCalendarData(householdId, { from, to: weekEnd }),
		db
			.select({ id: chores.id, points: choreTotalPoints })
			.from(chores)
			.where(
				and(eq(chores.householdId, householdId), isNull(chores.archivedAt)),
			),
		db
			.select({
				id: householdMembers.id,
				name: householdMembers.displayName,
				role: householdMembers.role,
				avatarColor: householdMembers.avatarColor,
				avatarInitial: householdMembers.avatarInitial,
			})
			.from(householdMembers)
			.where(
				and(
					eq(householdMembers.householdId, householdId),
					isNull(householdMembers.removedAt),
				),
			),
		db
			.select({ choreId: choreStages.choreId })
			.from(choreStages)
			.where(eq(choreStages.householdId, householdId)),
	]);

	const choreIds = data.chores.map((c) => c.id);
	const weekPeriods = and(
		eq(choreInstances.householdId, householdId),
		inArray(choreInstances.choreId, choreIds),
		gte(
			choreInstances.periodStart,
			earliestPeriodStart(data.chores, weekStart),
		),
		lte(choreInstances.periodStart, weekEnd),
	);
	// Stages ticked off per period, for "In Progress" and "Stage 2 of 3".
	const progressRead = choreIds.length
		? db
				.select({
					choreId: choreInstances.choreId,
					periodStart: choreInstances.periodStart,
				})
				.from(choreStageProgress)
				.innerJoin(
					choreInstances,
					eq(choreInstances.id, choreStageProgress.instanceId),
				)
				.where(weekPeriods)
		: Promise.resolve([]);
	// Only approved, open completions count as done (a pending favour or a
	// reopened completion doesn't).
	const completionRead = choreIds.length
		? db
				.select({
					choreId: choreInstances.choreId,
					periodStart: choreInstances.periodStart,
					memberId: choreCompletions.memberId,
					doneByMemberId: choreCompletions.doneByMemberId,
				})
				.from(choreCompletions)
				.innerJoin(
					choreInstances,
					eq(choreInstances.id, choreCompletions.instanceId),
				)
				.where(
					and(
						eq(choreCompletions.householdId, householdId),
						inArray(choreCompletions.choreId, choreIds),
						eq(choreCompletions.approvalStatus, 'approved'),
						isNull(choreCompletions.reopenedAt),
						gte(
							choreInstances.periodStart,
							earliestPeriodStart(data.chores, weekStart),
						),
						lte(choreInstances.periodStart, weekEnd),
					),
				)
		: Promise.resolve([]);
	const [completions, progress] = await Promise.all([
		completionRead,
		progressRead,
	]);

	const count = (keys: string[]) => {
		const counts: Record<string, number> = {};
		for (const key of keys) counts[key] = (counts[key] ?? 0) + 1;
		return counts;
	};

	return buildChoresWeek({
		...data,
		today,
		weekStart,
		points: Object.fromEntries(pointRows.map((r) => [r.id, r.points])),
		stageTotals: count(stageRows.map((s) => s.choreId)),
		stageProgress: count(progress.map((p) => `${p.choreId}|${p.periodStart}`)),
		completions: completions.map((c) => ({
			choreId: c.choreId,
			periodStart: c.periodStart,
			doneById: c.doneByMemberId ?? c.memberId,
		})),
		members: members.map(
			(m): WeekMember => ({ ...m, role: m.role as WeekMember['role'] }),
		),
	});
}
