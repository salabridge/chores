import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getTableName, type SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { ChoreFrequency } from '../schema/chore-frequency.ts';
import type { AuthenticatedTx } from './authenticated-db.ts';
import { householdStreaks } from './household-streaks.ts';
import { addDays, type RecurrenceParams } from './recurrence.ts';

for (const [frequency, params, earliest] of [
	['daily', {}, '2026-11-29'],
	['weekly', {}, '2026-11-23'],
	['monthly', {}, '2026-11-01'],
	[
		'every_n_weeks',
		{ intervalWeeks: 52, anchorDate: '2026-01-05' },
		'2026-01-05',
	],
] as const) {
	test(`streak reads bound ${frequency} history to overlapping occurrences`, async () => {
		const queries = new Map<string, ReturnType<PgDialect['sqlToQuery']>>();
		const chore: RecurrenceParams & { frequency: ChoreFrequency } = {
			frequency,
			...params,
		};
		const results: Record<string, unknown[]> = {
			households: [{ timeZone: 'UTC' }],
			chores: [
				{
					id: 'c',
					createdAt: new Date('2026-01-01Z'),
					archivedAt: null,
					assignedMemberId: null,
					...chore,
				},
			],
		};
		const tx = {
			select() {
				let table: string;
				const chain = {
					from(value: Parameters<typeof getTableName>[0]) {
						table = getTableName(value);
						return chain;
					},
					innerJoin() {
						return chain;
					},
					where(condition: SQL) {
						queries.set(table, new PgDialect().sqlToQuery(condition));
						return Promise.resolve(results[table] ?? []);
					},
				};
				return chain;
			},
		} as unknown as AuthenticatedTx;
		await householdStreaks(tx, 'h', {
			now: new Date('2026-12-03T12:00:00Z'),
			lookbackDays: 4,
		});
		for (const table of ['chore_instances', 'chore_skips']) {
			assert.ok(queries.get(table)?.params.includes(earliest));
		}
		const completionBound = queries.get('chore_completions')?.params.at(-1);
		assert.equal(completionBound, `${addDays(earliest, -1)}T00:00:00.000Z`);
	});
}
