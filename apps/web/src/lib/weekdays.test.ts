import { describe, expect, it } from 'vitest';
import {
	dueDayText,
	scheduleLabel,
	WEEKDAYS,
	weekdayShort,
} from './weekdays.ts';

describe('weekdays', () => {
	it('runs Monday (1) to Sunday (7)', () => {
		expect(WEEKDAYS.map((d) => [d.value, d.short])).toEqual([
			[1, 'Mon'],
			[2, 'Tue'],
			[3, 'Wed'],
			[4, 'Thu'],
			[5, 'Fri'],
			[6, 'Sat'],
			[7, 'Sun'],
		]);
		expect(weekdayShort(4)).toBe('Thu');
	});

	it('labels the schedule with the due day of a weekly chore', () => {
		expect(scheduleLabel('weekly', 4)).toBe('Weekly · Thu');
		expect(scheduleLabel('weekly', null)).toBe('Weekly');
		expect(scheduleLabel('daily', null)).toBe('Daily');
		expect(scheduleLabel('weekends', undefined)).toBe('Weekends');
		// Only weekly chores have a day; anything else ignores one.
		expect(scheduleLabel('daily', 4)).toBe('Daily');
		expect(scheduleLabel('weekly', 0)).toBe('Weekly');
	});

	it('words the due day relative to today', () => {
		expect(dueDayText('today', 4)).toBe('Due today');
		expect(dueDayText('upcoming', 4)).toBe('Due Thu');
		expect(dueDayText('overdue', 4)).toBe('Was due Thu');
	});
});

it('shows the start week while an N-week schedule is still in the future', () => {
	const params = { intervalWeeks: 2, anchorDate: '2027-01-06' };
	expect(scheduleLabel('every_n_weeks', null, params, '2026-12-02')).toBe(
		'Every 2 weeks · from Jan 4',
	);
	expect(scheduleLabel('every_n_weeks', null, params, '2027-01-04')).toBe(
		'Every 2 weeks',
	);
	expect(
		scheduleLabel(
			'every_n_weeks',
			null,
			{ ...params, anchorDate: '2027-01-10' },
			'2027-01-03',
		),
	).toBe('Every 2 weeks · from Jan 4');
});
