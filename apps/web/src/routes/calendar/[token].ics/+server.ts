import { loadCalendarFeed } from '#lib/server/calendar.js';
import { calendarResponse } from '#lib/server/calendar-response.js';
import type { RequestHandler } from './$types';

/**
 * The household calendar feed (SB-101), at `/calendar/<token>.ics`. Calendar
 * apps fetch it on a schedule without a login, so the token in the link is the
 * credential: it has to be public (outside `(protected)`), and it answers 404
 * for anything that isn't a live token, without saying why. A parent can make a
 * new token from Account, which stops the old link.
 */
export const GET: RequestHandler = async ({ params, request }) =>
	calendarResponse(await loadCalendarFeed(params.token), request);
