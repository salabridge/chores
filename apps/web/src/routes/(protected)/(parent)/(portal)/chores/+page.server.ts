import { GROUPING_COOKIE, parseGrouping } from '#lib/chores-list.js';
import {
	type ChoresWeek,
	LAYOUT_COOKIE,
	parseChoresView,
	parseWeekLayout,
	VIEW_COOKIE,
} from '#lib/chores-week.js';
import { loadChoresList } from '#lib/server/chores-list.js';
import { loadChoresWeek } from '#lib/server/chores-week.js';
import { requireParentProfile } from '#lib/server/guards.js';
import type { PageServerLoad } from './$types';

// The layout already sends non-parents away; this load needs the household
// itself and checks again, since layout and page loads run in parallel.
export const load: PageServerLoad = async ({ cookies, url }) => {
	const { actor } = await requireParentProfile();
	// A link's `?view=` wins, so a shared week opens as a week; otherwise the
	// view this device last chose (SB-106).
	const view = parseChoresView(
		url.searchParams.get('view') ?? cookies.get(VIEW_COOKIE),
	);
	const [list, week] = await Promise.all([
		loadChoresList(actor.householdId),
		view === 'week'
			? loadWeek(actor.householdId, url.searchParams.get('week'))
			: null,
	]);
	return {
		...list,
		// Read here so the first render already has the grouping this device chose.
		grouping: parseGrouping(cookies.get(GROUPING_COOKIE)),
		view,
		layout: parseWeekLayout(cookies.get(LAYOUT_COOKIE)),
		week: week?.week ?? null,
		weekError: week?.error ?? false,
	};
};

/** The week, or an error the page offers to retry instead of failing the whole page. */
async function loadWeek(
	householdId: string,
	weekParam: string | null,
): Promise<{ week: ChoresWeek | null; error: boolean }> {
	try {
		return { week: await loadChoresWeek(householdId, weekParam), error: false };
	} catch (e) {
		console.error('Could not load the chores week', e);
		return { week: null, error: true };
	}
}
