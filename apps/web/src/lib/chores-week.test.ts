import { describe, expect, it } from 'vitest';
import type { CalendarChore, CalendarRotation } from './calendar.ts';
import {
	buildChoresWeek,
	type ChoresWeekInput,
	dateRangeLabel,
	dayHeading,
	familyRows,
	familyStatusText,
	initialDay,
	isIsoDate,
	latestWeekStart,
	myStatusText,
	myWeekChores,
	otherTurnText,
	parseTodayView,
	parseWeekParam,
	parseWeekScope,
	rowCounts,
	type WeekChore,
	weekChoreStatus,
	weekDates,
	weekHref,
	weekProgress,
	weekRangeLabel,
	weekTitle,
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

describe('view and scope parameters', () => {
	it('defaults to Today and My chores', () => {
		expect(parseTodayView(null)).toBe('today');
		expect(parseTodayView('nonsense')).toBe('today');
		expect(parseTodayView('week')).toBe('week');
		expect(parseWeekScope(null)).toBe('mine');
		expect(parseWeekScope('family')).toBe('family');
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

	it('caps how far ahead the week can go', () => {
		const latest = latestWeekStart(TODAY);
		expect(latest).toBe('2027-11-22');
		expect(parseWeekParam(latest, TODAY)).toBe(latest);
		expect(parseWeekParam('2027-11-29', TODAY)).toBe(latest);
		expect(parseWeekParam('9999-12-27', TODAY)).toBe(latest);
		// Past weeks only span one week, so they aren't capped.
		expect(parseWeekParam('2001-01-03', TODAY)).toBe('2001-01-01');
	});

	it('builds week links, leaving out the current week and My chores', () => {
		expect(weekHref('2026-12-14')).toBe('/today?view=week&week=2026-12-14');
		expect(weekHref('2026-12-14', 'family')).toBe(
			'/today?view=week&week=2026-12-14&scope=family',
		);
		expect(weekHref(null)).toBe('/today?view=week');
		expect(weekHref(null, 'family', '#today')).toBe(
			'#today?view=week&scope=family',
		);
	});

	it('opens the day list on today, or on Monday in another week', () => {
		expect(initialDay({ weekStart: THIS_WEEK, today: TODAY })).toBe(TODAY);
		expect(initialDay({ weekStart: '2026-11-30', today: TODAY })).toBe(
			'2026-11-30',
		);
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
			weekday: 'Monday',
			day: 14,
			medium: 'Monday, Dec 14',
			long: 'Monday, December 14',
		});
	});

	it('titles the calendar with the range and ISO week number', () => {
		expect(weekTitle('2026-10-05')).toEqual({ range: 'Oct 5–11', number: 41 });
		expect(weekTitle('2026-11-30')).toEqual({
			range: 'Nov 30–Dec 6',
			number: 49,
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
			shared: false,
			stages: { done: 0, total: 0 },
		});
	});

	it('marks rotations as shared and counts each period’s stages', () => {
		const week = buildChoresWeek(
			input({
				chores: [chore(), dishes],
				rotations: [
					{
						...rotation,
						members: [
							...rotation.members,
							{ memberId: 'mom', position: 3, eligible: false },
						],
					},
				],
				stageTotals: { bed: 3 },
				stageProgress: { 'bed|2026-11-25': 2 },
			}),
		);
		const bed = week.chores.filter((c) => c.choreId === 'bed');
		expect(bed.find((c) => c.date === TODAY)?.stages).toEqual({
			done: 2,
			total: 3,
		});
		expect(bed.find((c) => c.date === '2026-11-26')?.stages).toEqual({
			done: 0,
			total: 3,
		});
		expect(bed[0].loopMemberIds).toEqual([]);
		expect(week.chores.find((c) => c.choreId === 'dishes')).toMatchObject({
			shared: true,
			loopMemberIds: ['mia', 'leo'],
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

	it('files a done chore under whoever did it when nobody had the turn', () => {
		const rows = familyRows(
			buildChoresWeek(
				input({
					chores: [dishes],
					rotations: [rotation],
					completions: [
						{ choreId: 'dishes', periodStart: '2026-11-23', doneById: 'mia' },
					],
				}),
			),
		);
		const mia = rows.find((r) => r.member?.id === 'mia');
		expect(mia?.days[0].map((c) => c.choreId)).toEqual(['dishes']);
		// Tuesday's still has nobody.
		expect(rows.at(-1)?.member).toBeNull();
		expect(rows.at(-1)?.days[0]).toEqual([]);
		expect(rows.at(-1)?.days[1]).toHaveLength(1);
	});
});

describe('scope and progress', () => {
	const card = (overrides: Partial<WeekChore>): WeekChore => ({
		key: 'x|2026-11-25',
		choreId: 'x',
		title: 'X',
		periodStart: TODAY,
		date: TODAY,
		endDate: TODAY,
		anyDay: false,
		dueTime: null,
		dueLabel: null,
		points: 10,
		shared: false,
		loopMemberIds: [],
		stages: { done: 0, total: 0 },
		assigneeId: 'mia',
		forecast: false,
		done: false,
		doneById: null,
		...overrides,
	});

	it('gives My chores the viewer’s chores, their rotations and any they did for someone else', () => {
		const week = buildChoresWeek(
			input({ chores: [chore(), dishes], rotations: [rotation] }),
		);
		const favour = {
			...week.chores[0],
			done: true,
			doneById: 'leo',
			key: 'favour',
		};
		const mine = myWeekChores(
			{ ...week, chores: [...week.chores, favour] },
			'leo',
		);
		// Every dishes day, whoever's turn it is.
		expect(
			mine.filter((c) => c !== favour && c.choreId === 'dishes'),
		).toHaveLength(7);
		expect(myWeekChores(week, 'mom').some((c) => c.choreId === 'dishes')).toBe(
			false,
		);
		expect(mine).toContain(favour);
		expect(mine.some((c) => c.choreId === 'bed' && !c.done)).toBe(false);
	});

	it('counts done out of all, and only the earner’s points', () => {
		const chores = [
			card({ done: true, doneById: 'mia', points: 5 }),
			card({ done: true, doneById: 'leo', points: 20 }),
			card({}),
		];
		expect(weekProgress(chores)).toEqual({ done: 2, total: 3, points: 25 });
		expect(weekProgress(chores, 'mia')).toEqual({
			done: 2,
			total: 3,
			points: 5,
		});
		expect(weekProgress([])).toEqual({ done: 0, total: 0, points: 0 });
	});

	it('counts a family row', () => {
		const rows = familyRows(buildChoresWeek(input()));
		expect(rowCounts(rows[1])).toEqual({ done: 0, total: 7 });
	});

	it('works out where a chore stands for the viewer', () => {
		expect(weekChoreStatus(card({ done: true }), 'mia', TODAY)).toBe('done');
		expect(
			weekChoreStatus(
				card({ date: '2026-11-24', endDate: '2026-11-24' }),
				'mia',
				TODAY,
			),
		).toBe('missed');
		expect(
			weekChoreStatus(
				card({ date: '2026-11-26', endDate: '2026-11-26' }),
				'mia',
				TODAY,
			),
		).toBe('upcoming');
		expect(
			weekChoreStatus(card({ stages: { done: 1, total: 3 } }), 'mia', TODAY),
		).toBe('in-progress');
		expect(weekChoreStatus(card({ shared: true }), 'mia', TODAY)).toBe(
			'my-turn',
		);
		expect(weekChoreStatus(card({ shared: true }), 'leo', TODAY)).toBe('todo');
		// An Any day chore whose week has started is open, not upcoming.
		expect(
			weekChoreStatus(
				card({ anyDay: true, date: THIS_WEEK, endDate: '2026-11-29' }),
				'mia',
				TODAY,
			),
		).toBe('todo');
	});

	it('words the status for My chores', () => {
		expect(myStatusText(card({ done: true }), 'mia', TODAY)).toBe('Completed');
		expect(
			myStatusText(card({ stages: { done: 1, total: 3 } }), 'mia', TODAY),
		).toBe('In Progress');
		expect(myStatusText(card({ shared: true }), 'mia', TODAY)).toBe('My Turn');
		expect(myStatusText(card({}), 'mia', TODAY)).toBe('Todo');
		const later = { date: '2026-11-27', endDate: '2026-11-27' };
		expect(myStatusText(card(later), 'mia', TODAY)).toBe('Upcoming');
		expect(
			myStatusText(
				card({ ...later, shared: true, forecast: true }),
				'mia',
				TODAY,
			),
		).toBe('Likely your turn');
		// Mia's forecast turn, seen by Leo, isn't his.
		expect(
			myStatusText(
				card({ ...later, shared: true, forecast: true }),
				'leo',
				TODAY,
			),
		).toBe('Upcoming');
		expect(
			myStatusText(
				card({ date: '2026-11-23', endDate: '2026-11-23' }),
				'mia',
				TODAY,
			),
		).toBe('Missed');
	});

	it('says whose turn an open rotation is when it isn’t the viewer’s', () => {
		const names = { mia: 'Mia' };
		const turn = card({ shared: true });
		expect(otherTurnText(turn, 'leo', names)).toBe('Mia’s turn');
		expect(otherTurnText({ ...turn, forecast: true }, 'leo', names)).toBe(
			'Likely Mia’s turn',
		);
		expect(otherTurnText(turn, 'mia', names)).toBeNull();
		expect(otherTurnText({ ...turn, done: true }, 'leo', names)).toBeNull();
		expect(
			otherTurnText({ ...turn, assigneeId: null }, 'leo', names),
		).toBeNull();
		expect(otherTurnText(card({}), 'leo', names)).toBeNull();
	});

	it('words the status for Whole family', () => {
		expect(
			familyStatusText(card({ done: true, shared: true }), 'leo', TODAY),
		).toBe('Done · Shared');
		expect(
			familyStatusText(card({ stages: { done: 0, total: 3 } }), 'leo', TODAY),
		).toBe('Stage 1 of 3');
		expect(
			familyStatusText(card({ stages: { done: 1, total: 3 } }), 'leo', TODAY),
		).toBe('Stage 2 of 3');
		expect(familyStatusText(card({ dueTime: '20:00:00' }), 'leo', TODAY)).toBe(
			'Due 8:00 PM',
		);
		expect(
			familyStatusText(
				card({ dueLabel: 'after dinner', shared: true }),
				'leo',
				TODAY,
			),
		).toBe('After dinner · Shared');
		expect(familyStatusText(card({ shared: true }), 'mia', TODAY)).toBe(
			'My Turn · Shared',
		);
		const later = { date: '2026-11-27', endDate: '2026-11-27' };
		expect(familyStatusText(card(later), 'leo', TODAY)).toBe('Scheduled');
		expect(
			familyStatusText(card({ ...later, forecast: true }), 'leo', TODAY),
		).toBe('Likely');
	});
});
