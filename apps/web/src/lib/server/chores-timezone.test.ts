import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	emptyDraft,
	toCreateInput,
	toUpdateInput,
	validateDraft,
} from '../chore-creator.ts';
import {
	defaultRotationMembers,
	toCreateRotationInput,
} from '../chore-eligibility.ts';

const mocks = vi.hoisted(() => {
	const queue: unknown[][] = [];
	const select: Record<string, unknown> = {
		// biome-ignore lint/suspicious/noThenProperty: Drizzle queries are awaitable
		then: (resolve: (rows: unknown[]) => void) => resolve(queue.shift() ?? []),
	};
	for (const method of ['from', 'where', 'orderBy'])
		select[method] = () => select;
	const batch = vi.fn(async () => [
		[{ id: '11111111-1111-4111-8111-111111111111' }],
	]);
	const update = {
		set: () => update,
		where: () => update,
		returning: () => update,
	};
	return {
		queue,
		batch,
		db: {
			select: () => select,
			insert: () => ({ values: () => ({}) }),
			update: () => update,
			batch,
		},
	};
});
vi.mock('./drizzle.ts', () => ({ db: mocks.db }));

const { createPersonalChore, createRotationChore, updateChoreFromInput } =
	await import('./chores.ts');
const actor = { householdId: 'h1', userId: 'u1' };
const members = [
	{ id: 'leo', name: 'Leo' },
	{ id: 'mia', name: 'Mia' },
];
const choreId = '11111111-1111-4111-8111-111111111111';

beforeEach(() => {
	vi.useFakeTimers();
	mocks.queue.length = 0;
	mocks.batch.mockClear();
});
afterEach(() => vi.useRealTimers());

describe.each([
	{
		timeZone: 'Pacific/Auckland',
		now: '2026-12-02T19:00:00Z',
		today: '2026-12-03',
		max: '2027-12-02',
		tooLate: '2027-12-03',
	},
	{
		timeZone: 'America/Los_Angeles',
		now: '2026-12-03T03:00:00Z',
		today: '2026-12-02',
		max: '2027-12-01',
		tooLate: '2027-12-02',
	},
])(
	'anchor validation in $timeZone near midnight UTC',
	({ timeZone, now, today, max, tooLate }) => {
		for (const operation of ['personal', 'rotation', 'update'] as const) {
			it(`${operation} accepts the form's last allowed day and rejects the next day`, async () => {
				vi.setSystemTime(new Date(now));
				const draft = {
					...emptyDraft(operation === 'rotation' ? 'rotation' : 'personal'),
					title: 'Wash sheets',
					assigneeId: 'leo',
					frequency: 'every_n_weeks' as const,
					intervalWeeks: 2,
					anchorDate: max,
				};
				expect(validateDraft(draft, today).recurrence).toBeUndefined();
				const run = (anchorDate: string) => {
					const input = toCreateInput({ ...draft, anchorDate });
					if (operation === 'rotation') {
						mocks.queue.push(members, [{ timeZone }]);
						return createRotationChore(
							actor,
							toCreateRotationInput(
								{ ...draft, anchorDate },
								defaultRotationMembers(members),
							),
						);
					}
					mocks.queue.push([{ timeZone }]);
					if (operation === 'personal') {
						mocks.queue.push([{ id: 'leo' }]);
						return createPersonalChore(actor, input);
					}
					mocks.queue.push(
						[
							{
								...input,
								id: choreId,
								type: 'personal',
								assignedMemberId: 'leo',
								updatedAt: new Date(now),
							},
						],
						[],
						[{ id: 'leo' }],
						[{ timeZone }],
					);
					return updateChoreFromInput(
						actor,
						toUpdateInput({ ...draft, anchorDate }, choreId, now),
					);
				};
				await expect(run(max)).resolves.toHaveProperty('id');
				expect(mocks.batch).toHaveBeenCalledTimes(1);
				mocks.queue.length = 0;
				expect(
					validateDraft({ ...draft, anchorDate: tooLate }, today).recurrence,
				).toContain('52 weeks ahead');
				await expect(run(tooLate)).rejects.toThrow('52 weeks ahead');
				expect(mocks.batch).toHaveBeenCalledTimes(1);
			});
		}
	},
);
