import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { fullWeek, mockWeek, VIEWER } from './fixtures.ts';
import WeekFamilyGrid from './WeekFamilyGrid.svelte';

const props = { viewerId: VIEWER, choreHref: () => '#' };
const rowNames = () =>
	page
		.getByTestId('member-name')
		.elements()
		.map((el) => el.textContent?.trim());

describe('WeekFamilyGrid.svelte', () => {
	it('has a row per member, kids first, with how many they’ve done', async () => {
		render(WeekFamilyGrid, { ...props, week: mockWeek });
		expect(rowNames()).toEqual(['Leo', 'Mia', 'Dad', 'Mom']);
		const leo = page.getByTestId('family-row').elements()[0];
		expect(
			leo.querySelector('[data-testid="member-progress"]')?.textContent?.trim(),
		).toBe('6 of 10 done');
		await expect
			.element(
				page.getByRole('table', { name: /Oct 5–11, by household member/ }),
			)
			.toBeVisible();
	});

	it('names each day for screen readers and marks today', async () => {
		render(WeekFamilyGrid, { ...props, week: mockWeek });
		await expect
			.element(
				page.getByRole('columnheader', { name: 'Friday, October 9, today' }),
			)
			.toHaveAttribute('data-today');
		await expect
			.element(page.getByRole('rowheader', { name: /Mia/ }))
			.toBeVisible();
	});

	it('words each chore’s status from the viewer’s side', async () => {
		render(WeekFamilyGrid, { ...props, week: mockWeek });
		const statuses = page
			.getByTestId('family-status')
			.elements()
			.map((el) => el.textContent);
		expect(statuses).toContain('My Turn · Shared');
		expect(statuses).toContain('Due 8:00 PM');
		expect(statuses).toContain('Stage 2 of 3');
		expect(statuses).toContain('After dinner · Shared');
		expect(statuses).toContain('Likely · Shared');
		expect(statuses).toContain('Scheduled');
	});

	it('adds an Any day column and an Unassigned row only when needed', async () => {
		const { rerender } = render(WeekFamilyGrid, { ...props, week: mockWeek });
		await expect
			.element(page.getByRole('columnheader', { name: 'Any day' }))
			.not.toBeInTheDocument();
		expect(rowNames()).not.toContain('Unassigned');
		await rerender({ ...props, week: fullWeek });
		await expect
			.element(page.getByRole('columnheader', { name: 'Any day' }))
			.toBeVisible();
		expect(rowNames().at(-1)).toBe('Unassigned');
	});
});
