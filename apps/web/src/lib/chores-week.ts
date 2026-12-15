import { addDays, isoWeekday } from '@chore/db/recurrence';
import { type CalendarInput, choreOccurrences } from './calendar.ts';
import { compareMembers } from './chores-list.ts';
import { formatTime } from './overview.ts';
import { isoWeek, weekLabel } from './streak.ts';

// The Chore week (SB-106): the Today tab's Week view, one Monday-to-Sunday
// week of chore occurrences worked out with the calendar feed's rules
// (SB-101) so the two never disagree. Pure and client-safe:
// `./server/chores-week.ts` loads the rows, and the components group and
// label what this returns.

/** The Today tab's two views: the day's chores, or the Chore week. */
export type TodayView = 'today' | 'week';

export const parseTodayView = (value: unknown): TodayView =>
	value === 'week' ? 'week' : 'today';

/** Whose chores the week shows: the viewer's, or the whole household's. */
export type WeekScope = 'mine' | 'family';

export const parseWeekScope = (value: unknown): WeekScope =>
	value === 'family' ? 'family' : 'mine';

/** Where the Today tab lives. */
export const TODAY_PATH = '/today';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar date in `YYYY-MM-DD` form (so not `2026-02-30`). */
export function isIsoDate(value: unknown): value is string {
	if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
	const parsed = new Date(`${value}T00:00:00Z`);
	return (
		!Number.isNaN(parsed.getTime()) &&
		parsed.toISOString().slice(0, 10) === value
	);
}

/** The Monday of the ISO week `date` falls in. */
export const weekMonday = (date: string) => addDays(date, 1 - isoWeekday(date));

/**
 * How far ahead the week can go. A future week's forecast walks every period
 * from today, so an unbounded `week` (say 9999-12-27) would build millions of
 * occurrences in one request.
 */
export const MAX_WEEKS_AHEAD = 52;

/** The last Monday the week can show, `MAX_WEEKS_AHEAD` weeks from today's. */
export const latestWeekStart = (today: string): string =>
	addDays(weekMonday(today), 7 * MAX_WEEKS_AHEAD);

/**
 * The week the `week` query parameter asks for, as its Monday. Any date
 * works; a missing or invalid one means the current week, and one past
 * `latestWeekStart` means that last week.
 */
export function parseWeekParam(
	value: string | null | undefined,
	today: string,
): string {
	const monday = weekMonday(isIsoDate(value) ? value : today);
	const latest = latestWeekStart(today);
	return monday > latest ? latest : monday;
}

/** The seven dates of the week starting `monday`. */
export const weekDates = (monday: string): string[] =>
	Array.from({ length: 7 }, (_, i) => addDays(monday, i));

/**
 * Where the Chore week lives: `/today?view=week&week=2026-12-14&scope=family`.
 * Without `monday` it's the current week; My chores leaves `scope` out.
 */
export function weekHref(
	monday: string | null,
	scope: WeekScope = 'mine',
	basePath = TODAY_PATH,
): string {
	const params = new URLSearchParams({ view: 'week' });
	if (monday) params.set('week', monday);
	if (scope === 'family') params.set('scope', 'family');
	return `${basePath}?${params}`;
}

/** The calendar header's "Oct 5–11" and "Week 41". */
export const weekTitle = (monday: string) => ({
	range: weekLabel(monday),
	number: isoWeek(monday),
});

const MONTHS = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'May',
	'Jun',
	'Jul',
	'Aug',
	'Sep',
	'Oct',
	'Nov',
	'Dec',
];
const MONTHS_LONG = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December',
];
const DAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const DAYS_LONG = [
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday',
	'Sunday',
];

const dateParts = (date: string) => {
	const [year, month, day] = date.split('-').map(Number);
	return { year, month, day };
};

/**
 * "Dec 14 – 20, 2026", "Nov 30 – Dec 6, 2026" or "Dec 28, 2026 – Jan 3, 2027".
 * Without `year`, the year is left out unless the range crosses one.
 */
