import test from 'node:test';
import assert from 'node:assert/strict';
import { approveCheck, needsSecondApproval } from './rules.ts';

const base = { status: 'receipt_submitted', amountDue: '1000.00', confirmed: '1000.00', referenceMatched: true, creditExcess: false, openExceptions: 0, scanStatus: 'clean', iApprovedFirst: false };

test('second approval from the threshold upwards', () => {
  assert.equal(needsSecondApproval('5000.00', '5000'), true);
  assert.equal(needsSecondApproval('4999.99', '5000.00'), false);
  assert.equal(needsSecondApproval('9999', null), false);
});
test('clean exact match can be approved', () => assert.equal(approveCheck(base).blocked, null));
test('open exceptions block', () => assert.match(approveCheck({ ...base, openExceptions: 1 }).blocked ?? '', /exceptions/));
test('unscanned receipt blocks', () => assert.match(approveCheck({ ...base, scanStatus: 'pending' }).blocked ?? '', /scan/));
test('reference must be confirmed', () => assert.match(approveCheck({ ...base, referenceMatched: false }).blocked ?? '', /reference/));
test('excess needs the credit tick', () => {
  assert.match(approveCheck({ ...base, confirmed: '1200' }).blocked ?? '', /credit/);
  assert.equal(approveCheck({ ...base, confirmed: '1200', creditExcess: true }).blocked, null);
});
test('shortfall blocks', () => assert.equal(approveCheck({ ...base, confirmed: '999.99' }).short, true));
test('same person cannot give both approvals', () => assert.match(approveCheck({ ...base, status: 'awaiting_second_approval', iApprovedFirst: true }).blocked ?? '', /different person/));
test('approved proforma is final', () => assert.ok(approveCheck({ ...base, status: 'approved' }).blocked));
