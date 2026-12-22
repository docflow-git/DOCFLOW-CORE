import { mulDiv, type Fils } from "./money";

export type LineType = "plan" | "module" | "addon" | "fee";
export interface PriceLine { type: LineType; refId: string; name: string; quantity: number; unit: Fils; amount: Fils }
export interface CartItem { productCode: string; planId: string; interval: "month" | "year"; lines: PriceLine[] }

/** What a coupon does to prices. Eligibility that depends on the customer or dates is checked elsewhere (coupons.service). */
export interface DiscountRule {
  type: "percent" | "fixed";
  /** percent * 100: 20% = 2000, 100% = 10000 */
  percentHundredths: number;
  amountOff: Fils;
  productCodes: string[];
  planIds: string[];
  interval: "month" | "year" | null;
  appliesTo: "order" | "plan" | "addons" | "one_time_fees";
  /** A discount that repeats (several months, every invoice) can only reach recurring lines: a one-time fee is billed once. */
  recurringOnly?: boolean;
}

export interface PricedItem {
  productCode: string;
  subtotal: Fils;
  /** part of the subtotal the coupon applies to */
  eligible: Fils;
  discount: Fils;
  net: Fils;
  vat: Fils;
  total: Fils;
  walletApplied: Fils;
  charge: Fils;
}
export interface PricedCart {
  items: PricedItem[];
  subtotal: Fils; discount: Fils; vat: Fils; total: Fils; walletApplied: Fils; due: Fils;
}

export const inScope = (rule: DiscountRule, t: LineType): boolean =>
  rule.recurringOnly && t === "fee" ? false
  : rule.appliesTo === "order" ? true
  : rule.appliesTo === "plan" ? t === "plan" || t === "module"
  : rule.appliesTo === "addons" ? t === "addon"
  : t === "fee";

/** Does the rule reach this product / plan / interval at all? */
export function itemMatches(rule: DiscountRule, item: CartItem): boolean {
  if (rule.productCodes.length && !rule.productCodes.includes(item.productCode)) return false;
  if (rule.planIds.length && !rule.planIds.includes(item.planId)) return false;
  if (rule.interval && rule.interval !== item.interval) return false;
  return true;
}

export const eligibleAmount = (rule: DiscountRule, item: CartItem): Fils =>
  itemMatches(rule, item) ? item.lines.filter((l) => inScope(rule, l.type)).reduce((s, l) => s + l.amount, 0) : 0;

/**
 * Pricing order (brief section 3): lines -> coupon -> VAT (per product invoice, after the discount, rounded per invoice)
 * -> wallet (after VAT, as a payment method, applied to invoices in cart order).
 *  - percent: the same percentage on every eligible amount, rounded per product
 *  - fixed: split by each product's share of the eligible subtotal; the last eligible product takes the rounding difference
 *    (never more than its own eligible amount), and the total can never exceed the eligible subtotal
 */
export function priceCart(input: { items: CartItem[]; rule?: DiscountRule | null; vatBp: number; walletFils?: Fils }): PricedCart {
  const { items, rule, vatBp } = input;
  const subtotals = items.map((i) => i.lines.reduce((s, l) => s + l.amount, 0));
  const eligible = items.map((i) => (rule ? eligibleAmount(rule, i) : 0));
  const eligibleTotal = eligible.reduce((s, v) => s + v, 0);

  const discounts = items.map(() => 0);
  if (rule && eligibleTotal > 0) {
    if (rule.type === "percent") {
      eligible.forEach((e, i) => { discounts[i] = Math.min(e, mulDiv(e, rule.percentHundredths, 10000)); });
    } else {
      const target = Math.min(rule.amountOff, eligibleTotal);
      const last = eligible.map((e, i) => (e > 0 ? i : -1)).filter((i) => i >= 0).pop() as number;
      let allocated = 0;
      eligible.forEach((e, i) => {
        if (e === 0 || i === last) return;
        discounts[i] = Math.min(e, mulDiv(target, e, eligibleTotal));
        allocated += discounts[i];
      });
      discounts[last] = Math.min(eligible[last], target - allocated);
    }
  }

  let wallet = Math.max(0, input.walletFils ?? 0);
  const priced: PricedItem[] = items.map((item, i) => {
    const net = subtotals[i] - discounts[i];
    const vat = mulDiv(net, vatBp, 10000);
    const total = net + vat;
    const walletApplied = Math.min(wallet, total);
    wallet -= walletApplied;
    return { productCode: item.productCode, subtotal: subtotals[i], eligible: eligible[i], discount: discounts[i], net, vat, total, walletApplied, charge: total - walletApplied };
  });
  const sum = (k: keyof PricedItem) => priced.reduce((s, p) => s + (p[k] as number), 0);
  return { items: priced, subtotal: sum("subtotal"), discount: sum("discount"), vat: sum("vat"), total: sum("total"), walletApplied: sum("walletApplied"), due: sum("charge") };
}

/**
 * Recurring invoice for a renewal: the subscription's copied price, with the coupon discount while it lasts.
 * `discountLeft`: null = every invoice, 0 = ended, n = n more invoices.
 */
export function renewalAmounts(input: {
  recurring: PriceLine[]; vatBp: number;
  discount?: { type: "percent" | "fixed"; percentHundredths: number; amountOff: Fils; appliesTo: DiscountRule["appliesTo"] } | null;
  discountLeft: number | null;
}) {
  const subtotal = input.recurring.reduce((s, l) => s + l.amount, 0);
  let discount = 0;
  const d = input.discount;
  if (d && input.discountLeft !== 0) {
    const base = input.recurring.filter((l) => (d.appliesTo === "order" ? true : d.appliesTo === "plan" ? l.type === "plan" || l.type === "module" : d.appliesTo === "addons" ? l.type === "addon" : false)).reduce((s, l) => s + l.amount, 0);
    discount = d.type === "percent" ? Math.min(base, mulDiv(base, d.percentHundredths, 10000)) : Math.min(base, d.amountOff);
  }
  const net = subtotal - discount;
  const vat = mulDiv(net, input.vatBp, 10000);
  return { subtotal, discount, net, vat, total: net + vat };
}
