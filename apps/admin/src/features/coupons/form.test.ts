import test from 'node:test';
import assert from 'node:assert/strict';
import { blankForm, toPayload, validateForm, lockedPayload, discountText } from './form.ts';

test('a blank percent coupon needs a code and name', () => {
  const e = validateForm(blankForm);
  assert.ok(e.code && e.name);
});

test('generated-code coupons send code null', () => {
  const p = toPayload({ ...blankForm, name: 'Event', generatedCodes: true });
  assert.equal(p.code, null);
});

test('fixed amount is a decimal string, percent is a number', () => {
  assert.equal(toPayload({ ...blankForm, code: 'abc', name: 'x', discountType: 'fixed', value: '50' }).amountOff, '50');
  assert.equal(toPayload({ ...blankForm, code: 'abc', name: 'x' }).percentOff, 20);
});

test('months duration requires durationMonths', () => {
  assert.equal(toPayload({ ...blankForm, code: 'abc', name: 'x', duration: 'months', months: '6' }).durationMonths, 6);
  assert.equal(toPayload({ ...blankForm, code: 'abc', name: 'x' }).durationMonths, undefined);
});

test('end date is the end of the Dubai day', () => {
  assert.equal(lockedPayload({ ...blankForm, endsAt: '2027-01-31' }).endsAt, '2027-01-31T19:59:59.000Z');
});

test('active coupon: limit cannot go below uses', () => {
  assert.ok(validateForm({ ...blankForm, maxRedemptions: '3' }, true, 5).maxRedemptions);
  assert.deepEqual(validateForm({ ...blankForm, maxRedemptions: '9' }, true, 5), {});
});

test('end must be after start', () => {
  assert.ok(validateForm({ ...blankForm, code: 'ABC', name: 'xx', startsAt: '2027-02-01', endsAt: '2027-01-01' }).endsAt);
});

test('discount text', () => {
  assert.equal(discountText({ discount_type: 'percent', percent_off: '20.00', amount_off: null, duration: 'months', duration_months: 3 }), '20% · 3 months');
});
