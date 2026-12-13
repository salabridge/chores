import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { leoFavours, miaFavours } from '../favours/fixtures.ts';
import {
	emptyToday,
	helpOutToday,
	todayData,
	weeklyDueToday,
} from './fixtures.ts';
import TodayScreen from './TodayScreen.svelte';

describe('TodayScreen.svelte', () => {
	it('shows the greeting, points and streak', async () => {
		render(TodayScreen, { data: todayData });
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Today' }))
			.toBeVisible();
		await expect.element(page.getByText('Hey Leo!')).toBeVisible();
		await expect
			.element(page.getByRole('heading', { name: 'Hey Leo!' }))
			.not.toBeInTheDocument();
		await expect
			.element(page.getByText('Ready to spin the loop?'))
			.toBeVisible();
		await expect.element(page.getByText('140 pts')).toBeVisible();
		await expect.element(page.getByText('5-Day Active Streak!')).toBeVisible();
	});

	it('links to the Chore week from the Today / Week switch', async () => {
		render(TodayScreen, { data: todayData });
		const view = page.getByRole('navigation', { name: 'View' }).first();
		await expect
			.element(view.getByRole('link', { name: 'Today' }))
			.toHaveAttribute('aria-current', 'page');
		await expect
			.element(view.getByRole('link', { name: 'Week' }))
			.toHaveAttribute('href', '/today?view=week');
	});

	it('shows the summary tiles', async () => {
		render(TodayScreen, { data: todayData });
		await expect.element(page.getByText('2 chores')).toBeVisible();
		await expect.element(page.getByText('25 pts total')).toBeVisible();
		await expect.element(page.getByText('3 loops')).toBeVisible();
		await expect.element(page.getByText('20 pts available')).toBeVisible();
	});

	it("shows the week's progress", async () => {
		render(TodayScreen, { data: todayData });
		await expect
			.element(page.getByRole('region', { name: 'Weekly Progress' }))
			.toBeVisible();
		await expect.element(page.getByText('6 of 10 completed')).toBeVisible();
		await expect.element(page.getByText('Week 41')).toBeVisible();
		await expect.element(page.getByText('85 pts')).toBeVisible();
	});

	it('links the priority callout to the loop', async () => {
		render(TodayScreen, { data: todayData });
		const callout = page.getByRole('link', { name: /Priority loop first/ });
		await expect.element(callout).toHaveAttribute('href', '/chores/toilet');
		await expect
			.element(callout)
			.toHaveTextContent('Clean Bathroom Toilet is active now');
	});

	it('lists chores in sort order, linking to their detail page', async () => {
		render(TodayScreen, { data: todayData });
		const hrefs = page
			.getByRole('link')
			.elements()
			.map((l) => l.getAttribute('href'))
			// Leave out the Today / Week switch.
			.filter((href) => href?.startsWith('/chores/'));
		expect(hrefs).toEqual([
			// The priority callout, then the cards.
			'/chores/toilet',
			'/chores/room',
			'/chores/recycling',
			'/chores/toilet',
			'/chores/dishes',
			'/chores/dog',
		]);
	});

	it('says who has the turn and who completed a rotation', async () => {
		render(TodayScreen, { data: todayData });
		await expect
			.element(page.getByText('Shared rotation • Mia has the turn'))
			.toBeVisible();
		await expect
			.element(page.getByText('Shared rotation • Completed by Mia'))
			.toBeVisible();
	});

	it('shows simple empty states', async () => {
		render(TodayScreen, { data: emptyToday });
		await expect
			.element(page.getByText('Nothing personal on your list today.'))
			.toBeVisible();
		await expect
			.element(
				page.getByText("You aren't part of any household rotations today."),
			)
			.toBeVisible();
		await expect.element(page.getByText('Start a streak today!')).toBeVisible();
		await expect
			.element(page.getByText('Priority loop first'))
			.not.toBeInTheDocument();
	});
	it('shows weekly chores due today and overdue, and folds the rest away (SB-71)', async () => {
		render(TodayScreen, { data: weeklyDueToday });
		await expect.element(page.getByText('Due today by 7:00 PM')).toBeVisible();
		await expect.element(page.getByText('Was due Mon')).toBeVisible();
		await expect.element(page.getByText('Overdue')).toBeVisible();
		// Later this week starts collapsed and isn't counted as due today.
		const later = page.getByTestId('later-this-week');
		await expect.element(later).not.toHaveAttribute('open');
		await expect
			.element(page.getByText('2 weekly chores due on a later day'))
			.toBeVisible();
		await expect
			.element(page.getByText('2 chores', { exact: true }))
			.toBeVisible();
		await expect.element(page.getByText('15 pts total')).toBeVisible();
		await page.getByText('Later this week').click();
		await expect
			.element(page.getByText('Due Sat · before lunch'))
			.toBeVisible();
		await expect
			.element(page.getByText('Household rotation • Due Sun'))
			.toBeVisible();
	});

	it("collapses other members' chores under Help out", async () => {
		render(TodayScreen, { data: helpOutToday });
		const help = page.getByTestId('help-out');
		await expect.element(help).not.toHaveAttribute('open');
		await page.getByText('Help out').click();
		await expect
			.element(page.getByRole('link', { name: /Take Out the Trash/ }))
			.toHaveAttribute('href', '/chores/mia-trash');
	});

	it('has no Help out group when nobody else has an open chore', async () => {
		render(TodayScreen, { data: todayData });
		expect(page.getByTestId('help-out').elements()).toHaveLength(0);
	});

	it('has no Later this week group without upcoming chores', async () => {
		render(TodayScreen, { data: todayData });
		expect(page.getByTestId('later-this-week').elements()).toHaveLength(0);
	});

	it('puts the "Needs your OK" card on Today', async () => {
		const approve = vi.fn(async (_id: string) => {});
		render(TodayScreen, {
			data: todayData,
			favours: leoFavours,
			favourActions: { approve, decline: vi.fn(), askParent: vi.fn() },
		});
		await expect
			.element(page.getByTestId('favour-approval'))
			.toHaveTextContent('Mia says they did Take Out Trash');
		await page.getByRole('button', { name: "Yes, it's done" }).click();
		expect(approve).toHaveBeenCalledWith('c1');
	});

	it("shows the member's pending favours and their outcomes", async () => {
		render(TodayScreen, {
			data: todayData,
			favours: miaFavours,
			favourActions: { approve: vi.fn(), decline: vi.fn(), askParent: vi.fn() },
		});
		await expect.element(page.getByText('Waiting for Leo')).toBeVisible();
		await expect.element(page.getByText('+10 pts, Leo approved')).toBeVisible();
	});

	it('shows no favour cards without favours', async () => {
		render(TodayScreen, { data: todayData });
		expect(page.getByTestId('favour-approval').elements()).toHaveLength(0);
	});
});
