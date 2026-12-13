import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import WeekProgressCard from './WeekProgressCard.svelte';

describe('WeekProgressCard.svelte', () => {
	it('shows the viewer’s progress and points earned', async () => {
		render(WeekProgressCard, {
			weekScope: 'mine',
			done: 6,
			total: 10,
			points: 85,
		});
		await expect
			.element(page.getByRole('region', { name: 'Weekly progress' }))
			.toBeVisible();
		await expect
			.element(page.getByText('6 of 10 chores completed'))
			.toBeVisible();
		await expect
			.element(page.getByTestId('progress-points'))
			.toHaveTextContent(/85 pts/);
		await expect
			.element(
				page.getByRole('progressbar', {
					name: 'Your chores completed this week',
				}),
			)
			.toHaveAttribute('aria-valuenow', '6');
	});

	it('shows the household’s progress and what is left', async () => {
		render(WeekProgressCard, { weekScope: 'family', done: 22, total: 32 });
		await expect
			.element(page.getByRole('region', { name: 'Household progress' }))
			.toBeVisible();
		await expect.element(page.getByText('22 of 32 chores done')).toBeVisible();
		await expect
			.element(page.getByTestId('progress-remaining'))
			.toHaveTextContent('10 remaining');
		await expect
			.element(page.getByTestId('progress-points'))
			.not.toBeInTheDocument();
	});

	it('says when nothing is scheduled', async () => {
		render(WeekProgressCard, { weekScope: 'mine', done: 0, total: 0 });
		await expect
			.element(page.getByText('Nothing scheduled this week'))
			.toBeVisible();
	});
});
