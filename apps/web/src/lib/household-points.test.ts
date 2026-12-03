import { describe, expect, it } from 'vitest';
import {
	activityFixture,
	completionFixture,
} from './components/points/fixtures.ts';
import {
	groupPointsActivity,
	parsePointsWindow,
	pointsHref,
	pointsWindowStart,
} from './household-points.ts';

describe('points history windows', () => {
	it('defaults absent and unsupported values to seven days', () => {
		expect(parsePointsWindow(null)).toBe('7');
		expect(parsePointsWindow('90')).toBe('7');
		expect(parsePointsWindow('30')).toBe('30');
		expect(parsePointsWindow('all')).toBe('all');
	});

	it('subtracts elapsed days, including across a daylight saving change', () => {
		const now = new Date('2026-11-04T02:30:00Z');
		expect(pointsWindowStart('7', now)?.toISOString()).toBe(
			'2026-10-28T02:30:00.000Z',
		);
		expect(pointsWindowStart('30', now)?.toISOString()).toBe(
			'2026-10-05T02:30:00.000Z',
		);
		expect(pointsWindowStart('all', now)).toBeNull();
	});

	it('only carries a cursor when building the next page link', () => {
		expect(pointsHref('all', 'mia', 'entry')).toBe(
			'/points?days=all&member=mia&before=entry',
		);
		expect(pointsHref('30', 'mia')).toBe('/points?days=30&member=mia');
		expect(pointsHref('7')).toBe('/points?days=7');
	});
});

describe('groupPointsActivity', () => {
	it('groups in the household timezone and preserves newest first within each day', () => {
		const days = groupPointsActivity(activityFixture, 'America/Los_Angeles');
		expect(days.map((day) => day.date)).toEqual(['2026-11-19', '2026-11-18']);
		expect(days[0]?.entries.map(({ activity }) => activity.id)).toEqual([
			'gift',
			'completion',
		]);
		expect(days[1]?.entries.map(({ activity }) => activity.id)).toEqual([
			'claim',
			'reversal',
		]);
		expect(days[0]?.entries[0]?.time).toBe('6:42 PM');
		expect(days[0]?.entries[1]?.detail).toBe('Done by Mia for Leo');
		expect(days[1]?.entries[0]?.title).toBe('Pick movie night');
		expect(days[1]?.entries[1]?.detail).toBe(
			'Points taken back from Leo by Mom',
		);
	});

	it('shows a stage title and handles entries with missing source records', () => {
		const [day] = groupPointsActivity(
			[
				{
					...completionFixture,
					stageTitle: 'Roll to the curb',
					doneByName: null,
				},
				{
					...completionFixture,
					id: 'deleted',
					reason: 'reward_claim',
					rewardTitle: null,
				},
				{
					...completionFixture,
					id: 'correction',
					reason: 'adjustment',
					actorName: 'Mom',
				},
			],
			'UTC',
		);
		expect(day?.entries.map(({ title, detail }) => [title, detail])).toEqual([
			['Take out the trash · Roll to the curb', 'Completed by Mia'],
			['Reward', 'Claimed by Mia'],
			['Points adjustment', 'Mom adjusted points for Mia'],
		]);
	});
});
