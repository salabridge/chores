import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import WeekByDay from './WeekByDay.svelte';
import { assignedWeek, fullWeek } from './weekFixtures.ts';

const cardTitles = (section: Element) =>
	[...section.querySelectorAll('[data-testid="week-chore-title"]')].map((el) =>
		el.textContent?.trim(),
	);

describe('WeekByDay.svelte', () => {
	it('shows seven day sections, Monday first, named for screen readers', async () => {
		render(WeekByDay, { week: fullWeek });
		const days = page.getByTestId('week-day').elements();
		expect(days).toHaveLength(7);
		await expect
			.element(page.getByRole('heading', { name: 'Monday, December 14' }))
			.toBeVisible();
		await expect
			.element(page.getByRole('region', { name: /Sunday, December 20/ }))
			.toBeInTheDocument();
	});

	it('shows Any day chores once, above the days', async () => {
		render(WeekByDay, { week: fullWeek });
		const anyDay = page.getByTestId('any-day');
		await expect.element(anyDay).toBeVisible();
		expect(cardTitles(anyDay.element())).toEqual([
			'Mow the lawn',
			'Water plants',
		]);
		const days = page.getByTestId('week-day').elements();
		expect(days.flatMap(cardTitles)).not.toContain('Water plants');
	});

	it('leaves out the Any day row when there are none', async () => {
		render(WeekByDay, { week: assignedWeek });
		expect(page.getByTestId('any-day').elements()).toHaveLength(0);
	});

	it('highlights today, in words as well as colour', async () => {
		render(WeekByDay, { week: fullWeek });
		const today = page.getByTestId('week-day').elements()[2];
		expect(today.getAttribute('data-today')).toBe('true');
		expect(today.textContent).toContain('Today');
		expect(
			page
				.getByTestId('week-day')
				.elements()
				.filter((d) => d.hasAttribute('data-today')),
		).toHaveLength(1);
	});

	it('lists a day’s chores timed first, and says when nothing is due', async () => {
		render(WeekByDay, { week: fullWeek });
		const days = page.getByTestId('week-day').elements();
		expect(cardTitles(days[2])).toEqual(['Walk the dog', 'Make bed']);
		expect(days[6].textContent).toContain('Nothing due');
	});
});
