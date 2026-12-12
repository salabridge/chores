import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ChoresWeek from './ChoresWeek.svelte';
import { emptyWeek, fullWeek } from './weekFixtures.ts';

describe('ChoresWeek.svelte', () => {
	it('shows the date range and links to the previous, current and next weeks', async () => {
		render(ChoresWeek, { week: { ...fullWeek, weekStart: '2026-12-21' } });
		await expect
			.element(page.getByTestId('week-range'))
			.toHaveTextContent('Dec 21 – 27, 2026');
		await expect
			.element(page.getByRole('link', { name: 'Previous week' }))
			.toHaveAttribute('href', '/chores?view=week&week=2026-12-14');
		await expect
			.element(page.getByRole('link', { name: 'Next week' }))
			.toHaveAttribute('href', '/chores?view=week&week=2026-12-28');
		await expect
			.element(page.getByRole('link', { name: 'This week' }))
			.toHaveAttribute('href', '/chores?view=week&week=2026-12-14');
	});

	it('marks This week as current on the current week', async () => {
		render(ChoresWeek, { week: fullWeek });
		await expect
			.element(page.getByRole('link', { name: 'This week' }))
			.toHaveAttribute('aria-current', 'date');
	});

	it('shows By day first and switches to Family from the layout control', async () => {
		render(ChoresWeek, { week: fullWeek });
		await expect.element(page.getByTestId('week-by-day')).toBeVisible();
		await page.getByRole('radio', { name: 'Family' }).click({ force: true });
		await expect.element(page.getByTestId('week-family')).toBeVisible();
		expect(page.getByTestId('week-by-day').elements()).toHaveLength(0);
	});

	it('opens on the remembered layout', async () => {
		render(ChoresWeek, { week: fullWeek, layout: 'family' });
		await expect.element(page.getByRole('table')).toBeVisible();
	});

	it('shows an empty state linking to create a chore', async () => {
		render(ChoresWeek, { week: emptyWeek });
		await expect.element(page.getByText('No chores this week')).toBeVisible();
		await expect
			.element(page.getByRole('link', { name: 'Create a chore' }))
			.toHaveAttribute('href', '/chores/new');
	});

	it('keeps the week on screen while another loads', async () => {
		render(ChoresWeek, { week: fullWeek, loading: true });
		await expect.element(page.getByRole('status')).toHaveTextContent('Loading');
		await expect.element(page.getByTestId('week-by-day')).toBeVisible();
	});

	it('offers a retry when the week failed to load', async () => {
		const onretry = vi.fn();
		render(ChoresWeek, { week: null, error: true, onretry });
		await expect
			.element(page.getByRole('alert'))
			.toHaveTextContent('couldn’t be loaded');
		await page.getByRole('button', { name: 'Try again' }).click();
		expect(onretry).toHaveBeenCalledOnce();
	});
});
