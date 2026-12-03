import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	choreDueDate,
	chorePeriodStart,
	earliestPeriodStart,
	type FrequencyEra,
	frequencyHistoryForChange,
	localDate,
	nextPeriodBoundary,
	periodEnd,
	previousPeriodStart,
} from './recurrence.ts';
import { duePeriods, resolveDueChores } from './streaks.ts';

const dailyUntilThursday: FrequencyEra[] = [
	{ frequency: 'daily', until: '2026-12-03' },
];

test('daily to weekly preserves Wednesday and starts a shortened week on Thursday', () => {
	const params = { frequencyHistory: dailyUntilThursday };
	assert.equal(chorePeriodStart('weekly', '2026-12-02', params), '2026-12-02');
	assert.equal(chorePeriodStart('weekly', '2026-12-03', params), '2026-12-03');
	assert.equal(chorePeriodStart('weekly', '2026-12-06', params), '2026-12-03');
	assert.equal(chorePeriodStart('weekly', '2026-12-07', params), '2026-12-07');
	assert.equal(periodEnd('weekly', '2026-12-03', params), '2026-12-06');
	assert.equal(
		previousPeriodStart('weekly', '2026-12-03', params),
		'2026-12-02',
	);
	assert.equal(
		previousPeriodStart('weekly', '2026-12-07', params),
		'2026-12-03',
	);
	assert.equal(choreDueDate('weekly', '2026-12-03', 1, params), '2026-12-03');
});

test('weekly to daily keeps the completed weekly window through Sunday', () => {
	const params = {
		frequencyHistory: [
			{ frequency: 'weekly', until: '2026-12-07' },
		] as FrequencyEra[],
	};
	assert.equal(chorePeriodStart('daily', '2026-12-02', params), '2026-11-30');
	assert.equal(chorePeriodStart('daily', '2026-12-06', params), '2026-11-30');
	assert.equal(chorePeriodStart('daily', '2026-12-07', params), '2026-12-07');
	assert.equal(periodEnd('daily', '2026-11-30', params), '2026-12-06');
	assert.equal(
		earliestPeriodStart([{ frequency: 'daily', ...params }], '2026-12-02'),
		'2026-11-30',
	);
});

test('boundaries follow household dates and all supported old schedules', () => {
	const today = localDate('America/Los_Angeles', new Date('2026-12-03T02:00Z'));
	assert.equal(today, '2026-12-02');
	assert.equal(nextPeriodBoundary('daily', today, {}), '2026-12-03');
	assert.equal(nextPeriodBoundary('weekly', today, {}), '2026-12-07');
	assert.equal(nextPeriodBoundary('monthly', today, {}), '2027-01-01');
	assert.equal(nextPeriodBoundary('weekends', today, {}), '2026-12-05');
	assert.equal(nextPeriodBoundary('weekends', '2026-12-05', {}), '2026-12-06');
	assert.equal(
		nextPeriodBoundary('custom_weekdays', today, { weekdays: 1 }),
		'2026-12-07',
	);
	assert.equal(
		nextPeriodBoundary('every_n_weeks', today, {
			intervalWeeks: 2,
			anchorDate: '2026-11-30',
		}),
		'2026-12-14',
	);
});

test('repeated pending edits reuse the boundary; later edits retain every past era', () => {
	const history = frequencyHistoryForChange(
		{ frequency: 'daily' },
		'2026-12-02',
	);
	assert.deepEqual(
		history,
		dailyUntilThursday.map((era) => ({
			...era,
			weekdays: undefined,
			intervalWeeks: undefined,
			anchorDate: undefined,
			dayOfMonth: undefined,
			dueWeekday: undefined,
		})),
	);
	const weekly = { frequency: 'weekly' as const, frequencyHistory: history };
	assert.deepEqual(frequencyHistoryForChange(weekly, '2026-12-02'), history);
	const later = frequencyHistoryForChange(weekly, '2026-12-04');
	assert.equal(later[1].until, '2026-12-07');
	assert.equal(later[1].frequency, 'weekly');
	const params = { frequencyHistory: later };
	assert.equal(
		chorePeriodStart('weekends', '2026-12-02', params),
		'2026-12-02',
	);
	assert.equal(
		chorePeriodStart('weekends', '2026-12-06', params),
		'2026-12-03',
	);
	assert.equal(chorePeriodStart('weekends', '2026-12-07', params), null);
	assert.equal(
		chorePeriodStart('weekends', '2026-12-12', params),
		'2026-12-12',
	);
});

test('custom weekday and interval changes retain their original parameters', () => {
	const frequencyHistory: FrequencyEra[] = [
		{ frequency: 'custom_weekdays', weekdays: 5, until: '2026-12-03' },
		{
			frequency: 'every_n_weeks',
			intervalWeeks: 2,
			anchorDate: '2026-11-30',
			until: '2026-12-14',
		},
	];
	const params = { frequencyHistory };
	assert.equal(chorePeriodStart('daily', '2026-12-01', params), null);
	assert.equal(chorePeriodStart('daily', '2026-12-02', params), '2026-12-02');
	assert.equal(chorePeriodStart('daily', '2026-12-13', params), '2026-12-03');
	assert.equal(periodEnd('daily', '2026-12-03', params), '2026-12-13');
	assert.equal(
		previousPeriodStart('daily', '2026-12-14', params),
		'2026-12-03',
	);
});

test('the first monthly window ends at month end rather than a month after the change', () => {
	const params = { frequencyHistory: dailyUntilThursday, dayOfMonth: 1 };
	assert.equal(periodEnd('monthly', '2026-12-03', params), '2026-12-31');
	assert.equal(
		choreDueDate('monthly', '2026-12-03', null, params),
		'2026-12-03',
	);
	assert.deepEqual(
		duePeriods('monthly', '2026-12-01', '2026-12-01', '2026-12-31', params),
		[
			['2026-12-01', '2026-12-01'],
			['2026-12-02', '2026-12-02'],
			['2026-12-03', '2026-12-31'],
		],
	);
});

test('streaks preserve completed daily history and count a shortened weekly window once', () => {
	const due = resolveDueChores({
		chores: [
			{
				id: 'c',
				frequency: 'weekly',
				frequencyHistory: dailyUntilThursday,
				assignedMemberId: 'kid',
				createdAt: new Date('2026-12-02T00:00Z'),
			},
		],
		instances: [
			{
				id: 'daily',
				choreId: 'c',
				periodStart: '2026-12-02',
				assignedMemberId: 'kid',
			},
			{
				id: 'weekly',
				choreId: 'c',
				periodStart: '2026-12-03',
				assignedMemberId: 'kid',
			},
		],
		completions: [
			{ instanceId: 'daily', completedAt: new Date('2026-12-02T12:00Z') },
			{ instanceId: 'weekly', completedAt: new Date('2026-12-04T12:00Z') },
		],
		timeZone: 'UTC',
		from: '2026-12-02',
		today: '2026-12-06',
	});
	assert.deepEqual(due, [
		{ memberId: 'kid', date: '2026-12-02', outcome: 'done' },
		{ memberId: 'kid', date: '2026-12-06', outcome: 'done' },
	]);
});
