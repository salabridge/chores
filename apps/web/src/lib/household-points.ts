import type { pointsLedger } from '@chore/db';
import { localDate } from '@chore/db/recurrence';

export const POINTS_WINDOWS = [
	{ value: '7', label: '7 days' },
	{ value: '30', label: '30 days' },
	{ value: 'all', label: 'All' },
] as const;

export type PointsWindow = (typeof POINTS_WINDOWS)[number]['value'];

type PointsMember = {
	id: string;
	displayName: string;
	avatarColor: string | null;
	avatarInitial: string | null;
};

export type MemberPointsTotal = PointsMember & {
	balance: number;
	earned: number;
};

export type PointsActivity = {
	id: string;
	member: PointsMember;
	createdAt: string;
	delta: number;
	reason: (typeof pointsLedger.$inferSelect)['reason'];
	adjustmentKind: (typeof pointsLedger.$inferSelect)['adjustmentKind'];
	choreTitle: string | null;
	stageTitle: string | null;
	rewardTitle: string | null;
	doneByName: string | null;
	assigneeName: string | null;
	actorName: string | null;
	note: string | null;
};

export interface PointsActivityDay {
	date: string;
	label: string;
	entries: {
		activity: PointsActivity;
		title: string;
		detail: string;
		time: string;
	}[];
}

export function parsePointsWindow(value: string | null): PointsWindow {
	return value === '30' || value === 'all' ? value : '7';
}

export function pointsWindowStart(
	window: PointsWindow,
	now: Date,
): Date | null {
	return window === 'all'
		? null
		: new Date(now.getTime() - Number(window) * 86_400_000);
}

export function pointsHref(
	window: PointsWindow,
	member?: string | null,
	before?: string,
) {
	const params = new URLSearchParams({ days: window });
	if (member) params.set('member', member);
	if (before) params.set('before', before);
	return `/points?${params}`;
}

function describeActivity(activity: PointsActivity) {
	const {
		member,
		choreTitle,
		stageTitle,
		doneByName,
		assigneeName,
		actorName,
	} = activity;
	const chore = choreTitle ?? 'Chore';
	const task = stageTitle ? `${chore} · ${stageTitle}` : chore;

	switch (activity.reason) {
		case 'completion':
			return {
				title: task,
				detail: doneByName
					? `Done by ${doneByName}${assigneeName ? ` for ${assigneeName}` : ''}`
					: `Completed by ${member.displayName}`,
			};
		case 'reversal':
			return {
				title: task,
				detail: `Points taken back from ${member.displayName}${actorName ? ` by ${actorName}` : ''}`,
			};
		case 'reward_claim':
			return {
				title: activity.rewardTitle ?? 'Reward',
				detail: `Claimed by ${member.displayName}`,
			};
		case 'adjustment': {
			const gift = activity.adjustmentKind === 'gift';
			const action = gift ? 'gave bonus points to' : 'adjusted points for';
			return {
				title: gift ? 'Bonus points' : 'Points adjustment',
				detail: actorName
					? `${actorName} ${action} ${member.displayName}`
					: `For ${member.displayName}`,
			};
		}
	}
}

const dayLabel = new Intl.DateTimeFormat('en-US', {
	dateStyle: 'full',
	timeZone: 'UTC',
});

/** Group a newest-first page by the household's local date, preserving the ledger order. */
export function groupPointsActivity(
	activity: PointsActivity[],
	timeZone: string,
): PointsActivityDay[] {
	const days = new Map<string, PointsActivityDay>();
	const clock = new Intl.DateTimeFormat('en-US', {
		timeStyle: 'short',
		timeZone,
	});

	for (const entry of activity) {
		const instant = new Date(entry.createdAt);
		const date = localDate(timeZone, instant);
		let day = days.get(date);
		if (!day) {
			day = {
				date,
				label: dayLabel.format(new Date(`${date}T00:00:00Z`)),
				entries: [],
			};
			days.set(date, day);
		}
		day.entries.push({
			activity: entry,
			...describeActivity(entry),
			time: clock.format(instant),
		});
	}
	return [...days.values()];
}
