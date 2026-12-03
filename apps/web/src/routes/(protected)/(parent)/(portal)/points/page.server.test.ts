import { beforeEach, expect, it, vi } from 'vitest';
import type { MemberSummary, ProfileState } from '#lib/server/profile-state.js';

const mocks = vi.hoisted(() => ({
	getProfileState: vi.fn<() => Promise<ProfileState>>(),
	loadPointsActivity: vi.fn(),
	loadPointsTotals: vi.fn(),
}));

vi.mock('#lib/server/profiles.js', () => ({
	getProfileState: mocks.getProfileState,
}));
vi.mock('#lib/server/auth.js', () => ({ requireUser: () => ({}) }));
vi.mock('#lib/server/household-points.js', () => ({
	loadPointsTotals: mocks.loadPointsTotals,
	loadPointsActivity: mocks.loadPointsActivity,
}));
vi.mock('#lib/server/household-today.js', () => ({
	householdClock: async () => ({ timeZone: 'UTC' }),
}));
vi.mock('#lib/server/drizzle.ts', () => ({ db: {} }));

const { load } = await import('./+page.server.ts');

const parent: MemberSummary = {
	id: 'parent',
	householdId: 'household',
	userId: 'parent-user',
	role: 'owner',
	displayName: 'Mom',
	avatarColor: null,
	avatarInitial: null,
};
const kid: MemberSummary = {
	...parent,
	id: '98765432-aaaa-bbbb-cccc-123456789012',
	userId: null,
	role: 'kid',
	displayName: 'Mia',
};
const run = (query = '') =>
	load({ url: new URL(`https://example.com/points${query}`) } as never);

beforeEach(() => {
	vi.resetAllMocks();
	mocks.getProfileState.mockResolvedValue({
		mode: 'self',
		actor: parent,
		member: parent,
	});
	mocks.loadPointsTotals.mockResolvedValue([parent, kid]);
	mocks.loadPointsActivity.mockResolvedValue({ entries: [] });
});

it.each(['owner', 'parent'] as const)(
	'lets an active %s filter the household feed',
	async (role) => {
		const actor = { ...parent, role };
		mocks.getProfileState.mockResolvedValue({
			mode: 'self',
			actor,
			member: actor,
		});
		expect(
			await run(`?days=all&member=${kid.id.toUpperCase()}&before=invalid`),
		).toMatchObject({
			window: 'all',
			memberId: kid.id,
			before: null,
		});
		expect(mocks.loadPointsActivity).toHaveBeenCalledWith({
			householdId: parent.householdId,
			since: null,
			memberId: kid.id,
			before: null,
		});
	},
);

it('ignores a member outside the active household roster and defaults to seven days', async () => {
	expect(
		await run('?member=00000000-0000-0000-0000-000000000001'),
	).toMatchObject({
		window: '7',
		memberId: null,
	});
	expect(mocks.loadPointsActivity).toHaveBeenCalledWith(
		expect.objectContaining({
			householdId: parent.householdId,
			since: expect.any(Date),
			memberId: null,
		}),
	);
});

it.each([
	{ mode: 'kid', actor: parent, member: kid },
	{
		mode: 'self',
		actor: { ...kid, userId: 'kid-user' },
		member: { ...kid, userId: 'kid-user' },
	},
] satisfies ProfileState[])(
	'refuses a kid in $mode mode before loading any points',
	async (state) => {
		mocks.getProfileState.mockResolvedValue(state);
		await expect(run()).rejects.toMatchObject({ status: 403 });
		expect(mocks.loadPointsTotals).not.toHaveBeenCalled();
		expect(mocks.loadPointsActivity).not.toHaveBeenCalled();
	},
);
