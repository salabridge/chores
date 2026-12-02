import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import MonthDayPicker from './MonthDayPicker.svelte';

describe('MonthDayPicker.svelte', () => {
	it('offers each day and returns to Any day', async () => {
		render(MonthDayPicker, { value: 31 });
		const input = page.getByRole('combobox', { name: 'Due on' });
		expect(page.getByRole('option').elements()).toHaveLength(32);
		await expect.element(input).toHaveValue('31');
		await input.selectOptions('');
		await expect.element(input).toHaveValue('');
		await input.selectOptions('1');
		await expect.element(input).toHaveValue('1');
	});

	it('disables the picker', async () => {
		render(MonthDayPicker, { value: null, disabled: true });
		await expect.element(page.getByRole('combobox')).toBeDisabled();
		await expect.element(page.getByRole('combobox')).toHaveValue('');
	});
});
