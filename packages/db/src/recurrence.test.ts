import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	addDays,
	anchorDateBounds,
	choreDueDate,
	chorePeriodStart,
	dueDayState,
	earliestPeriodStart,
	isIsoWeekday,
	isoWeekday,
	localDate,
	periodEnd,
	previousPeriodStart,
	recurrenceError,
	recurrenceFor,
} from './recurrence.ts';

// 2026-10-01 is a Thursday; 2026-10-03/04 are Saturday/Sunday.

test('daily periods are the day itself', () => {
	assert.equal(chorePeriodStart('daily', '2026-10-01'), '2026-10-01');
	assert.equal(previousPeriodStart('daily', '2026-10-01'), '2026-09-30');
});

test('weekly periods start on the ISO Monday', () => {
	assert.equal(chorePeriodStart('weekly', '2026-10-01'), '2026-09-28');
	assert.equal(chorePeriodStart('weekly', '2026-09-28'), '2026-09-28');
	assert.equal(chorePeriodStart('weekly', '2026-10-04'), '2026-09-28');
	assert.equal(chorePeriodStart('weekly', '2026-10-05'), '2026-10-05');
	// Across a year boundary.
	assert.equal(chorePeriodStart('weekly', '2027-01-01'), '2026-12-28');
	assert.equal(previousPeriodStart('weekly', '2026-09-28'), '2026-09-21');
});

test('weekends chores only have periods on Saturday and Sunday', () => {
	assert.equal(chorePeriodStart('weekends', '2026-10-01'), null);
	assert.equal(chorePeriodStart('weekends', '2026-10-03'), '2026-10-03');
	assert.equal(chorePeriodStart('weekends', '2026-10-04'), '2026-10-04');
	assert.equal(previousPeriodStart('weekends', '2026-10-04'), '2026-10-03');
	assert.equal(previousPeriodStart('weekends', '2026-10-03'), '2026-09-27');
	assert.throws(() => previousPeriodStart('weekends', '2026-10-01'));
});

test('dates are validated', () => {
	assert.throws(() => chorePeriodStart('daily', '2026-02-30'), RangeError);
	assert.throws(() => chorePeriodStart('daily', '10/01/2026'), RangeError);
	assert.equal(addDays('2026-02-28', 1), '2026-03-01');
});

test('localDate uses the given time zone, not the server one', () => {
	const at = new Date('2026-10-02T05:30:00Z');
	assert.equal(localDate('America/Los_Angeles', at), '2026-10-01');
	assert.equal(localDate('Asia/Tokyo', at), '2026-10-02');
});

test('isoWeekday numbers Monday 1 to Sunday 7', () => {
	assert.equal(isoWeekday('2026-09-28'), 1);
	assert.equal(isoWeekday('2026-10-01'), 4);
	assert.equal(isoWeekday('2026-10-04'), 7);
	assert.equal(isIsoWeekday(1), true);
	assert.equal(isIsoWeekday(7), true);
	assert.equal(isIsoWeekday(0), false);
	assert.equal(isIsoWeekday(8), false);
	assert.equal(isIsoWeekday(2.5), false);
	assert.equal(isIsoWeekday('3'), false);
});

test('choreDueDate is the weekday within a weekly period', () => {
	// The week of Monday 2026-09-28.
	assert.equal(choreDueDate('weekly', '2026-09-28', 1), '2026-09-28');
	assert.equal(choreDueDate('weekly', '2026-09-28', 4), '2026-10-01');
	assert.equal(choreDueDate('weekly', '2026-09-28', 7), '2026-10-04');
	// Across a year boundary.
	assert.equal(choreDueDate('weekly', '2026-12-28', 5), '2027-01-01');
	// It stays inside the period chorePeriodStart gives for that date.
	const due = choreDueDate('weekly', '2026-09-28', 6);
	assert.equal(due && chorePeriodStart('weekly', due), '2026-09-28');
});

