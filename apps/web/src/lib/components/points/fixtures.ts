import type {
	MemberPointsTotal,
	PointsActivity,
} from '#lib/household-points.js';

const mia = {
	id: 'mia',
	displayName: 'Mia',
	avatarColor: 'purple',
	avatarInitial: null,
};
const leo = {
	id: 'leo',
	displayName: 'Leo',
	avatarColor: 'blue',
	avatarInitial: null,
};
const mom = {
	id: 'mom',
	displayName: 'Mom',
	avatarColor: 'green',
	avatarInitial: null,
};

export const totalsFixture: MemberPointsTotal[] = [
	{ ...mia, balance: 185, earned: 65 },
	{ ...leo, balance: 120, earned: 40 },
	{ ...mom, balance: 0, earned: 0 },
];

export const completionFixture: PointsActivity = {
	id: 'completion',
	member: mia,
	createdAt: '2026-11-20T02:15:00Z',
	delta: 20,
	reason: 'completion',
	adjustmentKind: null,
	choreTitle: 'Take out the trash',
	stageTitle: null,
	rewardTitle: null,
	doneByName: 'Mia',
	assigneeName: 'Leo',
	actorName: null,
	note: null,
};

export const activityFixture: PointsActivity[] = [
	{
		...completionFixture,
		id: 'gift',
		createdAt: '2026-11-20T02:42:00Z',
		reason: 'adjustment',
		adjustmentKind: 'gift',
		delta: 35,
		actorName: 'Mom',
		note: 'Helped bring in the groceries',
	},
	completionFixture,
	{
		...completionFixture,
		id: 'claim',
		member: leo,
		createdAt: '2026-11-19T01:30:00Z',
		reason: 'reward_claim',
		rewardTitle: 'Pick movie night',
		delta: -50,
	},
	{
		...completionFixture,
		id: 'reversal',
		member: leo,
		createdAt: '2026-11-19T00:50:00Z',
		reason: 'reversal',
		choreTitle: 'Feed the dog',
		actorName: 'Mom',
		delta: -10,
	},
];
