import {
	type ChoresWeek,
	compareWeekChores,
	type WeekChore,
	type WeekMember,
} from '#lib/chores-week.js';

// Fixed data for the Chore week's specs and stories (stories are Chromatic
// snapshots, so no real dates or randomness). The mock's week of Oct 5–11,
// 2026 (week 41), seen by Leo on Friday the 9th.

export const VIEWER = 'leo';

export const weekMembers: WeekMember[] = [
	{
		id: 'leo',
		name: 'Leo',
		role: 'kid',
		avatarColor: 'blue',
		avatarInitial: null,
	},
	{
		id: 'mia',
		name: 'Mia',
		role: 'kid',
		avatarColor: 'purple',
		avatarInitial: null,
	},
	{
		id: 'dad',
		name: 'Dad',
		role: 'parent',
		avatarColor: 'pink',
		avatarInitial: null,
	},
	{
		id: 'mom',
		name: 'Mom',
		role: 'owner',
		avatarColor: 'teal',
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
	shared: false,
	loopMemberIds: [],
	stages: { done: 0, total: 0 },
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

const doneBy = (id: string) => ({ assigneeId: id, done: true, doneById: id });

// Leo's week, as in the desktop and mobile mocks.
export const roomMon = on('room-leo', 'Clean Your Room', '2026-10-05', {
	points: 15,
	...doneBy('leo'),
});
export const dogTue = on('dog', 'Feed the Dog', '2026-10-06', {
	shared: true,
	...doneBy('leo'),
});
export const dishwasherWed = on('dishwasher', 'Run Dishwasher', '2026-10-07', {
	shared: true,
	...doneBy('leo'),
});
export const recyclingWed = on(
	'recycling',
	'Take Out Recycling',
	'2026-10-07',
	{ ...doneBy('leo') },
);
export const dogThu = on('dog', 'Feed the Dog', '2026-10-08', {
	shared: true,
	...doneBy('leo'),
});
/** Started: one of three stages done. */
export const roomFri = on('room-leo', 'Clean Your Room', '2026-10-09', {
	points: 15,
	assigneeId: 'leo',
	stages: { done: 1, total: 3 },
});
/** A rotation that is Leo's turn today. */
export const toiletFri = on('toilet', 'Clean Bathroom Toilet', '2026-10-09', {
	points: 20,
	shared: true,
	assigneeId: 'leo',
});
export const recyclingFri = on(
	'recycling',
	'Take Out Recycling',
	'2026-10-09',
	{
		assigneeId: 'leo',
		dueTime: '20:00:00',
	},
);
/** Mia's turn of a rotation Leo is in too. */
export const dishwasherMia = on('dishwasher', 'Run Dishwasher', '2026-10-09', {
	shared: true,
	assigneeId: 'mia',
	loopMemberIds: ['leo', 'mia'],
});
/** Leo's turn, done for him by Mia. */
export const dogFri = on('dog', 'Feed the Dog', '2026-10-09', {
	shared: true,
	assigneeId: 'leo',
	done: true,
	doneById: 'mia',
});
export const roomSat = on('room-leo', 'Clean Your Room', '2026-10-10', {
	points: 15,
	assigneeId: 'leo',
});

// Everyone else's, as in the tablet mock.
const mia = [
	on('room-mia', 'Clean Your Room', '2026-10-05', doneBy('mia')),
	on('table', 'Set the Table', '2026-10-05', doneBy('mia')),
	on('laundry-mia', 'Fold Laundry', '2026-10-06', doneBy('mia')),
	on('room-mia', 'Clean Your Room', '2026-10-07', doneBy('mia')),
	on('table', 'Set the Table', '2026-10-08', doneBy('mia')),
	on('room-mia', 'Clean Your Room', '2026-10-09', {
		assigneeId: 'mia',
		stages: { done: 1, total: 3 },
	}),
	on('plants', 'Water Plants', '2026-10-11', { assigneeId: 'mia' }),
];
const mom = [
	on('dishwasher', 'Run Dishwasher', '2026-10-05', {
		shared: true,
		...doneBy('mom'),
	}),
	on('counters', 'Wipe Counters', '2026-10-06', doneBy('mom')),
	on('dishwasher', 'Run Dishwasher', '2026-10-09', {
		shared: true,
		assigneeId: 'mom',
		dueLabel: 'after dinner',
	}),
	on('lunches', 'Prep Lunches', '2026-10-11', { assigneeId: 'mom' }),
];
const dad = [
	on('trash', 'Take Out Trash', '2026-10-05', doneBy('dad')),
	on('dishwasher', 'Run Dishwasher', '2026-10-06', {
		shared: true,
		...doneBy('dad'),
	}),
	on('sweep', 'Sweep Kitchen', '2026-10-07', doneBy('dad')),
	/** A forecast: the rotation's turn isn't fixed yet. */
	on('dishwasher', 'Run Dishwasher', '2026-10-10', {
		shared: true,
		assigneeId: 'dad',
		forecast: true,
	}),
	on('trash', 'Take Out Trash', '2026-10-11', { assigneeId: 'dad' }),
];

/** A weekly chore with no due day: it shows once, as Any day. */
export const carAnyDay: WeekChore = {
	...on('car', 'Wash the Car', '2026-10-05', { points: 25, assigneeId: 'dad' }),
	endDate: '2026-10-11',
	anyDay: true,
};
/** A past rotation day nobody had a fixed turn for. */
export const bathroomNobody = on('bathroom', 'Tidy Bathroom', '2026-10-06', {
	shared: true,
});

const leo = [
	roomMon,
	dogTue,
	dishwasherWed,
	recyclingWed,
	dogThu,
	roomFri,
	toiletFri,
	recyclingFri,
	dogFri,
	roomSat,
];

export const mockWeek: ChoresWeek = {
	weekStart: '2026-10-05',
	today: '2026-10-09',
	// In the order `buildChoresWeek` returns them.
	chores: [...leo, ...mia, ...mom, ...dad].sort(compareWeekChores),
	members: weekMembers,
	names: { leo: 'Leo', mia: 'Mia', dad: 'Dad', mom: 'Mom' },
};

/** The mock's week plus an Any day chore and a chore with nobody assigned. */
export const fullWeek: ChoresWeek = {
	...mockWeek,
	chores: [...mockWeek.chores, carAnyDay, bathroomNobody].sort(
		compareWeekChores,
	),
};

export const emptyWeek: ChoresWeek = { ...mockWeek, chores: [] };

/** Next week, seen from the mock's Friday: nothing is today. */
export const nextWeek: ChoresWeek = {
	...mockWeek,
	weekStart: '2026-10-12',
	chores: [
		on('room-leo', 'Clean Your Room', '2026-10-12', {
			points: 15,
			assigneeId: 'leo',
		}),
		on('toilet', 'Clean Bathroom Toilet', '2026-10-14', {
			points: 20,
			shared: true,
			assigneeId: 'leo',
			forecast: true,
		}),
	],
};
