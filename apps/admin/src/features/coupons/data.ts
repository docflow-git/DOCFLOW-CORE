// UI only: there is no coupon API yet. Coupons live in page state, seeded with the samples below.
// When the endpoints exist, load GET /api/v1/admin/coupons and send the form to POST / PATCH (they map onto Stripe coupons + promotion codes).

export type CouponStatus = 'draft' | 'scheduled' | 'active' | 'paused' | 'ended';
export type DiscountKind = 'percent' | 'fixed';
export type Duration = 'once' | 'repeating' | 'forever';
export type PlanScope = 'all' | 'month' | 'year';

export interface Coupon {
  id: string;
  /** What customers type. Upper case, unique. */
  code: string;
  /** Staff-only label. */
  name: string;
  kind: DiscountKind;
  /** Percent (1–100) or AED amount. */
  value: number;
  duration: Duration;
  /** Only for `repeating`. */
  months: number | null;
  /** Product code, or null for all products. */
  product: string | null;
  plans: PlanScope;
  newCustomersOnly: boolean;
  maxUses: number | null;
  perOrgLimit: number | null;
  startsAt: string | null;
  endsAt: string | null;
  used: number;
  /** AED discounted this month. */
  discountThisMonth: number;
  usedThisMonth: number;
  /** Stored state. Scheduled, active and ended-by-date or by-uses come from the dates and counts. */
  state: 'draft' | 'live' | 'paused' | 'ended';
}

export type CouponInput = Omit<Coupon, 'id' | 'used' | 'discountThisMonth' | 'usedThisMonth' | 'state'>;

export const statusLabel: Record<CouponStatus, string> = { draft: 'Draft', scheduled: 'Scheduled', active: 'Active', paused: 'Paused', ended: 'Ended' };
export const statusVariant = { draft: 'warning', scheduled: 'info', active: 'success', paused: 'neutral', ended: 'neutral' } as const satisfies Record<CouponStatus, string>;

const endOfDay = (d: string) => new Date(`${d}T23:59:59+04:00`).getTime();
const startOfDay = (d: string) => new Date(`${d}T00:00:00+04:00`).getTime();

export function couponStatus(c: Coupon, now = Date.now()): CouponStatus {
  if (c.state === 'draft') return 'draft';
  if (c.state === 'ended') return 'ended';
  if (c.endsAt && now > endOfDay(c.endsAt)) return 'ended';
  if (c.maxUses != null && c.used >= c.maxUses) return 'ended';
  if (c.state === 'paused') return 'paused';
  if (c.startsAt && now < startOfDay(c.startsAt)) return 'scheduled';
  return 'active';
}

export const aed = (n: number) => `AED ${n.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
export const day = (d: string) => new Date(`${d}T12:00:00+04:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dubai' });

const durationText = (c: Pick<Coupon, 'duration' | 'months'>) =>
  c.duration === 'once' ? 'once' : c.duration === 'forever' ? 'forever' : `${c.months ?? 0} month${c.months === 1 ? '' : 's'}`;

/** "20% · 3 months" */
export const discountText = (c: Pick<Coupon, 'kind' | 'value' | 'duration' | 'months'>) =>
  `${c.kind === 'percent' ? `${c.value}%` : aed(c.value)} · ${durationText(c)}`;

const planText: Record<PlanScope, string> = { all: '', month: ' · monthly', year: ' · yearly' };
export const appliesText = (c: Pick<Coupon, 'product' | 'plans'>, productName: (code: string) => string) =>
  `${c.product ? productName(c.product) : 'All products'}${planText[c.plans]}`;

/** The sentence a customer would read about this coupon. */
export function customerSentence(c: CouponInput, productName: (code: string) => string) {
  const off = c.kind === 'percent' ? `${c.value || 0}% off` : `${aed(c.value || 0)} off`;
  const when = c.duration === 'once' ? 'the first payment' : c.duration === 'forever' ? 'every payment' : `the first ${c.months || 0} month${c.months === 1 ? '' : 's'}`;
  const what = c.product ? productName(c.product) : 'any product';
  const plans = c.plans === 'all' ? '' : c.plans === 'month' ? ' (monthly plans)' : ' (yearly plans)';
  const parts = [`${c.code || 'CODE'} gives ${off} ${when} on ${what}${plans}.`];
  if (c.newCustomersOnly) parts.push('New customers only.');
  if (c.maxUses) parts.push(`Up to ${c.maxUses.toLocaleString('en-US')} uses in total.`);
  if (c.endsAt) parts.push(`Valid until ${day(c.endsAt)}.`);
  return parts.join(' ');
}

export const sampleCoupons: Coupon[] = [
  { id: 'c1', code: 'LAUNCH20', name: 'Launch campaign Q1', kind: 'percent', value: 20, duration: 'repeating', months: 3, product: null, plans: 'all', newCustomersOnly: false, maxUses: 100, perOrgLimit: 1, startsAt: '2026-11-01', endsAt: '2027-01-31', used: 38, usedThisMonth: 21, discountThisMonth: 2140, state: 'live' },
  { id: 'c2', code: 'KYBFIRST', name: 'KYB first purchase', kind: 'fixed', value: 50, duration: 'once', months: null, product: 'kyb', plans: 'all', newCustomersOnly: true, maxUses: null, perOrgLimit: 1, startsAt: null, endsAt: null, used: 9, usedThisMonth: 6, discountThisMonth: 300, state: 'live' },
  { id: 'c3', code: 'ERPYEAR', name: 'Suite yearly upsell', kind: 'percent', value: 10, duration: 'forever', months: null, product: 'suite', plans: 'year', newCustomersOnly: false, maxUses: 20, perOrgLimit: 1, startsAt: '2026-12-01', endsAt: '2027-06-30', used: 0, usedThisMonth: 0, discountThisMonth: 0, state: 'live' },
  { id: 'c4', code: 'PARTNER15', name: 'Reseller partners', kind: 'percent', value: 15, duration: 'once', months: null, product: null, plans: 'all', newCustomersOnly: false, maxUses: 50, perOrgLimit: 1, startsAt: null, endsAt: null, used: 0, usedThisMonth: 0, discountThisMonth: 0, state: 'draft' },
  { id: 'c5', code: 'BLACKFRI', name: 'Black Friday 2026', kind: 'percent', value: 30, duration: 'once', months: null, product: null, plans: 'all', newCustomersOnly: false, maxUses: 300, perOrgLimit: 1, startsAt: '2026-11-24', endsAt: '2026-11-30', used: 212, usedThisMonth: 20, discountThisMonth: 1480, state: 'live' },
];
