import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import WeekIntervalPicker from './WeekIntervalPicker.svelte';

describe('WeekIntervalPicker.svelte', () => {
	it('stops at one week and 52 weeks', async () => {
		render(WeekIntervalPicker, { value: 2, today: '2026-12-02' });
		const input = page.getByRole('spinbutton', { name: 'Number of weeks' });
		await page.getByRole('button', { name: 'Fewer weeks' }).click();
		await expect.element(input).toHaveValue(1);
		await expect
			.element(page.getByRole('button', { name: 'Fewer weeks' }))
			.toBeDisabled();
		await input.fill('51');
		await page.getByRole('button', { name: 'More weeks' }).click();
		await expect.element(input).toHaveValue(52);
		await expect
			.element(page.getByRole('button', { name: 'More weeks' }))
			.toBeDisabled();
	});

	it('recovers from a cleared number input using the stepper', async () => {
		render(WeekIntervalPicker, { value: 2, today: '2026-12-02' });
		const input = page.getByRole('spinbutton', { name: 'Number of weeks' });
		await input.fill('');
		expect((input.element() as HTMLInputElement).value).toBe('');
		await page.getByRole('button', { name: 'More weeks' }).click();
		await expect.element(input).toHaveValue(3);
	});

	it('bounds the anchor date and disables every input', async () => {
		render(WeekIntervalPicker, {
			value: 2,
			disabled: true,
			today: '2026-12-02',
		});
		await expect.element(page.getByRole('spinbutton')).toBeDisabled();
		for (const name of ['Fewer weeks', 'More weeks'])
			await expect.element(page.getByRole('button', { name })).toBeDisabled();
		const anchor = page.getByLabelText('Starting the week of');
		await expect.element(anchor).toBeDisabled();
		await expect.element(anchor).toHaveAttribute('min', '2000-01-01');
		await expect.element(anchor).toHaveAttribute('max', '2027-12-01');
	});
});