export function dateRangeLabel(
	from: string,
	to: string,
	{ year = true }: { year?: boolean } = {},
): string {
	const a = dateParts(from);
	const b = dateParts(to);
	if (from === to) {
		return `${MONTHS[a.month - 1]} ${a.day}${year ? `, ${a.year}` : ''}`;
	}
	if (a.year !== b.year) {
		return `${MONTHS[a.month - 1]} ${a.day}, ${a.year} – ${MONTHS[b.month - 1]} ${b.day}, ${b.year}`;
	}
	const end = year ? `, ${b.year}` : '';
	return a.month === b.month
		? `${MONTHS[a.month - 1]} ${a.day} – ${b.day}${end}`
		: `${MONTHS[a.month - 1]} ${a.day} – ${MONTHS[b.month - 1]} ${b.day}${end}`;
}

/** The header's "Dec 14 – 20, 2026" for the week starting `monday`. */
export const weekRangeLabel = (monday: string) =>
	dateRangeLabel(monday, addDays(monday, 6));

/**
 * A day's heading: "Mon" and 14 for the picker, "Monday" for a column,
 * "Friday, Oct 9" for the day list, and "Monday, December 14" for screen
 * readers.
 */
export function dayHeading(date: string) {
	const { month, day } = dateParts(date);
	const weekday = isoWeekday(date) - 1;
	return {
		short: DAYS_SHORT[weekday],
		weekday: DAYS_LONG[weekday],
		day,
		medium: `${DAYS_LONG[weekday]}, ${MONTHS[month - 1]} ${day}`,
		long: `${DAYS_LONG[weekday]}, ${MONTHS_LONG[month - 1]} ${day}`,
	};
}

/** A household member as the week view shows them. */
export interface WeekMember {
	id: string;
	name: string;
	role: 'owner' | 'parent' | 'kid';
	avatarColor: string | null;
	avatarInitial: string | null;
}

/** One chore in one period, as a card on the week. */
export interface WeekChore {
	/** `choreId|periodStart`: unique within a week. */
	key: string;
	choreId: string;
	title: string;
	periodStart: string;
	/** The local date it's due, or the first date of an Any day chore's period. */
	date: string;
	/** The last local date it covers; the same as `date` unless it's Any day. */
	endDate: string;
	/** No single due day (e.g. a weekly chore with no due day): it goes in the Any day row. */
	anyDay: boolean;
	/** `HH:MM:SS` in the household's time zone, or null. */
	dueTime: string | null;
	dueLabel: string | null;
	points: number;
	/** A household rotation ("Shared"), not a personal chore. */
	shared: boolean;
	/** A rotation's eligible members, who all see it under My chores. */
	loopMemberIds: string[];
	/** The chore's stages, and how many are done for this period. */
	stages: { done: number; total: number };
	/** Whose it is, or null when nobody's turn is known (a past rotation period). */
	assigneeId: string | null;
	/** `assigneeId` is a projected rotation turn, not a fixed one. */
	forecast: boolean;
	/** An approved, not reopened, completion exists for the period. */
	done: boolean;
	/** Who did it, when `done`: the favour-doer, else the assignee. */
	doneById: string | null;
}

export interface ChoresWeek {
	/** The Monday shown. */
	weekStart: string;
	/** The household's local date today. */
	today: string;
	/** Due-day chores by date and time, then Any day chores by date. */
	chores: WeekChore[];
	/** Current members, in list order (kids first, then parents, by name). */
	members: WeekMember[];
	/** Display names by member id, removed members included, for past chores. */
	names: Record<string, string>;
}

/** A completed period (`chore_completions` joined to its instance). */
export interface WeekCompletion {
	choreId: string;
	periodStart: string;
	/** `done_by_member_id ?? member_id`. */
	doneById: string | null;
}

