import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import WeekChoreCard from './WeekChoreCard.svelte';
import {
	bedFavour,
	bins,
	dishesForecast,
	dishesNobody,
	plants,
	walkDog,
	weekMembers,
} from './weekFixtures.ts';

const names = { leo: 'Leo', mia: 'Mia', dad: 'Dad', mom: 'Mom' };
const props = { members: weekMembers, names };

describe('WeekChoreCard.svelte', () => {
	it('shows the title, due time, points and assignee, and links to the edit page', async () => {
		render(WeekChoreCard, { ...props, chore: walkDog });
		const link = page.getByRole('link');
		await expect.element(link).toHaveAttribute('href', '/chores/walk/edit');
		await expect.element(link).toHaveTextContent('Walk the dog');
		await expect.element(page.getByTestId('due')).toHaveTextContent('7:30 AM');
		await expect.element(page.getByText('15 pts')).toBeVisible();
		await expect.element(page.getByTestId('assignee')).toHaveTextContent('Leo');
	});

	it('shows the due label when there is no due time', async () => {
		render(WeekChoreCard, { ...props, chore: bins });
		await expect
			.element(page.getByTestId('due'))
			.toHaveTextContent('after dinner');
	});

	it('words a forecast turn, not only styling it', async () => {
		render(WeekChoreCard, { ...props, chore: dishesForecast });
		await expect
			.element(page.getByTestId('assignee'))
			.toHaveTextContent('Likely: Mia');
		await expect
			.element(page.getByRole('link'))
			.toHaveAttribute('data-forecast', 'true');
	});

	it('says when no one is assigned', async () => {
		render(WeekChoreCard, { ...props, chore: dishesNobody });
		await expect
			.element(page.getByTestId('assignee'))
			.toHaveTextContent('No one assigned');
	});

	it('marks a completed occurrence done and says who did it', async () => {
		render(WeekChoreCard, { ...props, chore: bedFavour });
		await expect
			.element(page.getByTestId('done-by'))
			.toHaveTextContent('Done by Leo');
		await expect
			.element(page.getByRole('link'))
			.toHaveAttribute('data-done', 'true');
	});

	it('shows an Any day chore’s date range', async () => {
		render(WeekChoreCard, { ...props, chore: plants });
		await expect
			.element(page.getByTestId('date-range'))
			.toHaveTextContent('Dec 14 – 20');
	});

	it('links under a custom base path', async () => {
		render(WeekChoreCard, { ...props, chore: walkDog, basePath: '#chores' });
		await expect
			.element(page.getByRole('link'))
			.toHaveAttribute('href', '#chores/walk/edit');
	});
});
