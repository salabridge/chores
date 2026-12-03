import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { totalsFixture } from './fixtures.ts';
import MemberPointsList from './MemberPointsList.svelte';

it('renders balances and earnings, including zero, and links to member filters', async () => {
	render(MemberPointsList, {
		members: totalsFixture,
		selected: 'mia',
		memberHref: (id) => `/points?days=30&member=${id}`,
	});
	const mia = page.getByRole('link', { name: /Mia/ });
	await expect.element(mia).toHaveAttribute('aria-current', 'true');
	await expect
		.element(mia)
		.toHaveAttribute('href', '/points?days=30&member=mia');
	await expect.element(mia.getByText('65 pts earned')).toBeVisible();
	await expect.element(mia.getByText('185 pts', { exact: true })).toBeVisible();
	await expect
		.element(
			page
				.getByRole('link', { name: /Mom/ })
				.getByText('0 pts', { exact: true }),
		)
		.toBeVisible();
});

it('shows an empty state when there are no members', async () => {
	render(MemberPointsList, { members: [], memberHref: () => '#' });
	await expect
		.element(page.getByText('No household members to show.'))
		.toBeVisible();
});
