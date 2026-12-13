import {
	choreCompletions,
	choreInstances,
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

// The read behind the parent Chores page's week view (SB-106). As with the
// other web-side modules, the web app talks to Postgres as the table owner, so
// RLS doesn't apply: every query is scoped by the caller's household, and the
// page load must be parent-only.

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

	const [data, pointRows, members] = await Promise.all([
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
	]);

	const choreIds = data.chores.map((c) => c.id);
	// Only approved, open completions count as done (a pending favour or a
	// reopened completion doesn't).
	const completions = choreIds.length
		? await db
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
		: [];

	return buildChoresWeek({
		...data,
		today,
		weekStart,
		points: Object.fromEntries(pointRows.map((r) => [r.id, r.points])),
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
