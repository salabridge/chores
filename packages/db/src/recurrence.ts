import type { ChoreFrequency } from '../schema/chore-frequency.ts';

/**
 * Period math for recurring chores. A chore resets by getting a new
 * `chore_instances` row per period, keyed by the period's first local date
 * (`period_start`). See "Recurrence" in ../README.md.
 *
 * Dates are local calendar dates as `YYYY-MM-DD` strings (what Drizzle returns
 * for a `date` column), never instants, so a period doesn't shift with the
 * server's time zone. Use `localDate()` to get "today" for a time zone.
 */

/** Frequency-specific parameters. Weekdays is a bitmask: Monday = 1, Sunday = 64. */
export interface RecurrenceParams {
	weekdays?: number | null;
	intervalWeeks?: number | null;
	anchorDate?: string | null;
	dayOfMonth?: number | null;
}

export function recurrenceError(
	frequency: ChoreFrequency,
	params: RecurrenceParams,
	today?: string,
): string | null {
	if (
		frequency === 'custom_weekdays' &&
		(!Number.isInteger(params.weekdays) ||
			Number(params.weekdays) < 1 ||
			Number(params.weekdays) > 127)
	)
		return 'Choose at least one weekday.';
	if (frequency === 'every_n_weeks') {
		if (
			!Number.isInteger(params.intervalWeeks) ||
			Number(params.intervalWeeks) < 1 ||
			Number(params.intervalWeeks) > 52
		)
			return 'Choose an interval from 1 to 52 weeks.';
		try {
			if (!params.anchorDate) return 'Choose a start date.';
			parse(params.anchorDate);
		} catch {
			return 'Choose a valid start date.';
		}
		if (today && params.anchorDate) {
			const { min, max } = anchorDateBounds(today);
			if (params.anchorDate < min || params.anchorDate > max)
				return 'Choose a start date from Jan 1, 2000 through 52 weeks ahead.';
		}
	}
	if (
		frequency === 'monthly' &&
		params.dayOfMonth != null &&
		(!Number.isInteger(params.dayOfMonth) ||
			params.dayOfMonth < 1 ||
			params.dayOfMonth > 31)
	)
		return 'Choose a day from 1 to 31, or Any day.';
	return null;
}