test('choreDueDate is null without a day or for other frequencies', () => {
	assert.equal(choreDueDate('weekly', '2026-09-28', null), null);
	assert.equal(choreDueDate('weekly', '2026-09-28', undefined), null);
	assert.equal(choreDueDate('daily', '2026-10-01', 4), null);
	assert.equal(choreDueDate('weekends', '2026-10-03', 6), null);
	assert.throws(() => choreDueDate('weekly', '2026-09-28', 0), RangeError);
	assert.throws(() => choreDueDate('weekly', '2026-09-28', 8), RangeError);
});

test('dueDayState compares today with the due date', () => {
	assert.equal(dueDayState('2026-09-29', '2026-10-01'), 'upcoming');
	assert.equal(dueDayState('2026-10-01', '2026-10-01'), 'today');
	assert.equal(dueDayState('2026-10-02', '2026-10-01'), 'overdue');
	assert.throws(() => dueDayState('2026-10-1', '2026-10-01'), RangeError);
});

test('selected weekdays use one occurrence per chosen day across week and year boundaries', () => {
	const params = { weekdays: 21 }; // Mon/Wed/Fri
	assert.equal(
		chorePeriodStart('custom_weekdays', '2027-01-01', params),
		'2027-01-01',
	);
	assert.equal(chorePeriodStart('custom_weekdays', '2027-01-02', params), null);
	assert.equal(
		previousPeriodStart('custom_weekdays', '2027-01-04', params),
		'2027-01-01',
	);
	assert.equal(
		previousPeriodStart('custom_weekdays', '2027-01-01', params),
		'2026-12-30',
	);
	assert.equal(
		previousPeriodStart('custom_weekdays', '2027-01-03', { weekdays: 64 }),
		'2026-12-27',
	);
	assert.throws(
		() => chorePeriodStart('custom_weekdays', '2027-01-01', { weekdays: 0 }),
		RangeError,
	);
});

test('N-week windows start on the anchor week Monday, reset after N weeks, and do not start early', () => {
	const params = { intervalWeeks: 2, anchorDate: '2026-12-30' };
	assert.equal(chorePeriodStart('every_n_weeks', '2026-12-27', params), null);
	assert.equal(
		chorePeriodStart('every_n_weeks', '2026-12-28', params),
		'2026-12-28',
	);
	assert.equal(
		chorePeriodStart('every_n_weeks', '2027-01-10', params),
		'2026-12-28',
	);
	assert.equal(
		chorePeriodStart('every_n_weeks', '2027-01-11', params),
		'2027-01-11',
	);
	assert.equal(
		previousPeriodStart('every_n_weeks', '2027-01-11', params),
		'2026-12-28',
	);
	for (const intervalWeeks of [0, -1, 1.5, 53])
		assert.throws(
			() =>
				chorePeriodStart('every_n_weeks', '2027-01-01', {
					...params,
					intervalWeeks,
				}),
			RangeError,
		);
	assert.throws(
		() =>
			chorePeriodStart('every_n_weeks', '2027-01-01', {
				intervalWeeks: 2,
				anchorDate: '2026-02-30',
			}),
		RangeError,
	);
});

test('monthly periods and optional due dates clamp across leap years and December', () => {
	for (const [date, due] of [
		['2026-02-12', '2026-02-28'],
		['2028-02-29', '2028-02-29'],
		['2026-04-15', '2026-04-30'],
		['2026-12-31', '2026-12-31'],
	]) {
		const start = chorePeriodStart('monthly', date, { dayOfMonth: 31 });
		assert.equal(start, `${date.slice(0, 7)}-01`);
		assert.equal(
			choreDueDate('monthly', start as string, null, { dayOfMonth: 31 }),
			due,
		);
	}
	assert.equal(previousPeriodStart('monthly', '2027-01-01', {}), '2026-12-01');
	assert.equal(choreDueDate('monthly', '2026-02-01', null, {}), null);
	assert.equal(
		choreDueDate('monthly', '2026-02-01', null, { dayOfMonth: 15 }),
		'2026-02-15',
	);
	assert.throws(
		() => choreDueDate('monthly', '2026-02-01', null, { dayOfMonth: 32 }),
		RangeError,
	);
});

