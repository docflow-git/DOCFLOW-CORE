import test from 'node:test';
import assert from 'node:assert/strict';
import { filsToText, itemLabel, reasonValid, refundAllowed, refundBreakdown, sumMoney, totalsConsistent } from './detail.ts';

const item = (o: object) => ({ productCode: 'docflow', planName: 'Pro', interval: 'month', kind: 'plan', subtotal: '100.00', discount: '0.00', net: '100.00', vat: '5.00', total: '105.00', walletApplied: '0.00', chargeAmount: '105.00', status: 'paid', failureReason: null, ...o });

test('money sums are exact (no float drift)', () => {
  assert.equal(sumMoney(['0.10', '0.20']), '0.30');
  assert.equal(sumMoney(['1250.00', '-0.05', null]), '1249.95');
  assert.equal(filsToText(5), '0.05');
});
test('refund breakdown splits card and wallet and checks lines vs total', () => {
  const b = refundBreakdown({ total: '210.00', walletApplied: '50.00', items: [item({ walletApplied: '50.00', chargeAmount: '55.00' }), item({})] as never });
  assert.deepEqual(b, { charged: '160.00', wallet: '50.00', lines: '210.00', matchesTotal: true });
  assert.equal(refundBreakdown({ total: '1.00', walletApplied: '0', items: [item({})] as never }).matchesTotal, false);
});
test('totals consistency', () => {
  assert.equal(totalsConsistent({ subtotal: '100.00', discountTotal: '10.00', vatTotal: '4.50', total: '94.50' }), true);
  assert.equal(totalsConsistent({ subtotal: '100.00', discountTotal: '10.00', vatTotal: '4.50', total: '95.00' }), false);
});
test('refund allowed only for platform admin on paid orders; reason needs 3 chars', () => {
  assert.equal(refundAllowed(true, { status: 'paid' }), true);
  assert.equal(refundAllowed(false, { status: 'paid' }), false);
  assert.equal(refundAllowed(true, { status: 'refunded' }), false);
  assert.equal(reasonValid(' ab '), false); assert.equal(reasonValid('abc'), true);
});
test('item label', () => {
  assert.equal(itemLabel({ planName: null, productCode: 'x', kind: 'one_time_fee', interval: null }), 'one time fee · x');
  assert.equal(itemLabel({ planName: 'Pro', productCode: 'x', kind: 'plan', interval: 'year' }), 'Pro · x · yearly');
});
