import { expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { groupPointsActivity } from '#lib/household-points.js';
import { activityFixture } from './fixtures.ts';
import PointsActivityFeed from './PointsActivityFeed.svelte';

it('shows day groups, points spent, favour credit and the gift note', async () => {
	render(PointsActivityFeed, {
		days: groupPointsActivity(activityFixture, 'America/Los_Angeles'),
		olderHref: '/points?days=all&before=claim',
	});
	await expect
		.element(page.getByRole('heading', { name: 'Thursday, November 19, 2026' }))
		.toBeVisible();
	await expect.element(page.getByText('Done by Mia for Leo')).toBeVisible();
	await expect.element(page.getByText('-50 pts')).toBeVisible();
	await expect
		.element(page.getByText('Helped bring in the groceries'))
		.toBeVisible();
	await expect
		.element(page.getByRole('link', { name: 'Older activity' }))
		.toHaveAttribute('href', '/points?days=all&before=claim');
});

it('shows the empty state and lets a reader return to the newest activity', async () => {
	render(PointsActivityFeed, { days: [], newestHref: '/points?days=all' });
	await expect
		.element(page.getByText('No points activity for these filters.'))
		.toBeVisible();
	await expect
		.element(page.getByRole('link', { name: 'Back to newest' }))
		.toHaveAttribute('href', '/points?days=all');
});
