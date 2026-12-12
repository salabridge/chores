import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import WeekFamily from './WeekFamily.svelte';
import { assignedWeek, fullWeek } from './weekFixtures.ts';

const rowNames = () =>
	page
		.getByTestId('family-row')
		.elements()
		.map((r) =>
			r.querySelector('[data-testid="member-name"]')?.textContent?.trim(),
		);

describe('WeekFamily.svelte', () => {
	it('is a table with a row per member, kids first, then Unassigned', async () => {
		render(WeekFamily, { week: fullWeek });
		await expect.element(page.getByRole('table')).toBeVisible();
		expect(rowNames()).toEqual(['Leo', 'Mia', 'Dad', 'Mom', 'Unassigned']);
	});

	it('gives a member with no chores that week a row with empty cells', async () => {
		render(WeekFamily, { week: fullWeek });
		const dad = page.getByTestId('family-row').elements()[2];
		expect(dad.querySelectorAll('[data-testid="week-chore"]')).toHaveLength(0);
		expect(dad.querySelectorAll('td')).toHaveLength(8);
	});

	it('has column headers for Any day and each day, and row headers for members', async () => {
		render(WeekFamily, { week: fullWeek });
		await expect
			.element(page.getByRole('columnheader', { name: 'Any day' }))
			.toBeVisible();
		await expect
			.element(
				page.getByRole('columnheader', { name: /Wednesday, December 16/ }),
			)
			.toHaveAttribute('data-today', 'true');
		await expect
			.element(page.getByRole('rowheader', { name: 'Mia' }))
			.toBeVisible();
	});

	it('puts each chore in its member’s row and day', async () => {
		render(WeekFamily, { week: fullWeek });
		const leo = page.getByTestId('family-row').elements()[0];
		const cells = [...leo.querySelectorAll('td')];
		// Any day, Mon, Tue, Wed: Leo walks the dog on Wednesday.
		expect(cells[3].textContent).toContain('Walk the dog');
		const unassigned = page.getByTestId('family-row').elements()[4];
		expect(unassigned.querySelectorAll('td')[0].textContent).toContain(
			'Water plants',
		);
	});

	it('leaves out Unassigned and Any day when nothing needs them', async () => {
		render(WeekFamily, { week: assignedWeek });
		expect(rowNames()).toEqual(['Leo', 'Mia', 'Dad', 'Mom']);
		expect(
			page.getByRole('columnheader', { name: 'Any day' }).elements(),
		).toHaveLength(0);
	});
});
