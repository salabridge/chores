import { describe, expect, it } from 'vitest';
import type { CalendarChore, CalendarRotation } from './calendar.ts';
import {
	buildChoresWeek,
	type ChoresWeekInput,
	dateRangeLabel,
	dayHeading,
	familyRows,
	isIsoDate,
	parseChoresView,
	parseWeekLayout,
	parseWeekParam,
	weekDates,
	weekHref,
	weekRangeLabel,
} from './chores-week.ts';

// 2026-11-25 is a Wednesday; its week runs Monday 11-23 to Sunday 11-29.
const TODAY = '2026-11-25';
const THIS_WEEK = '2026-11-23';

const chore = (overrides: Partial<CalendarChore> = {}): CalendarChore => ({
	id: 'bed',
	title: 'Make bed',
	description: null,
	type: 'personal',
	frequency: 'daily',
	dueTime: null,
	dueLabel: null,
	dueWeekday: null,
	assignedMemberId: 'mia',
	updatedAt: new Date('2026-11-01T00:00:00Z'),
	...overrides,
});

const members: ChoresWeekInput['members'] = [
	{
		id: 'mom',
		name: 'Mom',
		role: 'owner',
		avatarColor: null,
		avatarInitial: null,
	},
	{
		id: 'mia',
		name: 'Mia',
		role: 'kid',
		avatarColor: 'blue',
		avatarInitial: null,
	},
	{
		id: 'leo',
		name: 'Leo',
		role: 'kid',
		avatarColor: null,
		avatarInitial: null,
	},
];

const input = (overrides: Partial<ChoresWeekInput> = {}): ChoresWeekInput => ({
	today: TODAY,
	weekStart: THIS_WEEK,
	chores: [chore()],
	rotations: [],
	instances: [],
	memberNames: new Map([
		['mom', 'Mom'],
		['mia', 'Mia'],
		['leo', 'Leo'],
		['gone', 'Sam'],
	]),
	points: { bed: 5, dishes: 10, lawn: 20, bins: 15 },
	completions: [],
	members,
	...overrides,
});

const rotation: CalendarRotation = {
	choreId: 'dishes',
	currentMemberId: 'leo',
	members: [
		{ memberId: 'mia', position: 1, eligible: true },
		{ memberId: 'leo', position: 2, eligible: true },
	],
};
const dishes = chore({
	id: 'dishes',
	title: 'Dishes',
	type: 'rotation',
	assignedMemberId: null,
});

describe('view and layout cookies', () => {
	it('defaults to the list and By day', () => {
		expect(parseChoresView(undefined)).toBe('list');
		expect(parseChoresView('nonsense')).toBe('list');
		expect(parseChoresView('week')).toBe('week');
		expect(parseWeekLayout(undefined)).toBe('day');
		expect(parseWeekLayout('family')).toBe('family');
	});
});

describe('week parameter', () => {
	it('normalises any date to its ISO Monday', () => {
		expect(parseWeekParam('2026-12-17', TODAY)).toBe('2026-12-14');
		expect(parseWeekParam('2026-12-14', TODAY)).toBe('2026-12-14');
		// Sunday belongs to the week that started six days before.
		expect(parseWeekParam('2026-12-20', TODAY)).toBe('2026-12-14');
	});

	it('falls back to the current week when missing or invalid', () => {
		expect(parseWeekParam(null, TODAY)).toBe(THIS_WEEK);
		expect(parseWeekParam('2026-02-30', TODAY)).toBe(THIS_WEEK);
		expect(parseWeekParam('next week', TODAY)).toBe(THIS_WEEK);
		expect(isIsoDate('2026-02-28')).toBe(true);
		expect(isIsoDate('2026-2-28')).toBe(false);
	});

	it('builds week links', () => {
		expect(weekHref('2026-12-14')).toBe('/chores?view=week&week=2026-12-14');
	});
});

describe('labels', () => {
	it('words the week range', () => {
		expect(weekRangeLabel('2026-12-14')).toBe('Dec 14 – 20, 2026');
		expect(weekRangeLabel('2026-11-30')).toBe('Nov 30 – Dec 6, 2026');
		expect(weekRangeLabel('2026-12-28')).toBe('Dec 28, 2026 – Jan 3, 2027');
		expect(dateRangeLabel('2026-12-14', '2026-12-20', { year: false })).toBe(
			'Dec 14 – 20',
		);
	});

	it('words a day heading', () => {
		expect(dayHeading('2026-12-14')).toEqual({
			short: 'Mon',
			day: 14,
			long: 'Monday, December 14',
		});
	});
});