export interface ChoresWeekInput
	extends Pick<
		CalendarInput,
		'today' | 'chores' | 'rotations' | 'instances' | 'memberNames'
	> {
	/** Any date in the week to build; it's normalised to its Monday. */
	weekStart: string;
	/** Each chore's total points, by chore id. */
	points: Readonly<Record<string, number>>;
	/** How many stages each chore has, by chore id; none when missing. */
	stageTotals?: Readonly<Record<string, number>>;
	/** Stages done per period, keyed `choreId|periodStart`. */
	stageProgress?: Readonly<Record<string, number>>;
	completions: WeekCompletion[];
	members: WeekMember[];
}

const periodKey = (choreId: string, periodStart: string) =>
	`${choreId}|${periodStart}`;

/** Timed chores first, in time order, then untimed ones by title. */
export function compareWeekChores(a: WeekChore, b: WeekChore): number {
	return (
		Number(a.anyDay) - Number(b.anyDay) ||
		a.date.localeCompare(b.date) ||
		Number(a.dueTime === null) - Number(b.dueTime === null) ||
		(a.dueTime ?? '').localeCompare(b.dueTime ?? '') ||
		a.title.localeCompare(b.title) ||
		a.key.localeCompare(b.key)
	);
}

/**
 * The chores in the week starting `weekStart`'s Monday.
 *
 * Occurrences come from `choreOccurrences`, starting at today when the week is
 * ahead: a rotation's forecast walks forward from the active turn, so the
 * periods between today and the week have to be counted too.
 */
export function buildChoresWeek(input: ChoresWeekInput): ChoresWeek {
	const weekStart = weekMonday(input.weekStart);
	const weekEnd = addDays(weekStart, 6);
	const from = input.today < weekStart ? input.today : weekStart;
	const done = new Map(
		input.completions.map((c) => [periodKey(c.choreId, c.periodStart), c]),
	);

	const loops = new Map(
		input.rotations.map((r) => [
			r.choreId,
			r.members.filter((m) => m.eligible).map((m) => m.memberId),
		]),
	);

	const chores = choreOccurrences(input, { from, to: weekEnd })
		.filter((o) => o.date <= weekEnd && addDays(o.date, o.days) > weekStart)
		.map((o): WeekChore => {
			const key = periodKey(o.chore.id, o.periodStart);
			const completion = done.get(key);
			return {
				key,
				choreId: o.chore.id,
				title: o.chore.title,
				periodStart: o.periodStart,
				date: o.date,
				endDate: addDays(o.date, o.days - 1),
				anyDay: o.days > 1,
				dueTime: o.chore.dueTime,
				dueLabel: o.chore.dueLabel,
				points: input.points[o.chore.id] ?? 0,
				shared: o.chore.type === 'rotation',
				loopMemberIds:
					o.chore.type === 'rotation' ? (loops.get(o.chore.id) ?? []) : [],
				stages: {
					done: input.stageProgress?.[key] ?? 0,
					total: input.stageTotals?.[o.chore.id] ?? 0,
				},
				assigneeId: o.assigneeId,
				forecast: o.projected && o.assigneeId !== null && !completion,
				done: completion !== undefined,
				doneById: completion?.doneById ?? null,
			};
		})
		.sort(compareWeekChores);

	return {
		weekStart,
		today: input.today,
		chores,
		members: [...input.members].sort(compareMembers),
		names: Object.fromEntries(input.memberNames),
	};
}

/** The Any day chores, shown once above the day columns. */
export const anyDayChores = (week: ChoresWeek) =>
	week.chores.filter((c) => c.anyDay);

/** The chores due on `date`. */
export const choresOn = (week: ChoresWeek, date: string) =>
	week.chores.filter((c) => !c.anyDay && c.date === date);

export interface FamilyRow {
	/** Null for the Unassigned row. */
	member: WeekMember | null;
	anyDay: WeekChore[];
	/** One list per day, Monday first. */
	days: WeekChore[][];
}

