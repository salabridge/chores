import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ChoreWeekScreen from './ChoreWeekScreen.svelte';
import { emptyWeek, mockWeek, nextWeek, VIEWER } from './fixtures.ts';

const props = { viewerId: VIEWER, choreHref: () => '#', basePath: '/today' };

describe('ChoreWeekScreen.svelte', () => {
	it('shows the week with the view and scope switches', async () => {
		render(ChoreWeekScreen, { ...props, week: mockWeek, weekScope: 'mine' });
		await expect
			.element(page.getByRole('heading', { name: 'Chore week', level: 1 }))
			.toBeVisible();
		await expect
			.element(page.getByRole('heading', { name: 'Oct 5–11, 2026' }))
			.toBeVisible();
		await expect.element(page.getByText('Week 41')).toBeVisible();
		const scope = page.getByRole('navigation', { name: 'Whose chores' });
		await expect
			.element(scope.getByRole('link', { name: 'My chores' }))
			.toHaveAttribute('aria-current', 'page');
		await expect
			.element(scope.getByRole('link', { name: 'Whole family' }))
			.toHaveAttribute('href', '/today?view=week&scope=family');
		await expect
			.element(
				page
					.getByRole('navigation', { name: 'View' })
					.first()
					.getByRole('link', { name: 'Today' }),
			)
			.toHaveAttribute('href', '/today');
	});

	it('counts only the viewer’s chores in My chores', async () => {
		render(ChoreWeekScreen, { ...props, week: mockWeek, weekScope: 'mine' });
		await expect
			.element(page.getByText('6 of 10 chores completed'))
			.toBeVisible();
		await expect
			.element(page.getByTestId('progress-points'))
			.toHaveTextContent(/55 pts/);
	});

	it('counts the whole household in Whole family', async () => {
		render(ChoreWeekScreen, { ...props, week: mockWeek, weekScope: 'family' });
		await expect
			.element(page.getByRole('region', { name: 'Household progress' }))
			.toBeVisible();
		await expect.element(page.getByText('16 of 26 chores done')).toBeVisible();
	});

	it('moves a week at a time, keeping the scope, and offers This week away from it', async () => {
		const { rerender } = render(ChoreWeekScreen, {
			...props,
			week: mockWeek,
			weekScope: 'family',
		});
		await expect
			.element(page.getByRole('link', { name: 'Next week' }))
			.toHaveAttribute('href', '/today?view=week&week=2026-10-12&scope=family');
		await expect
			.element(page.getByRole('link', { name: 'Previous week' }))
			.toHaveAttribute('href', '/today?view=week&week=2026-09-28&scope=family');
		await expect
			.element(page.getByRole('link', { name: 'This week' }))
			.not.toBeInTheDocument();
		await rerender({ ...props, week: nextWeek, weekScope: 'family' });
		await expect
			.element(page.getByRole('link', { name: 'This week' }))
			.toHaveAttribute('href', '/today?view=week&scope=family');
	});

	it('stops offering Next week at the last week it can show', async () => {
		const { rerender } = render(ChoreWeekScreen, {
			...props,
			week: { ...emptyWeek, weekStart: '2027-09-27' },
			weekScope: 'mine',
		});
		await expect
			.element(page.getByRole('link', { name: 'Next week' }))
			.toBeVisible();
		await rerender({
			...props,
			week: { ...emptyWeek, weekStart: '2027-10-04' },
			weekScope: 'mine',
		});
		await expect
			.element(page.getByRole('link', { name: 'Previous week' }))
			.toBeVisible();
		await expect
			.element(page.getByRole('link', { name: 'Next week' }))
			.not.toBeInTheDocument();
	});

	it('says when the week is empty, offering to create a chore when allowed', async () => {
		render(ChoreWeekScreen, {
			...props,
			week: emptyWeek,
			weekScope: 'mine',
			createHref: '/chores/new',
		});
		await expect.element(page.getByTestId('week-empty')).toBeVisible();
		await expect
			.element(page.getByRole('link', { name: 'Create a chore' }))
			.toHaveAttribute('href', '/chores/new');
	});

	it('keeps the week on screen while the next one loads', async () => {
		render(ChoreWeekScreen, {
			...props,
			week: mockWeek,
			weekScope: 'mine',
			loading: true,
		});
		await expect
			.element(page.getByRole('status'))
			.toHaveTextContent('Loading…');
		await expect.element(page.getByTestId('week-calendar')).toBeVisible();
	});

	it('offers a retry when the week fails to load', async () => {
		const onretry = vi.fn();
		render(ChoreWeekScreen, {
			...props,
			week: null,
			weekScope: 'mine',
			error: true,
			onretry,
		});
		await expect.element(page.getByRole('alert')).toBeVisible();
		await page.getByRole('button', { name: 'Try again' }).click();
		expect(onretry).toHaveBeenCalledOnce();
	});
});
