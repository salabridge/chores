import {
	choreInstances,
	choreRotationMembers,
	choreRotations,
	chores,
	householdCalendarTokens,
	householdMembers,
	households,
} from '@chore/db';
import {
	createCalendarToken,
	isCalendarToken,
	isMemberCalendarToken,
	memberCalendarToken,
} from '@chore/db/calendar-token';
import { earliestPeriodStart, localDate } from '@chore/db/recurrence';
import { and, eq, gte, inArray, isNull, lte } from 'drizzle-orm';
import {
	buildCalendar,
	type CalendarChore,
	type CalendarInput,
	feedRange,
	type OccurrenceRange,
} from '../calendar.ts';
import { db } from './drizzle.ts';
import { listHouseholdMembers } from './members.ts';

// The household calendar feed (SB-101). As with the other web-side modules, the
// web app talks to Postgres as the table owner, so RLS doesn't apply: the
// parent-facing functions are scoped by the household of the caller's own
// profile (the remote functions that call them require a parent), and the
// public feed is scoped by the token alone.

/** Where the feed lives, relative to the site. The token is the whole credential. */
export const calendarPath = (token: string) => `/calendar/${token}.ics`;

/** One member's feed, relative to the site (SB-105). */
export const memberCalendarPath = (memberId: string, householdToken: string) =>
	`/calendar/${memberId}/${memberCalendarToken(householdToken, memberId)}.ics`;

/** A person's own calendar link, for Account. */
export interface MemberCalendarLink {
	id: string;
	name: string;
	url: string;
}

/** A calendar link for each current member of the household, in Members order. */
export async function memberCalendarLinks(
	householdId: string,
	householdToken: string,
	site: URL,
): Promise<MemberCalendarLink[]> {
	const members = await listHouseholdMembers(householdId);
	return members.map((m) => ({
		id: m.id,
		name: m.displayName,
		url: new URL(memberCalendarPath(m.id, householdToken), site).href,
	}));
}

/**
 * The household's token, made on first use. One statement, so two parents
 * opening Account at once can't each make a different one.
 */
export async function getOrCreateCalendarToken(
	householdId: string,
	userId: string,
): Promise<string> {
	const read = async () =>
		(
			await db
				.select({ token: householdCalendarTokens.token })
				.from(householdCalendarTokens)
				.where(eq(householdCalendarTokens.householdId, householdId))
		)[0]?.token;
	// Read first: the row almost always exists, and this runs on every Account view.
	const existing = await read();
	if (existing) return existing;
	await db
		.insert(householdCalendarTokens)
		.values({
			householdId,
			token: createCalendarToken(),
			createdBy: userId,
		})
		.onConflictDoNothing({ target: householdCalendarTokens.householdId });
	const token = await read();
	// The insert above guarantees a row unless the household was just deleted.
	if (!token) throw new Error('Calendar token is missing');
	return token;
}

/** Replaces the token, which stops the old link working. Returns the new one. */
export async function regenerateCalendarToken(
	householdId: string,
	userId: string,
): Promise<string> {
	const token = createCalendarToken();
	await db
		.insert(householdCalendarTokens)
		.values({ householdId, token, createdBy: userId })
		.onConflictDoUpdate({
			target: householdCalendarTokens.householdId,
			set: { token, createdBy: userId, rotatedAt: new Date() },
		});
	return token;
}

/**
 * The feed for a calendar token, or null when the token doesn't belong to a
 * household (wrong shape, never issued, or since regenerated).
 */
export async function loadCalendarFeed(
	token: string,
	now: Date = new Date(),
): Promise<string | null> {
	if (!isCalendarToken(token)) return null;
	const [owner] = await db
		.select({
			householdId: householdCalendarTokens.householdId,
			name: households.name,
			timeZone: households.timezone,
		})
		.from(householdCalendarTokens)
		.innerJoin(
			households,
			eq(households.id, householdCalendarTokens.householdId),
		)
		.where(eq(householdCalendarTokens.token, token));
	if (!owner) return null;
	return householdFeed(owner, now, null);
}

/** What a `household_members.id` looks like, so malformed paths skip the database. */
const MEMBER_ID =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * One member's feed (SB-105): their chores only. Null unless `memberId` is a
 * current member and `token` is their token under the household's live one.
 */
