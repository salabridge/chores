import {
	groupPointsActivity,
	parsePointsWindow,
	pointsWindowStart,
} from '#lib/household-points.js';
import { requireParentProfile } from '#lib/server/guards.js';
import {
	loadPointsActivity,
	loadPointsTotals,
} from '#lib/server/household-points.js';
import { householdClock } from '#lib/server/household-today.js';
import { UUID } from '#lib/server/rotation-detail.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const {
		actor: { householdId },
	} = await requireParentProfile();
	const window = parsePointsWindow(url.searchParams.get('days'));
	const requestedMember = url.searchParams.get('member')?.toLowerCase();
	const cursor = url.searchParams.get('before');
	const before = cursor && UUID.test(cursor) ? cursor : null;
	const now = new Date();
	const since = pointsWindowStart(window, now);

	const [totals, { timeZone }] = await Promise.all([
		loadPointsTotals(householdId, since),
		householdClock(householdId, now),
	]);
	const memberId =
		totals.find((member) => member.id === requestedMember)?.id ?? null;
	const { entries, next } = await loadPointsActivity({
		householdId,
		since,
		memberId,
		before,
	});
	return {
		window,
		memberId,
		before,
		next,
		totals,
		days: groupPointsActivity(entries, timeZone),
	};
};
