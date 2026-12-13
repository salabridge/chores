import {
	type ChoresWeek,
	parseTodayView,
	parseWeekScope,
} from '#lib/chores-week.js';
import { loadChoresWeek } from '#lib/server/chores-week.js';
import { loadMemberFavours } from '#lib/server/favours.js';
import { getProfileState } from '#lib/server/profiles.js';
import { loadToday } from '#lib/server/today.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	// Sending a user without a household to setup belongs to hooks.server.ts
	// (SB-56); until then they see an empty state.
	// `wide`: Today has a desktop design (SB-68), so the shell gives it the
	// full content width from lg instead of the phone column.
	const view = parseTodayView(url.searchParams.get('view'));
	const state = await getProfileState();

	// The Chore week (SB-106): `?view=week`, with `week` (any date in it; the
	// current week when missing) and `scope=family` for the whole household.
	if (view === 'week') {
		const scope = parseWeekScope(url.searchParams.get('scope'));
		if (!state) {
			return {
				view,
				scope,
				viewerId: null,
				week: null,
				weekError: false,
				wide: true,
			};
		}
		const week = await loadWeek(
			state.member.householdId,
			url.searchParams.get('week'),
		);
		return { view, scope, viewerId: state.member.id, ...week, wide: true };
	}

	if (!state) return { view, today: null, favours: null, wide: true };
	// `favours` (SB-79): favours on the member's chores waiting for their OK,
	// and the ones they did for others. The UI is SB-80.
	const [today, favours] = await Promise.all([
		loadToday(state.member),
		loadMemberFavours(state.member),
	]);
	return { view, today, favours, wide: true };
};

/** The week, or an error the page offers to retry instead of failing the whole page. */
async function loadWeek(
	householdId: string,
	weekParam: string | null,
): Promise<{ week: ChoresWeek | null; weekError: boolean }> {
	try {
		return {
			week: await loadChoresWeek(householdId, weekParam),
			weekError: false,
		};
	} catch (e) {
		console.error('Could not load the chore week', e);
		return { week: null, weekError: true };
	}
}