function validateRecurrence(
	frequency: ChoreFrequency,
	params: RecurrenceParams,
) {
	const error = recurrenceError(frequency, params);
	if (error) throw new RangeError(error);
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parse(date: string): Date {
	const m = ISO_DATE.exec(date);
	if (!m) throw new RangeError(`Expected a YYYY-MM-DD date, got "${date}"`);
	const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
	if (d.toISOString().slice(0, 10) !== date) {
		throw new RangeError(`Not a real date: "${date}"`);
	}
	return d;
}

function format(d: Date): string {
	return d.toISOString().slice(0, 10);
}

/** Adds `days` to a `YYYY-MM-DD` date. */
export function addDays(date: string, days: number): string {
	const d = parse(date);
	d.setUTCDate(d.getUTCDate() + days);
	return format(d);
}

/**
 * The `period_start` of the period containing `date`, or `null` when the
 * chore doesn't occur that day (an unselected weekday or before the anchor week):
 *
 * - `daily`: the date itself.
 * - `weekly`: the Monday of its ISO week.
 * - `weekends`: the date itself on Saturday or Sunday, otherwise `null`.
 * - `custom_weekdays`: the date itself on selected weekdays, otherwise `null`.
 * - `every_n_weeks`: the Monday starting the containing N-week window.
 * - `monthly`: the first of the calendar month.
 */
export function chorePeriodStart(
	frequency: 'daily' | 'weekly' | 'weekends',
	date: string,
	params?: RecurrenceParams,
): string | null;
export function chorePeriodStart(
	frequency: ChoreFrequency,
	date: string,
	params: RecurrenceParams,
): string | null;
export function chorePeriodStart(
	frequency: ChoreFrequency,
	date: string,
	params: RecurrenceParams = {},
): string | null {
	validateRecurrence(frequency, params);
	return chorePeriodStartUnchecked(frequency, date, params);
}

function chorePeriodStartUnchecked(
	frequency: ChoreFrequency,
	date: string,
	params: RecurrenceParams,
): string | null {
	const d = parse(date);
	const dow = d.getUTCDay(); // 0 = Sunday
	switch (frequency) {
		case 'daily':
			return date;
		case 'weekly':
			return addDays(date, -((dow + 6) % 7));
		case 'custom_weekdays':
			return (Number(params.weekdays) & (1 << ((dow + 6) % 7))) !== 0
				? date
				: null;
		case 'every_n_weeks': {
			const anchorDate = params.anchorDate as string;
			const anchor = addDays(
				anchorDate,
				-((parse(anchorDate).getUTCDay() + 6) % 7),
			);
			if (date < anchor) return null;
			const days = Math.floor(
				(d.getTime() - parse(anchor).getTime()) / 86400000,
			);
			const length = Number(params.intervalWeeks) * 7;
			return addDays(anchor, Math.floor(days / length) * length);
		}
		case 'monthly':
			return `${date.slice(0, 7)}-01`;
		case 'weekends':
			return dow === 0 || dow === 6 ? date : null;
	}
}

/**
 * The `period_start` of the period before the one starting at
 * `periodStart`. Streaks (SB-28) walk back with this to find missed periods.
 */
export function previousPeriodStart(
	frequency: 'daily' | 'weekly' | 'weekends',
	periodStart: string,
	params?: RecurrenceParams,
): string;
export function previousPeriodStart(
	frequency: ChoreFrequency,
	periodStart: string,
	params: RecurrenceParams,
): string;
export function previousPeriodStart(
	frequency: ChoreFrequency,
	periodStart: string,
	params: RecurrenceParams = {},
): string {
	validateRecurrence(frequency, params);
	return previousPeriodStartUnchecked(frequency, periodStart, params);
}

function previousPeriodStartUnchecked(
	frequency: ChoreFrequency,
	periodStart: string,
	params: RecurrenceParams,
): string {
	switch (frequency) {
		case 'daily':
			return addDays(periodStart, -1);
		case 'weekly':
			return addDays(periodStart, -7);
		case 'custom_weekdays':
			for (let offset = 1; offset <= 7; offset++) {
				const day = addDays(periodStart, -offset);
				if (chorePeriodStartUnchecked(frequency, day, params)) return day;
			}
			throw new RangeError('Choose at least one weekday.');
		case 'every_n_weeks':
			return addDays(periodStart, -Number(params.intervalWeeks) * 7);
		case 'monthly': {
			const d = parse(periodStart);
			d.setUTCDate(1);
			d.setUTCMonth(d.getUTCMonth() - 1);
			return format(d);
		}
		case 'weekends': {
			// Sunday -> Saturday; Saturday -> the Sunday before.
			const dow = parse(periodStart).getUTCDay();
			if (dow === 0) return addDays(periodStart, -1);
			if (dow === 6) return addDays(periodStart, -6);
			throw new RangeError(`${periodStart} isn't a weekend day`);
		}
	}
}

/** An ISO day of the week: 1 = Monday ... 7 = Sunday (`chores.due_weekday`). */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Whether `value` is an ISO day of the week (an integer from 1 to 7). */
export function isIsoWeekday(value: unknown): value is IsoWeekday {
	return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 7;
}

/** The ISO day of the week of a `YYYY-MM-DD` date. */
export function isoWeekday(date: string): IsoWeekday {
	return (((parse(date).getUTCDay() + 6) % 7) + 1) as IsoWeekday;
}

/**
 * The local date a chore is due in the period starting at `periodStart`, or
 * `null` when it has no particular day. Weekly chores use their ISO weekday;
 * monthly chores use their day of month, clamped to the last day of short months.
 * The due date is a display hint: the whole window remains completable, and
 * streaks and rotation turns use the window boundaries.
 */
export function choreDueDate(
	frequency: 'daily' | 'weekly' | 'weekends',
	periodStart: string,
	dueWeekday: number | null | undefined,
	params?: RecurrenceParams,
): string | null;
export function choreDueDate(
	frequency: ChoreFrequency,
	periodStart: string,
	dueWeekday: number | null | undefined,
	params: RecurrenceParams,
): string | null;
export function choreDueDate(
	frequency: ChoreFrequency,
	periodStart: string,
	dueWeekday: number | null | undefined,
	params: RecurrenceParams = {},
): string | null {
	validateRecurrence(frequency, params);
	return choreDueDateUnchecked(frequency, periodStart, dueWeekday, params);
}

function choreDueDateUnchecked(
	frequency: ChoreFrequency,
	periodStart: string,
	dueWeekday: number | null | undefined,
	params: RecurrenceParams,
): string | null {
	if (frequency === 'monthly' && params.dayOfMonth != null) {
		const end = periodEndUnchecked(frequency, periodStart, params);
		return addDays(
			periodStart,
			Math.min(params.dayOfMonth, Number(end.slice(8))) - 1,
		);
	}
	if (frequency !== 'weekly' || dueWeekday == null) return null;
	if (!isIsoWeekday(dueWeekday)) {
		throw new RangeError(`Expected a weekday from 1 to 7, got ${dueWeekday}`);
	}
	return addDays(periodStart, dueWeekday - 1);
}

/**
 * How `today` relates to a chore's due date: `upcoming` before it, `today`
 * on it, `overdue` after it (still in the period, so still completable).
 */
export type DueDayState = 'upcoming' | 'today' | 'overdue';

export function dueDayState(today: string, dueDate: string): DueDayState {
	// YYYY-MM-DD strings sort as dates; parse() validates both.
	parse(today);
	parse(dueDate);
	if (today < dueDate) return 'upcoming';
	return today === dueDate ? 'today' : 'overdue';
}

/** The local calendar date (`YYYY-MM-DD`) at `at` in an IANA time zone. */
export function localDate(timeZone: string, at: Date = new Date()): string {
	// en-CA formats dates as YYYY-MM-DD.
	return new Intl.DateTimeFormat('en-CA', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit',
	}).format(at);
}

