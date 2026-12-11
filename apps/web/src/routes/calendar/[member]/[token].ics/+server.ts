import { loadMemberCalendarFeed } from '#lib/server/calendar.js';
import { calendarResponse } from '#lib/server/calendar-response.js';
import type { RequestHandler } from './$types';

/**
 * One person's calendar feed (SB-105), at `/calendar/<member id>/<token>.ics`:
 * the household feed narrowed to the chores they have, so each person can be
 * added as their own calendar (Google Calendar colours by calendar, not by
 * entry). The token is signed from the household's, so it can't be turned into
 * the household link, and a new household link stops it too. Answers 404 for
 * anything that isn't a current member's live link, without saying why.
 */
export const GET: RequestHandler = async ({ params, request }) =>
	calendarResponse(
		await loadMemberCalendarFeed(params.member, params.token),
		request,
	);
