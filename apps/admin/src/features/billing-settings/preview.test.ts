import test from 'node:test';
import assert from 'node:assert/strict';
import { aedFromFils, previewAmounts, previewBankLines, previewValidUntil } from './preview.ts';

test('5% on the sample net is AED 2.10 VAT', () => {
  assert.deepEqual(previewAmounts('5'), { net: 4200, vat: 210, total: 4410 });
  assert.equal(aedFromFils(4410), 'AED 44.10');
});
test('invalid VAT hides the amounts', () => {
  assert.equal(previewAmounts('abc'), null);
});
test('valid until follows the validity days', () => {
  assert.equal(previewValidUntil('7', new Date(2026, 11, 21)), '28 Dec 2026');
  assert.equal(previewValidUntil('', new Date(2026, 11, 21)), '—');
});
test('preview skips blank bank lines', () => {
  assert.deepEqual(previewBankLines([{ k: 'IBAN', v: 'AE00' }, { k: '', v: '' }, { k: 'Bank', v: '  ' }]), [{ k: 'IBAN', v: 'AE00' }]);
});