describe('buildChoresWeek', () => {
	it('lists the current week Monday to Sunday', () => {
		const week = buildChoresWeek(input({ weekStart: '2026-11-27' }));
		expect(week.weekStart).toBe(THIS_WEEK);
		expect(week.chores.map((c) => c.date)).toEqual(weekDates(THIS_WEEK));
		expect(week.chores[0]).toMatchObject({
			key: 'bed|2026-11-23',
			title: 'Make bed',
			points: 5,
			assigneeId: 'mia',
			forecast: false,
			done: false,
			anyDay: false,
		});
	});

	it('marks completed periods done, with who did it', () => {
		const week = buildChoresWeek(
			input({
				completions: [
					{ choreId: 'bed', periodStart: '2026-11-24', doneById: 'leo' },
				],
			}),
		);
		const tuesday = week.chores.find((c) => c.date === '2026-11-24');
		expect(tuesday).toMatchObject({ done: true, doneById: 'leo' });
		expect(week.chores.filter((c) => c.done)).toHaveLength(1);
	});

	it('shows a past week with its fixed turns and nobody on untouched rotation days', () => {
		const week = buildChoresWeek(
			input({
				weekStart: '2026-11-09',
				chores: [dishes],
				rotations: [rotation],
				instances: [
					{
						choreId: 'dishes',
						periodStart: '2026-11-10',
						assignedMemberId: 'mia',
					},
				],
			}),
		);
		expect(week.chores).toHaveLength(7);
		expect(week.chores.map((c) => c.assigneeId)).toEqual([
			null,
			'mia',
			null,
			null,
			null,
			null,
			null,
		]);
		expect(week.chores.some((c) => c.forecast)).toBe(false);
	});

	it('forecasts rotation turns from today, through the days before a future week', () => {
		// Leo has today (Wed 11-25); turns alternate from there, so Monday
		// 11-30 is the sixth hand-off: Leo, Mia, Leo, Mia, Leo, then Mia.
		const week = buildChoresWeek(
			input({
				weekStart: '2026-11-30',
				chores: [dishes],
				rotations: [rotation],
			}),
		);
		expect(week.chores.map((c) => c.assigneeId)).toEqual([
			'mia',
			'leo',
			'mia',
			'leo',
			'mia',
			'leo',
			'mia',
		]);
		expect(week.chores.every((c) => c.forecast)).toBe(true);
	});

	it('marks only the unfixed, open days of the current week as a forecast', () => {
		const week = buildChoresWeek(
			input({ chores: [dishes], rotations: [rotation] }),
		);
		expect(week.chores.map((c) => [c.date, c.assigneeId, c.forecast])).toEqual([
			['2026-11-23', null, false],
			['2026-11-24', null, false],
			['2026-11-25', 'leo', true],
			['2026-11-26', 'mia', true],
			['2026-11-27', 'leo', true],
			['2026-11-28', 'mia', true],
			['2026-11-29', 'leo', true],
		]);
	});

	it('puts a weekly chore with no due day in Any day once, with its range', () => {
		const week = buildChoresWeek(
			input({
				chores: [chore({ id: 'lawn', title: 'Mow lawn', frequency: 'weekly' })],
			}),
		);
		expect(week.chores).toHaveLength(1);
		expect(week.chores[0]).toMatchObject({
			anyDay: true,
			date: THIS_WEEK,
			endDate: '2026-11-29',
		});
	});

	it('handles a week that crosses a month boundary', () => {
		const week = buildChoresWeek(
			input({
				weekStart: '2026-11-30',
				chores: [
					chore({
						id: 'bins',
						title: 'Bins',
						frequency: 'monthly',
						dayOfMonth: 1,
						anchorDate: '2026-01-01',
					}),
					chore({ id: 'bed' }),
				],
			}),
		);
		expect(weekRangeLabel(week.weekStart)).toBe('Nov 30 – Dec 6, 2026');
		expect(week.chores.filter((c) => c.title === 'Make bed')).toHaveLength(7);
		expect(
			week.chores.filter((c) => c.title === 'Bins').map((c) => c.date),
		).toEqual(['2026-12-01']);
	});

	it('orders a day by due time, then untimed chores by title', () => {
		const week = buildChoresWeek(
			input({
				chores: [
					chore({ id: 'a', title: 'Zebra feeding' }),
					chore({ id: 'b', title: 'Apple picking' }),
					chore({ id: 'c', title: 'Late walk', dueTime: '19:00:00' }),
					chore({ id: 'd', title: 'Early walk', dueTime: '07:30:00' }),
				],
			}),
		);
		expect(
			week.chores.filter((c) => c.date === TODAY).map((c) => c.title),
		).toEqual(['Early walk', 'Late walk', 'Apple picking', 'Zebra feeding']);
	});

	it('lists members kids first, then parents, by name', () => {
		expect(buildChoresWeek(input()).members.map((m) => m.id)).toEqual([
			'leo',
			'mia',
			'mom',
		]);
	});
});

describe('familyRows', () => {
	it('gives every member a row, and adds Unassigned only when needed', () => {
		const rows = familyRows(buildChoresWeek(input()));
		expect(rows.map((r) => r.member?.id ?? null)).toEqual([
			'leo',
			'mia',
			'mom',
		]);
		expect(rows[0].days.every((d) => d.length === 0)).toBe(true);
		expect(rows[1].days.map((d) => d.length)).toEqual([1, 1, 1, 1, 1, 1, 1]);
	});

	it('puts nobody’s chores and removed members’ chores under Unassigned', () => {
		const rows = familyRows(
			buildChoresWeek(
				input({
					chores: [
						dishes,
						chore({
							id: 'lawn',
							title: 'Mow lawn',
							frequency: 'weekly',
							assignedMemberId: 'gone',
						}),
					],
					rotations: [rotation],
				}),
			),
		);
		const unassigned = rows.at(-1);
		expect(unassigned?.member).toBeNull();
		expect(unassigned?.anyDay.map((c) => c.title)).toEqual(['Mow lawn']);
		// Monday and Tuesday's dishes are past with no fixed turn.
		expect(unassigned?.days.map((d) => d.length)).toEqual([
			1, 1, 0, 0, 0, 0, 0,
		]);
	});
});
