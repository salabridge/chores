import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SegmentedLinks from './SegmentedLinks.svelte';

const options = [
	{ href: '/today', label: 'Today' },
	{ href: '/today?view=week', label: 'Week', current: true },
];

describe('SegmentedLinks.svelte', () => {
	it('renders a named group of links with the current one marked', async () => {
		render(SegmentedLinks, { label: 'View', options });
		const nav = page.getByRole('navigation', { name: 'View' });
		await expect.element(nav).toBeVisible();
		await expect
			.element(page.getByRole('link', { name: 'Week' }))
			.toHaveAttribute('aria-current', 'page');
		await expect
			.element(page.getByRole('link', { name: 'Today' }))
			.not.toHaveAttribute('aria-current');
		await expect
			.element(page.getByRole('link', { name: 'Today' }))
			.toHaveAttribute('href', '/today');
	});

	it('can keep the scroll position', async () => {
		render(SegmentedLinks, { label: 'Scope', options, noscroll: true });
		await expect
			.element(page.getByRole('link', { name: 'Today' }))
			.toHaveAttribute('data-sveltekit-noscroll');
	});
});
