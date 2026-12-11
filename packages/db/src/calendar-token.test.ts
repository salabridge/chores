import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
	createCalendarToken,
	isCalendarToken,
	isMemberCalendarToken,
	memberCalendarToken,
} from './calendar-token.ts';

test('createCalendarToken returns a url-safe 43 character token', () => {
	const a = createCalendarToken();
	const b = createCalendarToken();
	assert.match(a, /^[A-Za-z0-9_-]{43}$/);
	assert.notEqual(a, b);
	assert.ok(isCalendarToken(a));
});

test('isCalendarToken rejects anything that is not the right shape', () => {
	assert.equal(isCalendarToken(''), false);
	assert.equal(isCalendarToken('short'), false);
	assert.equal(isCalendarToken(`${'a'.repeat(42)}/`), false);
	assert.equal(isCalendarToken(`${'a'.repeat(43)}x`), false);
	assert.equal(isCalendarToken('a'.repeat(43)), true);
});

test('memberCalendarToken is stable per member and household, and looks like a token', () => {
	const household = createCalendarToken();
	const mia = memberCalendarToken(household, 'mia');
	assert.ok(isCalendarToken(mia));
	assert.equal(memberCalendarToken(household, 'mia'), mia);
	assert.notEqual(memberCalendarToken(household, 'leo'), mia);
	assert.notEqual(memberCalendarToken(createCalendarToken(), 'mia'), mia);
	assert.notEqual(mia, household);
});

test('isMemberCalendarToken accepts only that member under that household', () => {
	const household = createCalendarToken();
	const mia = memberCalendarToken(household, 'mia');
	assert.equal(isMemberCalendarToken(household, 'mia', mia), true);
	assert.equal(isMemberCalendarToken(household, 'leo', mia), false);
	assert.equal(isMemberCalendarToken(createCalendarToken(), 'mia', mia), false);
	assert.equal(isMemberCalendarToken(household, 'mia', household), false);
	assert.equal(isMemberCalendarToken(household, 'mia', mia.slice(1)), false);
});
