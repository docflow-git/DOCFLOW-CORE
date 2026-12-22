import type { EntityManager } from "typeorm";
import { unprocessable } from "../billing-errors";
import type { CatalogueService, ResolvedItem } from "../catalogue/catalogue.service";
import { fromFils, mulDiv, toFils, type Fils } from "../pricing/money";
import { renewalAmounts, type DiscountRule, type PriceLine } from "../pricing/pricing";

/** One row of `subscriptions` as the renewal and change code reads it. */
export interface SubRow {
  id: string; org_id: string; product_code: string; plan_id: string; status: string; payment_method: "card" | "bank_transfer" | "none";
  price_amount: string; billing_interval: "month" | "year"; current_period_start: Date | null; current_period_end: Date | null;
  cancel_at_period_end: boolean; canceled_at: Date | null; grace_until: Date | null; restricted_at: Date | null;
  pending_plan_id: string | null; pending_change_at: Date | null; coupon_id: string | null; discount_type: "percent" | "fixed" | null; discount_value: string | null;
  discount_invoices_left: number | null; discount_forever: boolean; stripe_subscription_id: string | null; features: Record<string, unknown>; version: number; plan_name?: string;
}
/** One live add-on / module of a subscription. */
export interface SubItem {
  id: string; subscription_id: string; extra_id: string; kind: "module" | "addon"; quantity: number; unit_price: string; billing_interval: string;
  status: "active" | "pending_removal" | "removed"; pending_quantity: number | null; name: string; code: string; unlocks: Record<string, unknown>; max_quantity: number | null;
}

export const LIVE_STATUSES = ["active", "past_due"] as const;
export const DAY_MS = 86_400_000;
/** UTC calendar date of a timestamp, "2026-12-20". The renewal day of a bank-transfer subscription. */
export const utcDate = (d: Date): string => d.toISOString().slice(0, 10);

export async function loadItems(m: EntityManager, subId: string): Promise<SubItem[]> {
  return m.query(
    `SELECT i.*, e.name, e.code, e.unlocks, e.max_quantity FROM subscription_items i JOIN extras e ON e.id = i.extra_id
      WHERE i.subscription_id = $1 AND i.status <> 'removed' ORDER BY e.kind, e.code`, [subId]);
}

const itemFils = (i: SubItem, qty = i.quantity): Fils => toFils(i.unit_price) * qty;

/** The base plan part of a subscription's copied price: price_amount holds plan + modules + add-ons. */
export function baseFils(sub: SubRow, items: SubItem[]): Fils {
  const base = toFils(sub.price_amount) - items.filter((i) => i.status !== "removed").reduce((s, i) => s + itemFils(i), 0);
  if (base < 0) throw new Error(`Subscription ${sub.id}: items cost more than the stored price`);
  return base;
}

/** What the customer pays for today, line by line (plan, modules, add-ons). */
export function currentLines(sub: SubRow, items: SubItem[], planName: string): PriceLine[] {
  const base = baseFils(sub, items);
  return [
    { type: "plan", refId: sub.plan_id, name: planName, quantity: 1, unit: base, amount: base },
    ...items.filter((i) => i.status !== "removed").map((i): PriceLine => ({ type: i.kind, refId: i.extra_id, name: i.name, quantity: i.quantity, unit: toFils(i.unit_price), amount: itemFils(i) })),
  ];
}

/** What the NEXT invoice bills on the current plan: reductions and removals scheduled for the renewal are already applied. */
export function renewalLinesCurrent(sub: SubRow, items: SubItem[], planName: string): PriceLine[] {
  const base = baseFils(sub, items);
  return [
    { type: "plan", refId: sub.plan_id, name: planName, quantity: 1, unit: base, amount: base },
    ...items.filter((i) => i.status === "active").map((i) => ({ i, q: i.pending_quantity ?? i.quantity })).filter((x) => x.q >= 1)
      .map((x): PriceLine => ({ type: x.i.kind, refId: x.i.extra_id, name: x.i.name, quantity: x.q, unit: toFils(x.i.unit_price), amount: toFils(x.i.unit_price) * x.q })),
  ];
}

/** The discount the subscription still carries, in the shape renewalAmounts wants. */
export async function discountOf(m: EntityManager, sub: SubRow) {
  if (!sub.discount_type || sub.discount_value === null) return { discount: null, discountLeft: 0 as number | null };
  const [c] = sub.coupon_id ? await m.query(`SELECT applies_to FROM coupons WHERE id = $1`, [sub.coupon_id]) : [];
  return {
    discount: { type: sub.discount_type, percentHundredths: sub.discount_type === "percent" ? toFils(sub.discount_value) : 0, amountOff: sub.discount_type === "fixed" ? toFils(sub.discount_value) : 0, appliesTo: (c?.applies_to ?? "order") as DiscountRule["appliesTo"] },
    discountLeft: sub.discount_forever ? null : (sub.discount_invoices_left ?? 0),
  };
}

export async function amountsFor(m: EntityManager, sub: SubRow, lines: PriceLine[], vatBp: number) {
  const d = await discountOf(m, sub);
  return renewalAmounts({ recurring: lines, vatBp, discount: d.discount, discountLeft: d.discountLeft });
}

/** Share of the paid period still unused, applied to an amount with integer maths (round half up). */
export function prorate(amount: Fils, start: Date, end: Date, now: Date): Fils {
  const total = end.getTime() - start.getTime();
  if (total <= 0) return 0;
  const left = Math.min(total, Math.max(0, end.getTime() - now.getTime()));
  return mulDiv(amount, left, total);
}

/**
 * Re-prices a subscription on another plan with the current catalogue (availability, price, sale status all rechecked).
 * Modules / add-ons the target plan INCLUDES stop being billed; ones it does not offer make the change impossible.
 */
export async function planChangeLines(m: EntityManager, catalogue: CatalogueService, sub: SubRow, items: SubItem[], targetPlanId: string): Promise<ResolvedItem> {
  const [target] = await m.query(`SELECT * FROM plans WHERE id = $1`, [targetPlanId]);
  if (!target || target.product_code !== sub.product_code) throw unprocessable("PLAN_NOT_AVAILABLE", "This plan is not available for this product.");
  if (target.billing_interval !== sub.billing_interval) throw unprocessable("INTERVAL_MISMATCH", "Change the plan within the same billing period (monthly or yearly).");
  const pes = await m.query(`SELECT extra_id, availability FROM plan_extras WHERE product_code = $1 AND plan_family_code = $2`, [target.product_code, target.plan_family_code]) as { extra_id: string; availability: string }[];
  const modules: string[] = []; const addons: { extraId: string; quantity: number }[] = [];
  for (const i of items.filter((x) => x.status !== "removed")) {
    const pe = pes.find((p) => p.extra_id === i.extra_id);
    if (!pe) throw unprocessable("MODULE_NOT_ON_PLAN", `${i.name} is not available on the ${target.name} plan. Remove it first.`, { extraId: i.extra_id });
    if (pe.availability === "included") continue;
    if (i.kind === "module") modules.push(i.extra_id); else addons.push({ extraId: i.extra_id, quantity: i.pending_quantity ?? i.quantity });
  }
  return catalogue.resolveLine(m, { planId: targetPlanId, modules, addons, fees: [] });
}

export { fromFils };