/** Whose row a chore goes in: its assignee, else whoever did it. */
const rowOwner = (c: WeekChore) => c.assigneeId ?? c.doneById;

/**
 * One row per current member (even with nothing that week), then Unassigned
 * when it has chores: nobody's turn, or a member who has since been removed.
 */
export function familyRows(week: ChoresWeek): FamilyRow[] {
	const dates = weekDates(week.weekStart);
	const current = new Set(week.members.map((m) => m.id));
	const row = (
		member: WeekMember | null,
		belongs: (c: WeekChore) => boolean,
	): FamilyRow => {
		const mine = week.chores.filter(belongs);
		return {
			member,
			anyDay: mine.filter((c) => c.anyDay),
			days: dates.map((d) => mine.filter((c) => !c.anyDay && c.date === d)),
		};
	};
	const rows = week.members.map((m) => row(m, (c) => rowOwner(c) === m.id));
	const unassigned = row(null, (c) => {
		const owner = rowOwner(c);
		return owner === null || !current.has(owner);
	});
	const hasChores =
		unassigned.anyDay.length > 0 || unassigned.days.some((d) => d.length > 0);
	return hasChores ? [...rows, unassigned] : rows;
}

/** "8:00 PM" when it has a due time, else its due label, else null. */
export const weekChoreDue = (chore: Pick<WeekChore, 'dueTime' | 'dueLabel'>) =>
	chore.dueTime ? formatTime(chore.dueTime) : chore.dueLabel;

/** How many chores a row has that week, and how many are done. */
export function rowCounts(row: FamilyRow): { done: number; total: number } {
	const all = [...row.anyDay, ...row.days.flat()];
	return { done: all.filter((c) => c.done).length, total: all.length };
}

/**
 * The viewer's chores: theirs to do, any they did for someone else, and every
 * turn of the rotations they're in, whoever's it is (as on Today).
 */
export const myWeekChores = (week: ChoresWeek, viewerId: string) =>
	week.chores.filter(
		(c) =>
			c.assigneeId === viewerId ||
			c.doneById === viewerId ||
			c.loopMemberIds.includes(viewerId),
	);

/**
 * "Mia’s turn" (or "Likely Mia’s turn" for a forecast) on an open rotation
 * that's someone else's, else null. My chores shows those too.
 */
export function otherTurnText(
	chore: WeekChore,
	viewerId: string,
	names: Readonly<Record<string, string>>,
): string | null {
	const { assigneeId } = chore;
	if (chore.done || !chore.shared || !assigneeId || assigneeId === viewerId) {
		return null;
	}
	const turn = `${names[assigneeId] ?? 'Someone'}’s turn`;
	return chore.forecast ? `Likely ${turn}` : turn;
}

/** Just the viewer's chores, as a week of its own. */
export const scopedWeek = (
	week: ChoresWeek,
	scope: WeekScope,
	viewerId: string,
): ChoresWeek =>
	scope === 'family' ? week : { ...week, chores: myWeekChores(week, viewerId) };

/**
 * The progress card: chores done out of all of them, and the points earned.
 * With `earnerId`, only the points that person earned count.
 */
export function weekProgress(
	chores: readonly WeekChore[],
	earnerId?: string,
): { done: number; total: number; points: number } {
	const done = chores.filter((c) => c.done);
	return {
		done: done.length,
		total: chores.length,
		points: done
			.filter((c) => earnerId === undefined || c.doneById === earnerId)
			.reduce((sum, c) => sum + c.points, 0),
	};
}

/**
 * Where a chore stands, seen by `viewerId` on `today`. Done wins; then a
 * past period nobody finished is missed and a later one is upcoming. In the
 * current period a started multi-stage chore is in progress, a rotation that
 * is the viewer's turn is theirs, and anything else is to do.
 */
export type WeekChoreStatus =
	| 'done'
	| 'in-progress'
	| 'my-turn'
	| 'todo'
	| 'upcoming'
	| 'missed';