/** Whether `timeZone` is an IANA time zone name this runtime knows. */
export function isValidTimeZone(timeZone: string): boolean {
	try {
		new Intl.DateTimeFormat('en-CA', { timeZone });
		return true;
	} catch {
		return false;
	}
}

/** Inclusive end of an occurrence window; streaks only count misses after this day. */
export function periodEnd(
	frequency: 'daily' | 'weekly' | 'weekends',
	start: string,
	params?: RecurrenceParams,
): string;
export function periodEnd(
	frequency: ChoreFrequency,
	start: string,
	params: RecurrenceParams,
): string;
export function periodEnd(
	frequency: ChoreFrequency,
	start: string,
	params: RecurrenceParams = {},
): string {
	validateRecurrence(frequency, params);
	return periodEndUnchecked(frequency, start, params);
}

function periodEndUnchecked(
	frequency: ChoreFrequency,
	start: string,
	params: RecurrenceParams,
): string {
	if (frequency === 'weekly') return addDays(start, 6);
	if (frequency === 'every_n_weeks')
		return addDays(start, Number(params.intervalWeeks) * 7 - 1);
	if (frequency === 'monthly') {
		const d = parse(start);
		d.setUTCMonth(d.getUTCMonth() + 1, 0);
		return format(d);
	}
	return start;
}

/** Validate once and reuse the schedule when walking many dates for a chore. */
export function recurrenceFor(
	frequency: ChoreFrequency,
	params: RecurrenceParams,
) {
	validateRecurrence(frequency, params);
	return {
		chorePeriodStart: (date: string) =>
			chorePeriodStartUnchecked(frequency, date, params),
		previousPeriodStart: (start: string) =>
			previousPeriodStartUnchecked(frequency, start, params),
		choreDueDate: (start: string, dueWeekday: number | null | undefined) =>
			choreDueDateUnchecked(frequency, start, dueWeekday, params),
		periodEnd: (start: string) => periodEndUnchecked(frequency, start, params),
	};
}

/** Earliest period overlapping a date, bounded by the household's actual schedules. */
export function earliestPeriodStart(
	chores: readonly (RecurrenceParams & { frequency: ChoreFrequency })[],
	date: string,
): string {
	return chores.reduce((earliest, chore) => {
		const start = chorePeriodStart(chore.frequency, date, chore);
		return start && start < earliest ? start : earliest;
	}, date);
}

/** Form bounds allow historical anchors while catching accidental distant years. */
export function anchorDateBounds(today: string) {
	return { min: '2000-01-01', max: addDays(today, 52 * 7) };
}
