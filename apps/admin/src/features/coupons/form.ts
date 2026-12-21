import type { Coupon, CouponPayload } from './api';

/** Coupon form state: everything is a string or boolean so inputs stay controlled. Pure helpers below are unit-tested. */
export interface CouponForm {
  code: string; name: string; campaignId: string; discountType: 'percent' | 'fixed'; value: string;
  duration: 'first_invoice' | 'months' | 'forever'; months: string; productCode: string; billingInterval: '' | 'month' | 'year';
  customerType: 'any' | 'new' | 'existing'; appliesTo: CouponPayload['appliesTo']; minOrder: string; upgradeOnly: boolean;
  startsAt: string; endsAt: string; maxRedemptions: string; oncePerOrg: boolean; generatedCodes: boolean;
  /** Plan ids and organisation ids the coupon is limited to (empty = no restriction). */
  planIds: string[]; allowedOrgIds: string[];
}

export const blankForm: CouponForm = {
  code: '', name: '', campaignId: '', discountType: 'percent', value: '20', duration: 'first_invoice', months: '3', productCode: '', billingInterval: '',
  customerType: 'any', appliesTo: 'order', minOrder: '', upgradeOnly: false, startsAt: '', endsAt: '', maxRedemptions: '', oncePerOrg: false, generatedCodes: false, planIds: [], allowedOrgIds: [],
};

const dubaiDate = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + 4 * 3_600_000).toISOString().slice(0, 10) : '');

export function formFromCoupon(c: Coupon): CouponForm {
  return {
    code: c.code ?? '', name: c.name, campaignId: c.campaign_id ?? '', discountType: c.discount_type,
    value: c.discount_type === 'percent' ? String(Number(c.percent_off ?? 0)) : (c.amount_off ?? ''),
    duration: c.duration, months: c.duration_months ? String(c.duration_months) : '3', productCode: c.product_codes[0] ?? '',
    billingInterval: c.billing_interval ?? '', customerType: c.customer_type, appliesTo: c.applies_to, minOrder: c.min_order_amount ?? '',
    upgradeOnly: c.upgrade_only, startsAt: dubaiDate(c.starts_at), endsAt: dubaiDate(c.ends_at),
    maxRedemptions: c.max_redemptions ? String(c.max_redemptions) : '', oncePerOrg: c.once_per_org, generatedCodes: !c.code,
    planIds: c.plan_ids ?? [], allowedOrgIds: c.allowed_org_ids ?? [],
  };
}

const MONEY = /^\d+(\.\d{1,2})?$/;
export const CODE_RE = /^[A-Z0-9][A-Z0-9_-]{2,40}$/;

/** Validation messages by field; empty object = valid. `locked` = an active coupon (only end date and total uses change). */
export function validateForm(f: CouponForm, locked = false, usedSoFar = 0): Record<string, string> {
  const e: Record<string, string> = {};
  if (!locked) {
    if (!f.generatedCodes && !CODE_RE.test(f.code.trim().toUpperCase())) e.code = '3–41 letters, digits, - or _.';
    if (f.name.trim().length < 2) e.name = 'Give it a name staff will recognise.';
    if (f.discountType === 'percent') { const n = Number(f.value); if (!(n > 0 && n <= 100)) e.value = 'Between 0 and 100.'; }
    else if (!MONEY.test(f.value) || Number(f.value) <= 0) e.value = 'An amount like 50 or 50.00.';
    if (f.duration === 'months') { const n = Number(f.months); if (!Number.isInteger(n) || n < 1 || n > 60) e.months = 'Between 1 and 60.'; }
    if (f.minOrder && !MONEY.test(f.minOrder)) e.minOrder = 'An amount like 200 or 200.00.';
  }
  if (f.maxRedemptions) {
    const n = Number(f.maxRedemptions);
    if (!Number.isInteger(n) || n < 1) e.maxRedemptions = 'At least 1, or leave empty.';
    else if (locked && n < usedSoFar) e.maxRedemptions = `Already used ${usedSoFar} times.`;
  }
  if (f.startsAt && f.endsAt && f.endsAt <= f.startsAt) e.endsAt = 'Must be after the start date.';
  return e;
}

/** Dubai midnight of a yyyy-mm-dd date as an ISO instant. */
export const dubaiStart = (d: string) => new Date(`${d}T00:00:00+04:00`).toISOString();
/** The coupon stays valid through the whole end day. */
export const dubaiEnd = (d: string) => new Date(`${d}T23:59:59+04:00`).toISOString();

export function toPayload(f: CouponForm): CouponPayload {
  const percent = f.discountType === 'percent';
  return {
    code: f.generatedCodes ? null : f.code.trim().toUpperCase(), name: f.name.trim(), campaignId: f.campaignId || null,
    discountType: f.discountType, ...(percent ? { percentOff: Number(f.value) } : { amountOff: f.value }),
    duration: f.duration, ...(f.duration === 'months' ? { durationMonths: Number(f.months) } : {}),
    productCodes: f.productCode ? [f.productCode] : [], planIds: f.planIds, billingInterval: f.billingInterval || null,
    customerType: f.customerType, appliesTo: f.appliesTo, minOrderAmount: f.minOrder || null, allowedOrgIds: f.allowedOrgIds, upgradeOnly: f.upgradeOnly,
    startsAt: f.startsAt ? dubaiStart(f.startsAt) : null, endsAt: f.endsAt ? dubaiEnd(f.endsAt) : null,
    maxRedemptions: f.maxRedemptions ? Number(f.maxRedemptions) : null, oncePerOrg: f.oncePerOrg,
  };
}

/** What an active coupon may change. */
export const lockedPayload = (f: CouponForm): Partial<CouponPayload> => ({ endsAt: f.endsAt ? dubaiEnd(f.endsAt) : null, maxRedemptions: f.maxRedemptions ? Number(f.maxRedemptions) : null });

export const discountText = (c: Pick<Coupon, 'discount_type' | 'percent_off' | 'amount_off' | 'duration' | 'duration_months'>) => {
  const off = c.discount_type === 'percent' ? `${Number(c.percent_off)}%` : `AED ${Number(c.amount_off).toLocaleString('en-US')}`;
  const dur = c.duration === 'first_invoice' ? 'first invoice' : c.duration === 'forever' ? 'forever' : `${c.duration_months} month${c.duration_months === 1 ? '' : 's'}`;
  return `${off} · ${dur}`;
};