export function weekChoreStatus(
	chore: WeekChore,
	viewerId: string | null,
	today: string,
): WeekChoreStatus {
	if (chore.done) return 'done';
	if (chore.endDate < today) return 'missed';
	if (chore.date > today) return 'upcoming';
	if (chore.stages.total > 0 && chore.stages.done > 0) return 'in-progress';
	if (chore.shared && viewerId !== null && chore.assigneeId === viewerId) {
		return 'my-turn';
	}
	return 'todo';
}

const capitalise = (text: string) =>
	text.charAt(0).toUpperCase() + text.slice(1);

/** "Stage 2 of 3": the stage a chore is on. */
export const stageText = (stages: WeekChore['stages']) =>
	`Stage ${Math.min(stages.done + 1, stages.total)} of ${stages.total}`;

/**
 * A card's status line in My chores: "Completed", "In Progress", "My Turn",
 * "Todo", "Upcoming" (or "Likely your turn" for the viewer's forecast turn)
 * and "Missed".
 */
export function myStatusText(
	chore: WeekChore,
	viewerId: string,
	today: string,
): string {
	const status = weekChoreStatus(chore, viewerId, today);
	if (status === 'done') return 'Completed';
	if (status === 'in-progress') return 'In Progress';
	if (status === 'my-turn') return 'My Turn';
	if (status === 'missed') return 'Missed';
	if (status === 'upcoming')
		return chore.forecast && chore.assigneeId === viewerId
			? 'Likely your turn'
			: 'Upcoming';
	return 'Todo';
}

/**
 * A chore's status in Whole family: "Done", "Stage 2 of 3" ("Stage 1 of 3"
 * before anyone starts), "My Turn", "Due 8:00 PM" or its due label,
 * "Scheduled" (or "Likely" for a forecast turn) and "Missed", plus
 * "· Shared" for a rotation.
 */
export function familyStatusText(
	chore: WeekChore,
	viewerId: string | null,
	today: string,
): string {
	const status = weekChoreStatus(chore, viewerId, today);
	const text =
		status === 'done'
			? 'Done'
			: status === 'in-progress'
				? stageText(chore.stages)
				: status === 'my-turn'
					? 'My Turn'
					: status === 'missed'
						? 'Missed'
						: status === 'upcoming'
							? chore.forecast
								? 'Likely'
								: 'Scheduled'
							: chore.stages.total > 0
								? stageText(chore.stages)
								: chore.dueTime
									? `Due ${formatTime(chore.dueTime)}`
									: chore.dueLabel
										? capitalise(chore.dueLabel)
										: 'Todo';
	return chore.shared ? `${text} · Shared` : text;
}

/** The text colour for each status. */
export const STATUS_TEXT_CLASS: Record<WeekChoreStatus, string> = {
	done: 'text-text-green',
	'in-progress': 'text-text-amber',
	'my-turn': 'text-text-blue',
	todo: 'text-text-primary',
	upcoming: 'text-text-secondary',
	missed: 'text-text-red',
};

/**
 * The colour of a family status: as `STATUS_TEXT_CLASS`, except an open chore
 * shows its stage in amber, its due time in orange, and a shared one is blue.
 */
export function familyStatusClass(
	chore: WeekChore,
	viewerId: string | null,
	today: string,
): string {
	const status = weekChoreStatus(chore, viewerId, today);
	if (status !== 'todo') return STATUS_TEXT_CLASS[status];
	if (chore.stages.total > 0) return 'text-text-amber';
	if (chore.shared) return 'text-text-blue';
	return chore.dueTime ? 'text-text-orange' : 'text-text-primary';
}

/** The day the mobile day list opens on: today in the current week, else Monday. */
export const initialDay = (week: Pick<ChoresWeek, 'weekStart' | 'today'>) =>
	weekDates(week.weekStart).includes(week.today) ? week.today : week.weekStart;
