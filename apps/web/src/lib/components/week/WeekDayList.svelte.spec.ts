import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { myWeekChores } from '#lib/chores-week.js';
import { carAnyDay, mockWeek, VIEWER } from './fixtures.ts';
import WeekDayList from './WeekDayList.svelte';

const mine = { ...mockWeek, chores: myWeekChores(mockWeek, VIEWER) };

describe('WeekDayList.svelte', () => {
	it('shows the picked day with its counts and Today tag', async () => {
		render(WeekDayList, {
			week: mine,
			viewerId: VIEWER,
			day: '2026-10-09',
			choreHref: () => '#',
		});
		await expect
			.element(page.getByRole('heading', { name: 'Friday, Oct 9' }))
			.toBeVisible();
		await expect
			.element(page.getByTestId('day-summary'))
			.toHaveTextContent('4 chores · 1 completed');
		await expect
			.element(page.getByText('Today', { exact: true }))
			.toBeVisible();
		expect(page.getByTestId('week-chore').elements()).toHaveLength(4);
	});

	it('says when the day has nothing', async () => {
		render(WeekDayList, {
			week: mine,
			viewerId: VIEWER,
			day: '2026-10-11',
			choreHref: () => '#',
		});
		await expect.element(page.getByText('No chores scheduled')).toBeVisible();
		await expect
			.element(page.getByText('Today', { exact: true }))
			.not.toBeInTheDocument();
	});

	it('adds the week’s Any day chores after the day', async () => {
		const week = {
			...mine,
			chores: [...mine.chores, { ...carAnyDay, assigneeId: VIEWER }],
		};
		render(WeekDayList, {
			week,
			viewerId: VIEWER,
			day: '2026-10-11',
			choreHref: () => '#',
		});
		await expect.element(page.getByTestId('any-day')).toBeVisible();
		await expect
			.element(page.getByRole('link', { name: /Wash the Car/ }))
			.toBeVisible();
	});
});
