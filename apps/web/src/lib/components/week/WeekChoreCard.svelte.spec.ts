import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	carAnyDay,
	dishwasherMia,
	dogFri,
	mockWeek,
	recyclingFri,
	roomFri,
	roomMon,
	roomSat,
	toiletFri,
	VIEWER,
} from './fixtures.ts';
import WeekChoreCard from './WeekChoreCard.svelte';

const props = {
	viewerId: VIEWER,
	today: mockWeek.today,
	names: mockWeek.names,
	href: '/chores/x',
};

describe('WeekChoreCard.svelte', () => {
	it('links to the chore and shows its type, status, points and time', async () => {
		render(WeekChoreCard, { ...props, chore: recyclingFri });
		const card = page.getByRole('link', { name: /Take Out Recycling/ });
		await expect.element(card).toHaveAttribute('href', '/chores/x');
		await expect.element(page.getByText('Personal')).toBeVisible();
		await expect
			.element(page.getByTestId('chore-status'))
			.toHaveTextContent('Todo');
		await expect
			.element(page.getByTestId('chore-details'))
			.toHaveTextContent('10 pts · 8:00 PM');
	});

	it('marks a started chore in progress and the viewer’s rotation as their turn', async () => {
		const { rerender } = render(WeekChoreCard, { ...props, chore: roomFri });
		await expect
			.element(page.getByTestId('chore-status'))
			.toHaveTextContent('In Progress');
		await rerender({ ...props, chore: toiletFri });
		await expect
			.element(page.getByTestId('chore-status'))
			.toHaveTextContent('My Turn');
		await expect.element(page.getByText('Shared')).toBeVisible();
	});

	it('shows a done chore as Completed with a check, and who did it for the viewer', async () => {
		const { rerender } = render(WeekChoreCard, { ...props, chore: dogFri });
		await expect
			.element(page.getByTestId('chore-status'))
			.toHaveTextContent('Completed');
		await expect
			.element(page.getByTestId('week-chore').getByText('By Mia'))
			.toBeVisible();
		expect(document.querySelector('[data-icon="check"]')).not.toBeNull();
		await rerender({ ...props, chore: roomMon });
		await expect
			.element(page.getByTestId('chore-details'))
			.not.toBeInTheDocument();
	});

	it('shows later chores as upcoming, and Any day chores with their dates', async () => {
		const { rerender } = render(WeekChoreCard, { ...props, chore: roomSat });
		await expect
			.element(page.getByTestId('chore-status'))
			.toHaveTextContent('Upcoming');
		await rerender({ ...props, chore: { ...carAnyDay, assigneeId: VIEWER } });
		await expect
			.element(page.getByTestId('chore-details'))
			.toHaveTextContent('25 pts · Oct 5 – 11');
	});

	it('words a forecast turn instead of relying on the dashed border', async () => {
		render(WeekChoreCard, {
			...props,
			chore: { ...roomSat, shared: true, forecast: true },
		});
		await expect
			.element(page.getByTestId('chore-status'))
			.toHaveTextContent('Likely your turn');
	});

	it('says whose turn it is on a rotation that is someone else’s', async () => {
		const { rerender } = render(WeekChoreCard, {
			...props,
			chore: dishwasherMia,
		});
		await expect
			.element(page.getByTestId('chore-status'))
			.toHaveTextContent('Todo');
		await expect
			.element(page.getByTestId('chore-details'))
			.toHaveTextContent('Mia’s turn · 10 pts');
		await rerender({
			...props,
			chore: {
				...dishwasherMia,
				date: '2026-10-10',
				endDate: '2026-10-10',
				forecast: true,
			},
		});
		await expect
			.element(page.getByTestId('chore-status'))
			.toHaveTextContent('Upcoming');
		await expect
			.element(page.getByTestId('chore-details'))
			.toHaveTextContent('Likely Mia’s turn · 10 pts');
	});
});
