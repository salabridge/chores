import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, expect, it, vi } from 'vitest';
import {
	activityFixture,
	totalsFixture,
} from '../components/points/fixtures.ts';
import { loadPointsActivity, loadPointsTotals } from './household-points.ts';

const execute = vi.hoisted(() =>
	vi.fn<(query: SQL) => Promise<{ rows: unknown[] }>>(),
);
vi.mock('./drizzle.ts', () => ({ db: { execute } }));

const dialect = new PgDialect();
const since = new Date('2026-11-15T00:00:00Z');

beforeEach(() => execute.mockReset());

function executedQuery() {
	const query = execute.mock.lastCall?.[0];
	if (!query) throw new Error('Expected a points query');
	return dialect.sqlToQuery(query);
}

it('queries all active members at once, retaining zero balances and sorting by balance', async () => {
	execute.mockResolvedValue({ rows: totalsFixture });
	expect(await loadPointsTotals('household', since)).toEqual(totalsFixture);
	expect(execute).toHaveBeenCalledOnce();
	const { sql, params } = executedQuery();
	expect(params).toEqual([since.toISOString(), 'household']);
	expect(sql).toContain('coalesce(sum(l.delta), 0)::int as balance');
	expect(sql).toContain("where l.reason in ('completion', 'reversal')");
	expect(sql).toContain('and l.created_at >= $1::timestamptz');
	expect(sql).toContain('greatest(0,');
	expect(sql).toContain('left join points_ledger');
	expect(sql).toContain('m.household_id = $2 and m.removed_at is null');
	expect(sql).toContain('group by m.id');
	expect(sql).toContain('order by balance desc');
});

it('drops the earned cutoff when the entire history is selected', async () => {
	execute.mockResolvedValue({ rows: [] });
	expect(await loadPointsTotals('household', null)).toEqual([]);
	expect(executedQuery().params).toEqual(['household']);
	expect(executedQuery().sql).not.toContain('created_at');
});

it('scopes the feed to the household, window and member and keeps historical members', async () => {
	execute.mockResolvedValue({ rows: activityFixture });
	const result = await loadPointsActivity({
		householdId: 'household',
		since,
		memberId: 'mia',
		before: null,
	});
	expect(result.entries.map(({ id }) => id)).toEqual([
		'gift',
		'completion',
		'claim',
		'reversal',
	]);
	expect(result.next).toBeUndefined();
	const { sql, params } = executedQuery();
	expect(params).toEqual(['household', since.toISOString(), 'mia', 26]);
	expect(sql).toContain('l.household_id = $1');
	expect(sql).toContain('l.created_at >= $2::timestamptz');
	expect(sql).toContain('l.member_id = $3');
	expect(sql).not.toContain('removed_at');
	expect(sql).toContain('left join chore_completions');
	expect(sql).toContain('left join chore_stages');
	expect(sql).toContain('left join reward_claims');
	expect(sql).toContain(
		'actor.user_id = l.created_by and actor.household_id = l.household_id',
	);
});

it('bounds the all-time query and resumes after the last returned entry', async () => {
	const rows = Array.from({ length: 26 }, (_, i) => ({
		...activityFixture[0],
		id: String(i),
	}));
	execute.mockResolvedValue({ rows });
	const options = { householdId: 'household', since: null, memberId: null };
	const first = await loadPointsActivity({ ...options, before: null });
	expect(first.entries).toHaveLength(25);
	expect(first.next).toBe('24');
	expect(executedQuery().params).toEqual(['household', 26]);

	execute.mockResolvedValue({ rows: rows.slice(25) });
	const second = await loadPointsActivity({
		...options,
		before: first.next ?? null,
	});
	expect(second.entries.map(({ id }) => id)).toEqual(['25']);
	expect(second.next).toBeUndefined();
	const { sql, params } = executedQuery();
	expect(params).toEqual(['household', '24', 'household', 26]);
	expect(sql).toContain('(l.created_at, l.id) <');
	expect(sql).toContain('cursor_row.id = $2 and cursor_row.household_id = $3');
	expect(sql).toContain('order by l.created_at desc, l.id desc');
});
