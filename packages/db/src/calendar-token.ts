import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** What a calendar token looks like: 32 random bytes as base64url, so 43 characters. */
const CALENDAR_TOKEN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Makes a new household calendar token (SB-101): 32 random bytes, base64url.
 * It goes in the subscription link and in `household_calendar_tokens.token`.
 */
export function createCalendarToken(): string {
	return randomBytes(32).toString('base64url');
}

/**
 * Whether `value` has the shape of a calendar token. The feed route checks
 * this first, so malformed paths skip the database. Any 43 characters from the
 * alphabet pass, so it doesn't stop guessing or load: the token's entropy and
 * rate limiting do that.
 */
export function isCalendarToken(value: string): boolean {
	return CALENDAR_TOKEN.test(value);
}

/**
 * One member's calendar token (SB-105): an HMAC of their member id, keyed by the
 * household's token. Their link carries this instead of the household token,
 * so it can't be turned back into the household's link or anyone else's, and
 * regenerating the household token changes every member's too. Base64url like
 * the household token, so also 43 characters.
 */
export function memberCalendarToken(
	householdToken: string,
	memberId: string,
): string {
	return createHmac('sha256', householdToken)
		.update(`member:${memberId}`)
		.digest('base64url');
}

/** Whether `value` is `memberId`'s token under `householdToken`, compared in constant time. */
export function isMemberCalendarToken(
	householdToken: string,
	memberId: string,
	value: string,
): boolean {
	const expected = Buffer.from(memberCalendarToken(householdToken, memberId));
	const actual = Buffer.from(value);
	return actual.length === expected.length && timingSafeEqual(actual, expected);
}
