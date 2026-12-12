import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import WeekDayPicker from './WeekDayPicker.svelte';

const props = {
	weekStart: '2026-10-05',
	today: '2026-10-09',
	selected: '2026-10-09',
	counts: { '2026-10-05': 1, '2026-10-09': 4 },
};

describe('WeekDayPicker.svelte', () => {
	it('lists the seven days, Monday first, with today and chore counts for screen readers', async () => {
		render(WeekDayPicker, props);
		expect(page.getByTestId('day-option').elements()).toHaveLength(7);
		await expect
			.element(
				page.getByRole('button', {
					name: 'Friday, October 9, today: 4 chores',
				}),
			)
			.toHaveAttribute('aria-pressed', 'true');
		await expect
			.element(
				page.getByRole('button', { name: 'Sunday, October 11: no chores' }),
			)
			.toHaveAttribute('aria-pressed', 'false');
	});

	it('selects the day you pick', async () => {
		render(WeekDayPicker, props);
		const monday = page.getByRole('button', { name: /Monday, October 5/ });
		await monday.click();
		await expect.element(monday).toHaveAttribute('aria-pressed', 'true');
		await expect
			.element(page.getByRole('button', { name: /Friday, October 9/ }))
			.toHaveAttribute('aria-pressed', 'false');
	});
});
