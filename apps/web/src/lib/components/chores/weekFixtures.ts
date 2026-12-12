import type { ChoresWeek, WeekChore, WeekMember } from '#lib/chores-week.js';

// Fixed data for the week view's specs and stories (stories are Chromatic
// snapshots, so no real dates or randomness). The week of Dec 14, 2026, seen
// on Wednesday the 16th.

export const weekMembers: WeekMember[] = [
	{
		id: 'leo',
		name: 'Leo',
		role: 'kid',
		avatarColor: 'green',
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
		id: 'dad',
		name: 'Dad',
		role: 'parent',
		avatarColor: null,
		avatarInitial: 'D',
	},
	{
		id: 'mom',
		name: 'Mom',
		role: 'owner',
		avatarColor: 'purple',
		avatarInitial: null,
	},
];

const base: WeekChore = {
	key: '',
	choreId: '',
	title: '',
	periodStart: '',
	date: '',
	endDate: '',
	anyDay: false,
	dueTime: null,
	dueLabel: null,
	points: 10,
	assigneeId: null,
	forecast: false,
	done: false,
	doneById: null,
};

const on = (
	choreId: string,
	title: string,
	date: string,
	extra: Partial<WeekChore> = {},
): WeekChore => ({
	...base,
	key: `${choreId}|${date}`,
	choreId,
	title,
	periodStart: date,
	date,
	endDate: date,
	...extra,
});

export const bedDone = on('bed', 'Make bed', '2026-12-14', {
	points: 5,
	assigneeId: 'mia',
	done: true,
	doneById: 'mia',
});
export const bedFavour = on('bed', 'Make bed', '2026-12-15', {
	points: 5,
	assigneeId: 'mia',
	done: true,
	doneById: 'leo',
});
export const bedToday = on('bed', 'Make bed', '2026-12-16', {
	points: 5,
	assigneeId: 'mia',
});
export const dishesNobody = on('dishes', 'Dishes', '2026-12-14');
export const dishesForecast = on('dishes', 'Dishes', '2026-12-17', {
	assigneeId: 'mia',
	forecast: true,
});
export const walkDog = on('walk', 'Walk the dog', '2026-12-16', {
	dueTime: '07:30:00',
	points: 15,
	assigneeId: 'leo',
});
export const bins = on('bins', 'Take out bins', '2026-12-17', {
	dueLabel: 'after dinner',
	points: 20,
	assigneeId: 'mom',
});
export const lawn: WeekChore = {
	...on('lawn', 'Mow the lawn', '2026-12-14', {
		points: 30,
		assigneeId: 'mom',
	}),
	endDate: '2026-12-20',
	anyDay: true,
};
export const plants: WeekChore = {
	...on('plants', 'Water plants', '2026-12-14'),
	endDate: '2026-12-20',
	anyDay: true,
};

export const fullWeek: ChoresWeek = {
	weekStart: '2026-12-14',
	today: '2026-12-16',
	chores: [
		bedDone,
		dishesNobody,
		bedFavour,
		walkDog,
		bedToday,
		bins,
		dishesForecast,
		lawn,
		plants,
	],
	members: weekMembers,
	names: { leo: 'Leo', mia: 'Mia', dad: 'Dad', mom: 'Mom' },
};

/** Everyone has their chores: no Unassigned row and no Any day chores. */
export const assignedWeek: ChoresWeek = {
	...fullWeek,
	chores: [bedDone, bedFavour, walkDog, bedToday, bins, dishesForecast],
};

export const emptyWeek: ChoresWeek = { ...fullWeek, chores: [] };
