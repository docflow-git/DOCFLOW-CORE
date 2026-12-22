import { fromFils, type Fils } from "../pricing/money";
import type { LineType } from "../pricing/pricing";

/** One stored order line (order_items.lines.lines), amounts in fils. */
export interface StoredLine { type: LineType; name: string; quantity: number; unit: Fils; amount: Fils }

/** One row of the proforma table, as the customer sees it. Amounts are decimal strings. */
export interface ProformaRowOut {
  description: string; detail: string | null; quantity: number; uom: string;
  unitPrice: string; gross: string; discountPercent: string; discount: string; subtotal: string; vatPercent: string; vat: string; total: string;
}

/** Split `total` over `weights` in proportion; the last weighted entry takes the rounding difference, so the parts always add up. */
export function allocate(total: Fils, weights: Fils[]): Fils[] {
  const sum = weights.reduce((s, w) => s + w, 0);
  const out = weights.map(() => 0);
  if (total === 0 || sum <= 0) return out;
  const last = weights.map((w, i) => (w > 0 ? i : -1)).filter((i) => i >= 0).pop() as number;
  let given = 0;
  weights.forEach((w, i) => { if (w > 0 && i !== last) { out[i] = Math.floor((total * w) / sum); given += out[i]; } });
  out[last] = total - given;
  return out;
}

const pct = (part: Fils, whole: Fils) => (whole > 0 ? (Math.round((part * 10000) / whole) / 100).toString() : "0");
const UOM: Record<LineType, (interval: "month" | "year") => string> = {
  plan: (i) => (i === "year" ? "Year" : "Month"), module: (i) => (i === "year" ? "Year" : "Month"), addon: () => "Unit", fee: () => "Service",
};
const DETAIL: Record<LineType, string> = { plan: "Plan", module: "Module", addon: "Add-on", fee: "One-time fee" };

/**
 * The rows of one order item. Only the item's discount and VAT are stored, so they are spread over its lines:
 * the discount over the lines the coupon reached (`discounted`), the VAT over every line's amount after discount.
 * The rows therefore always add up to the item's stored net, VAT and total.
 */
export function itemRows(input: {
  lines: StoredLine[]; interval: "month" | "year"; productName: string;
  discount: Fils; vat: Fils; vatPercent: string; discounted: (t: LineType) => boolean;
}): ProformaRowOut[] {
  const { lines, discount, vat } = input;
  let reach = lines.map((l) => (input.discounted(l.type) ? l.amount : 0));
  if (discount > 0 && reach.every((w) => w === 0)) reach = lines.map((l) => l.amount);
  const discounts = allocate(discount, reach);
  const subtotals = lines.map((l, i) => l.amount - discounts[i]);
  const vats = allocate(vat, subtotals);
  return lines.map((l, i) => ({
    description: l.type === "plan" ? `${input.productName} · ${l.name}` : l.name,
    detail: `${DETAIL[l.type]}${l.type === "fee" ? "" : `, billed ${input.interval === "year" ? "yearly" : "monthly"}`}`,
    quantity: l.quantity, uom: UOM[l.type](input.interval),
    unitPrice: fromFils(l.unit), gross: fromFils(l.amount),
    discountPercent: pct(discounts[i], l.amount), discount: fromFils(discounts[i]), subtotal: fromFils(subtotals[i]),
    vatPercent: input.vatPercent, vat: fromFils(vats[i]), total: fromFils(subtotals[i] + vats[i]),
  }));
}
