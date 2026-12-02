import assert from 'node:assert/strict';
import { neon } from '@neondatabase/serverless';
import { type FrequencyEra, periodEnd } from '../src/recurrence.ts';

// Run after migrations on the PR's Neon branch. No household data is written.
const sql = neon(process.env.DATABASE_URL as string);
const history: FrequencyEra[] = [
	{ frequency: 'daily', until: '2026-12-03' },
	{ frequency: 'weekly', until: '2026-12-07' },
	{
		frequency: 'every_n_weeks',
		intervalWeeks: 2,
		anchorDate: '2026-12-07',
		until: '2026-12-21',
	},
];
for (const [frequency, start, expected, frequencyHistory] of [
	['monthly', '2026-12-02', '2026-12-02', history],
	['monthly', '2026-12-03', '2026-12-06', history],
	['monthly', '2026-12-07', '2026-12-20', history],
	['monthly', '2026-12-21', '2026-12-31', history],
	['weekly', '2026-11-30', '2026-12-06', []],
] as const) {
	const row = JSON.stringify({
		frequency,
		frequency_history: frequencyHistory,
	});
	const [result] = await sql`
		SELECT app.chore_period_end(jsonb_populate_record(NULL::public.chores, ${row}::jsonb), ${start}::date)::text AS last_date
	`;
	assert.equal(result.last_date, expected);
	assert.equal(
		periodEnd(frequency, start, { frequencyHistory: [...frequencyHistory] }),
		expected,
	);
}
console.log(
	'Frequency history migration and SQL/TypeScript period ends agree.',
);