export async function loadMemberCalendarFeed(
	memberId: string,
	token: string,
	now: Date = new Date(),
): Promise<string | null> {
	if (!MEMBER_ID.test(memberId) || !isCalendarToken(token)) return null;
	const [owner] = await db
		.select({
			householdId: householdMembers.householdId,
			name: households.name,
			timeZone: households.timezone,
			householdToken: householdCalendarTokens.token,
		})
		.from(householdMembers)
		.innerJoin(households, eq(households.id, householdMembers.householdId))
		.innerJoin(
			householdCalendarTokens,
			eq(householdCalendarTokens.householdId, householdMembers.householdId),
		)
		.where(
			and(
				eq(householdMembers.id, memberId),
				isNull(householdMembers.removedAt),
			),
		);
	if (!owner || !isMemberCalendarToken(owner.householdToken, memberId, token))
		return null;
	return householdFeed(owner, now, memberId);
}

/** The household's feed, or one member's when `memberId` is set. */
async function householdFeed(
	owner: { householdId: string; name: string; timeZone: string },
	now: Date,
	memberId: string | null,
): Promise<string> {
	const today = localDate(owner.timeZone, now);
	const data = await loadCalendarData(owner.householdId, feedRange(today));
	return buildCalendar({
		householdName: owner.name,
		timeZone: owner.timeZone,
		today,
		now,
		...data,
		memberId,
	});
}

/** The rows `choreOccurrences` needs to list a household's chores. */
export type CalendarData = Pick<
	CalendarInput,
	'chores' | 'rotations' | 'instances' | 'memberNames'
>;

/**
 * The household's unarchived chores, rotations and member names, plus the
 * turns fixed for periods overlapping `range`. Shared by the feed and the
 * parent Chores page's week view (SB-106), so the two never disagree.
 */
export async function loadCalendarData(
	householdId: string,
	range: OccurrenceRange,
): Promise<CalendarData> {
	const [choreRows, members, rotationRows, loopRows] = await Promise.all([
		db
			.select({
				id: chores.id,
				title: chores.title,
				description: chores.description,
				type: chores.type,
				frequency: chores.frequency,
				frequencyHistory: chores.frequencyHistory,
				weekdays: chores.weekdays,
				intervalWeeks: chores.intervalWeeks,
				anchorDate: chores.anchorDate,
				dayOfMonth: chores.dayOfMonth,
				dueTime: chores.dueTime,
				dueLabel: chores.dueLabel,
				dueWeekday: chores.dueWeekday,
				assignedMemberId: chores.assignedMemberId,
				updatedAt: chores.updatedAt,
			})
			.from(chores)
			.where(
				and(eq(chores.householdId, householdId), isNull(chores.archivedAt)),
			),
		// Names only, so a removed member's past chores still show who had them.
		db
			.select({ id: householdMembers.id, name: householdMembers.displayName })
			.from(householdMembers)
			.where(eq(householdMembers.householdId, householdId)),
		db
			.select({
				choreId: choreRotations.choreId,
				currentMemberId: choreRotations.currentMemberId,
			})
			.from(choreRotations)
			.where(eq(choreRotations.householdId, householdId)),
		db
			.select({
				choreId: choreRotationMembers.choreId,
				memberId: choreRotationMembers.memberId,
				position: choreRotationMembers.position,
				eligible: choreRotationMembers.eligible,
			})
			.from(choreRotationMembers)
			.where(eq(choreRotationMembers.householdId, householdId)),
	]);

	const feedChores: CalendarChore[] = choreRows.map((c) => ({
		...c,
		// `chore_type` has these two values; the cast keeps the pure module free
		// of the database enum.
		type: c.type as CalendarChore['type'],
	}));
	const choreIds = feedChores.map((c) => c.id);
	// Include only the periods overlapping the range.
	const instances = choreIds.length
		? await db
				.select({
					choreId: choreInstances.choreId,
					periodStart: choreInstances.periodStart,
					assignedMemberId: choreInstances.assignedMemberId,
				})
				.from(choreInstances)
				.where(
					and(
						eq(choreInstances.householdId, householdId),
						inArray(choreInstances.choreId, choreIds),
						gte(
							choreInstances.periodStart,
							earliestPeriodStart(choreRows, range.from),
						),
						lte(choreInstances.periodStart, range.to),
					),
				)
		: [];

	return {
		chores: feedChores,
		rotations: rotationRows.map((r) => ({
			choreId: r.choreId,
			currentMemberId: r.currentMemberId,
			members: loopRows.filter((m) => m.choreId === r.choreId),
		})),
		instances,
		memberNames: new Map(members.map((m) => [m.id, m.name])),
	};
}
