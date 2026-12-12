import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { myWeekChores } from '#lib/chores-week.js';
import { fullWeek, mockWeek, VIEWER } from './fixtures.ts';
import WeekDayGrid from './WeekDayGrid.svelte';

const mine = (week: typeof mockWeek) => ({
	...week,
	chores: myWeekChores(week, VIEWER),
});

const titles = (el: Element) =>
	[...el.querySelectorAll('[data-testid="week-chore-title"]')].map((t) =>
		t.textContent?.trim(),
	);

describe('WeekDayGrid.svelte', () => {
	it('shows seven day columns, Monday first, named for screen readers', async () => {
		render(WeekDayGrid, {
			week: mine(mockWeek),
			viewerId: VIEWER,
			choreHref: () => '#',
		});
		const days = page.getByTestId('week-day').elements();
		expect(days).toHaveLength(7);
		await expect
			.element(page.getByRole('heading', { name: 'Monday, October 5' }))
			.toBeVisible();
		await expect
			.element(page.getByRole('region', { name: 'Friday, October 9, today' }))
			.toHaveAttribute('data-today');
	});

	it('orders a day’s chores timed first, then by title', async () => {
		render(WeekDayGrid, {
			week: mine(mockWeek),
			viewerId: VIEWER,
			choreHref: () => '#',
		});
		const friday = page.getByTestId('week-day').elements()[4];
		expect(titles(friday)).toEqual([
			'Take Out Recycling',
			'Clean Bathroom Toilet',
			'Clean Your Room',
			'Feed the Dog',
		]);
	});

	it('says when a day has nothing', async () => {
		render(WeekDayGrid, {
			week: mine(mockWeek),
			viewerId: VIEWER,
			choreHref: () => '#',
		});
		const sunday = page.getByTestId('week-day').elements()[6];
		expect(sunday.textContent).toContain('No chores scheduled');
	});

	it('shows Any day chores once, above the days', async () => {
		const week = {
			...fullWeek,
			chores: fullWeek.chores.filter((c) => c.anyDay),
		};
		render(WeekDayGrid, { week, viewerId: 'dad', choreHref: () => '#' });
		await expect.element(page.getByTestId('any-day')).toBeVisible();
		expect(titles(page.getByTestId('any-day').element())).toEqual([
			'Wash the Car',
		]);
		expect(page.getByTestId('week-day').elements().flatMap(titles)).toEqual([]);
	});

	it('links each card to its chore', async () => {
		render(WeekDayGrid, {
			week: mine(mockWeek),
			viewerId: VIEWER,
			choreHref: (id: string) => `/chores/${id}`,
		});
		await expect
			.element(page.getByRole('link', { name: /Clean Bathroom Toilet/ }))
			.toHaveAttribute('href', '/chores/toilet');
	});
});
