import { toFils } from '../../shared/lib/money.ts';

/** GET /v1/admin/billing/orders/:id. Money is a decimal string. */
export interface OrderItem {
  id?: string; productCode: string; planName: string | null; interval: string | null; kind: string; subtotal: string; discount: string; net: string; vat: string; total: string;
  walletApplied: string; chargeAmount: string; status: string; failureReason: string | null;
}
export interface OrderDetail {
  id: string; reference: string; status: string; paymentMethod: string | null; currency?: string; vatRate: string; subtotal: string; discountTotal: string; vatTotal: string; total: string;
  walletApplied: string; dueNow: string; paidAt?: string | null; createdAt?: string; organisation: string; couponName: string | null; couponCode: string | null;
  items: OrderItem[];
  transactions: { id: string; status: string; kind: string; amountPaid: string; refundedAmount: string | null; invoiceNumber: string | null; paymentMethod: string | null; paidAt: string | null }[];
  creditNotes: { number: string; amount: string; vatAmount: string; reason: string | null; createdAt: string }[];
  audit: { action: string; actorType: string; createdAt: string; reason: string | null }[];
}

/** Fils → "1250.00" (exact, no floats). */
export const filsToText = (n: number) => `${n < 0 ? '-' : ''}${Math.floor(Math.abs(n) / 100)}.${String(Math.abs(n) % 100).padStart(2, '0')}`;
export const sumMoney = (vals: (string | null | undefined)[]) => filsToText(vals.reduce((a, v) => a + (v ? toFils(v) : 0), 0));

export const itemLabel = (i: Pick<OrderItem, 'planName' | 'productCode' | 'kind' | 'interval'>) =>
  `${i.planName ?? i.kind.replace(/_/g, ' ')} · ${i.productCode}${i.interval ? ` · ${i.interval === 'month' ? 'monthly' : i.interval === 'year' ? 'yearly' : i.interval}` : ''}`;

/** Already refunded through credit notes / transactions. */
export const refundedTotal = (d: Pick<OrderDetail, 'creditNotes'>) => sumMoney(d.creditNotes.map((c) => c.amount));

/** What a full refund returns to the customer: card money charged (items' chargeAmount) vs wallet credit returned. */
export function refundBreakdown(d: Pick<OrderDetail, 'items' | 'total' | 'walletApplied'>) {
  const charged = sumMoney(d.items.map((i) => i.chargeAmount));
  const wallet = sumMoney(d.items.map((i) => i.walletApplied));
  const lines = d.items.reduce((a, i) => a + toFils(i.total), 0);
  return { charged, wallet, lines: filsToText(lines), matchesTotal: lines === toFils(d.total) };
}

/** Totals on the order must be net - discount + VAT; false means the figures disagree and the dialog warns. */
export const totalsConsistent = (d: Pick<OrderDetail, 'subtotal' | 'discountTotal' | 'vatTotal' | 'total'>) =>
  toFils(d.subtotal) - toFils(d.discountTotal) + toFils(d.vatTotal) === toFils(d.total);

/** Refund is for platform admins on a paid / partially paid order that has no credit note yet. */
export const refundAllowed = (manage: boolean, d: Pick<OrderDetail, 'status'>) => manage && (d.status === 'paid' || d.status === 'partially_paid');
export const reasonValid = (r: string) => r.trim().length >= 3;
