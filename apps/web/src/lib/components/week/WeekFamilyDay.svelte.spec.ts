import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { fullWeek, mockWeek, VIEWER } from './fixtures.ts';
import WeekFamilyDay from './WeekFamilyDay.svelte';

const props = { viewerId: VIEWER, choreHref: () => '#' };

describe('WeekFamilyDay.svelte', () => {
	it('groups the day’s chores by member, with a card for everyone', async () => {
		render(WeekFamilyDay, { ...props, week: mockWeek, day: '2026-10-09' });
		await expect
			.element(page.getByRole('heading', { name: 'Friday, Oct 9' }))
			.toBeVisible();
		await expect
			.element(page.getByTestId('day-summary'))
			.toHaveTextContent('6 chores · 1 completed');
		const groups = page.getByTestId('family-group').elements();
		expect(
			groups.map((g) => g.querySelector('h3')?.textContent?.trim()),
		).toEqual(['Leo', 'Mia', 'Dad', 'Mom']);
		expect(groups[2].textContent).toContain('No chores scheduled');
		await expect
			.element(
				page.getByRole('region', { name: 'Leo' }).getByText('My Turn · Shared'),
			)
			.toBeVisible();
		await expect
			.element(
				page
					.getByRole('region', { name: 'Mom' })
					.getByText('After dinner · Shared'),
			)
			.toBeVisible();
	});

	it('lists Any day chores under their person, and Unassigned only when it has chores', async () => {
		const { rerender } = render(WeekFamilyDay, {
			...props,
			week: fullWeek,
			day: '2026-10-09',
		});
		await expect
			.element(
				page.getByRole('region', { name: 'Dad' }).getByText(/Any day · /),
			)
			.toBeVisible();
		await expect
			.element(page.getByRole('region', { name: 'Unassigned' }))
			.not.toBeInTheDocument();
		await rerender({ ...props, week: fullWeek, day: '2026-10-06' });
		await expect
			.element(page.getByRole('region', { name: 'Unassigned' }))
			.toBeVisible();
	});
});
