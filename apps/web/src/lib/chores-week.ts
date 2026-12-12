import { addDays, isoWeekday } from '@chore/db/recurrence';
import { type CalendarInput, choreOccurrences } from './calendar.ts';
import { compareMembers } from './chores-list.ts';
import { formatTime } from './overview.ts';

// The parent Chores page's week view (SB-106): one Monday-to-Sunday week of
// chore occurrences, worked out with the calendar feed's rules (SB-101) so
// the two never disagree. Pure and client-safe: `./server/chores-week.ts`
// loads the rows, and the components group and label what this returns.

export type ChoresView = 'list' | 'week';

/** Cookie that remembers List or Week on this device. */
export const VIEW_COOKIE = 'chores-view';

export const parseChoresView = (value: unknown): ChoresView =>
	value === 'week' ? 'week' : 'list';

export type WeekLayout = 'day' | 'family';

/** Cookie that remembers the week's layout on this device. */
export const LAYOUT_COOKIE = 'chores-week-layout';

export const parseWeekLayout = (value: unknown): WeekLayout =>
	value === 'family' ? 'family' : 'day';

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
 * The week the `week` query parameter asks for, as its Monday. Any date
 * works; a missing or invalid one means the current week.
 */
export const parseWeekParam = (
	value: string | null | undefined,
	today: string,
): string => weekMonday(isIsoDate(value) ? value : today);

/** The seven dates of the week starting `monday`. */
export const weekDates = (monday: string): string[] =>
	Array.from({ length: 7 }, (_, i) => addDays(monday, i));

/** Where the week view for `monday` lives. */
export const weekHref = (monday: string, basePath = '/chores') =>
	`${basePath}?view=week&week=${monday}`;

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

/** A day column's heading: "Mon" and 14, plus "Monday, December 14" for screen readers. */
export function dayHeading(date: string) {
	const { month, day } = dateParts(date);
	const weekday = isoWeekday(date) - 1;
	return {
		short: DAYS_SHORT[weekday],
		day,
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
	const rows = week.members.map((m) => row(m, (c) => c.assigneeId === m.id));
	const unassigned = row(
		null,
		(c) => c.assigneeId === null || !current.has(c.assigneeId),
	);
	const hasChores =
		unassigned.anyDay.length > 0 || unassigned.days.some((d) => d.length > 0);
	return hasChores ? [...rows, unassigned] : rows;
}

/** "8:00 PM" when it has a due time, else its due label, else null. */
export const weekChoreDue = (chore: Pick<WeekChore, 'dueTime' | 'dueLabel'>) =>
	chore.dueTime ? formatTime(chore.dueTime) : chore.dueLabel;
