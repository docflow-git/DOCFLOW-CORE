import test from 'node:test';
import assert from 'node:assert/strict';
import { filterOptions, orgOptions, planOptions, plansOutsideProduct, selectedChips, toggleId, type PlanFamily } from './picker.ts';
import { blankForm, formFromCoupon, lockedPayload, toPayload } from './form.ts';

const fam = (o: Partial<PlanFamily>): PlanFamily => ({ productCode: 'docflow', familyCode: 'pro', name: 'Pro', sortOrder: 1, monthlyPlanId: 'm1', monthlyPrice: '99.00', yearlyPlanId: 'y1', yearlyPrice: '990.00', onSale: true, ...o });

test('each family yields a monthly and a yearly option, ids only from the API', () => {
  const o = planOptions([fam({}), fam({ productCode: 'sign', name: 'Team', monthlyPlanId: 'm2', yearlyPlanId: null })]);
  assert.deepEqual(o.map((x) => x.id), ['m1', 'y1', 'm2']);
  assert.equal(o[0].label, 'Pro · Monthly');
});
test('product filter narrows plan options', () => {
  assert.deepEqual(planOptions([fam({}), fam({ productCode: 'sign', monthlyPlanId: 'm2', yearlyPlanId: 'y2' })], 'sign').map((x) => x.id), ['m2', 'y2']);
});
test('search matches label or hint, case-insensitively', () => {
  const o = orgOptions([{ id: '1', name: 'Acme LLC', code: 'ORG-7' }, { id: '2', name: 'Zed', code: 'ORG-8' }]);
  assert.deepEqual(filterOptions(o, ' acme ').map((x) => x.id), ['1']);
  assert.deepEqual(filterOptions(o, 'org-8').map((x) => x.id), ['2']);
  assert.equal(filterOptions(o, '').length, 2);
});
test('toggle adds and removes without mutating', () => {
  const a = ['a']; const b = toggleId(a, 'b');
  assert.deepEqual(b, ['a', 'b']); assert.deepEqual(a, ['a']); assert.deepEqual(toggleId(b, 'a'), ['b']);
});
test('chips fall back for unknown ids', () => {
  const c = selectedChips(['x', 'known'], [{ id: 'known', label: 'K', hint: '' }]);
  assert.equal(c[1].label, 'K'); assert.match(c[0].label, /^Unknown/);
});
test('plans from another product are flagged', () => {
  assert.deepEqual(plansOutsideProduct(['m1', 'zz'], [fam({})], 'docflow'), ['zz']);
  assert.deepEqual(plansOutsideProduct(['zz'], [fam({})], ''), []);
});
test('plan and org ids round-trip through the form and payload; locked payload ignores them', () => {
  const f = { ...blankForm, name: 'n', code: 'ABC', planIds: ['p1'], allowedOrgIds: ['o1'] };
  const p = toPayload(f);
  assert.deepEqual(p.planIds, ['p1']); assert.deepEqual(p.allowedOrgIds, ['o1']);
  assert.equal('planIds' in lockedPayload(f), false);
  assert.deepEqual(formFromCoupon({ ...({} as never), name: 'n', code: 'A', discount_type: 'percent', percent_off: '10', duration: 'forever', product_codes: [], plan_ids: ['p9'], allowed_org_ids: ['o9'], customer_type: 'any', applies_to: 'order', upgrade_only: false, once_per_org: false } as never).planIds, ['p9']);
});