test('read bounds use only the household schedules overlapping the requested date', () => {
	const date = '2026-12-02';
	assert.equal(earliestPeriodStart([], date), date);
	assert.equal(
		earliestPeriodStart(
			[{ frequency: 'daily' }, { frequency: 'custom_weekdays', weekdays: 2 }],
			date,
		),
		date,
	);
	assert.equal(
		earliestPeriodStart([{ frequency: 'weekly' }], date),
		'2026-11-30',
	);
	assert.equal(
		earliestPeriodStart([{ frequency: 'monthly' }], date),
		'2026-12-01',
	);
	assert.equal(
		earliestPeriodStart(
			[
				{
					frequency: 'every_n_weeks',
					intervalWeeks: 3,
					anchorDate: '2026-11-16',
				},
			],
			date,
		),
		'2026-11-16',
	);
	assert.equal(
		earliestPeriodStart(
			[
				{
					frequency: 'every_n_weeks',
					intervalWeeks: 52,
					anchorDate: '2026-01-05',
				},
			],
			date,
		),
		'2026-01-05',
	);
	assert.equal(
		earliestPeriodStart(
			[
				{
					frequency: 'every_n_weeks',
					intervalWeeks: 52,
					anchorDate: '2027-01-04',
				},
			],
			date,
		),
		date,
	);
});

test('input bounds catch distant years without expiring saved recurrence anchors', () => {
	const params = { intervalWeeks: 2, anchorDate: '2062-12-02' };
	assert.match(
		recurrenceError('every_n_weeks', params, '2026-12-02') ?? '',
		/52 weeks ahead/,
	);
	const { min, max } = anchorDateBounds('2026-12-02');
	for (const anchorDate of [min, max])
		assert.equal(
			recurrenceError('every_n_weeks', { ...params, anchorDate }, '2026-12-02'),
			null,
		);
	for (const anchorDate of [addDays(min, -1), addDays(max, 1)])
		assert.ok(
			recurrenceError('every_n_weeks', { ...params, anchorDate }, '2026-12-02'),
		);
	assert.equal(
		chorePeriodStart('every_n_weeks', '2035-01-01', {
			intervalWeeks: 2,
			anchorDate: '2026-12-02',
		}),
		'2035-01-01',
	);
});

test('a validated schedule can walk dates without revalidating its params', () => {
	let reads = 0;
	const params = {
		get weekdays() {
			reads++;
			return 21;
		},
	};
	const schedule = recurrenceFor('custom_weekdays', params);
	const afterValidation = reads;
	assert.equal(schedule.chorePeriodStart('2026-12-02'), '2026-12-02');
	assert.equal(schedule.chorePeriodStart('2026-12-03'), null);
	// One mask read per date; validation would read it three more times.
	assert.equal(reads - afterValidation, 2);
	assert.throws(() => recurrenceFor('every_n_weeks', {}), RangeError);
});

// These calls are checked by tsc but must never execute.
// biome-ignore lint/correctness/noConstantCondition: compile-time coverage of required schedule arguments
if (false) {
	// @ts-expect-error A dynamic frequency may require schedule parameters.
	chorePeriodStart('custom_weekdays', '2026-12-02');
	// @ts-expect-error N-week previous periods require schedule parameters.
	previousPeriodStart('every_n_weeks', '2026-12-02');
	// @ts-expect-error Monthly due dates require their schedule parameters.
	choreDueDate('monthly', '2026-12-01', null);
	// @ts-expect-error N-week ends require schedule parameters.
	periodEnd('every_n_weeks', '2026-12-02');
}
