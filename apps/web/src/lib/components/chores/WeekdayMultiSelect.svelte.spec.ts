import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import WeekdayMultiSelect from './WeekdayMultiSelect.svelte';

describe('WeekdayMultiSelect.svelte', () => {
	it('toggles individual weekdays while preserving other selections', async () => {
		render(WeekdayMultiSelect, { value: 21 });
		for (const name of ['Mon', 'Wed', 'Fri'])
			await expect.element(page.getByRole('checkbox', { name })).toBeChecked();
		await page.getByRole('checkbox', { name: 'Wed' }).click();
		await expect
			.element(page.getByRole('checkbox', { name: 'Wed' }))
			.not.toBeChecked();
		await expect
			.element(page.getByRole('checkbox', { name: 'Mon' }))
			.toBeChecked();
		await page.getByRole('checkbox', { name: 'Sun' }).click();
		await expect
			.element(page.getByRole('checkbox', { name: 'Sun' }))
			.toBeChecked();
	});

	it('disables all seven days', async () => {
		render(WeekdayMultiSelect, { value: 21, disabled: true });
		expect(page.getByRole('checkbox').elements()).toHaveLength(7);
		for (const input of page.getByRole('checkbox').all())
			await expect.element(input).toBeDisabled();
	});
});
