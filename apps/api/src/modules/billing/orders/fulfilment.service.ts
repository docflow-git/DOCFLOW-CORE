import { Injectable, Logger } from "@nestjs/common";
import type Stripe from "stripe";
import { EntityManager } from "typeorm";
import { firstRow } from "../../../common/utils/db";
import { ownerGetsProduct } from "../../members/member-store";
import { writeOutboxEvent } from "../../outbox/outbox-writer";
import { TransactionRecorderService } from "../../transactions/transaction-recorder.service";
import { auditAuto } from "../audit";
import { conflict } from "../billing-errors";
import { myDocflowLink, queueNotice, ownerEmail } from "../billing-mail";
import { BillingSettingsService } from "../billing-settings.service";
import { CouponsService } from "../coupons/coupons.service";
import { fromFils, toFils } from "../pricing/money";
import { WalletService } from "../wallet/wallet.service";

export type ItemRow = {
  id: string; order_id: string; product_code: string; plan_id: string; billing_interval: "month" | "year"; kind: string; lines: any;
  subtotal: string; discount: string; net: string; vat: string; total: string; wallet_applied: string; charge_amount: string;
  payment_status: string; subscription_id: string | null; stripe_subscription_id: string | null;
};
type OrderRow = { id: string; org_id: string; user_id: string; payment_method: string; status: string; public_ref: string; discount_total: string; total: string; coupon_id: string | null };

/** A hook run inside the transaction in which an order becomes paid (referral and cashback rewards register here). */
export type OrderPaidHook = (m: EntityManager, orderId: string) => Promise<void>;
export type RefundHook = (m: EntityManager, orderId: string, transactionIds: string[]) => Promise<void>;

/** Month and year arithmetic on UTC dates that keeps the day of month where it can (31 Jan + 1 month = 28/29 Feb). */
export function addInterval(from: Date, interval: "month" | "year", count = 1): Date {
  const d = new Date(from.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  if (interval === "month") d.setUTCMonth(d.getUTCMonth() + count); else d.setUTCFullYear(d.getUTCFullYear() + count);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

const idOf = (v: unknown): string | null => (typeof v === "string" ? v : v && typeof v === "object" && "id" in v ? String((v as { id: unknown }).id) : null);

/**
 * Turns confirmed payment into access. This is the only place that marks an order line paid.
 *  - card: a paid Stripe invoice whose amount equals Core's amount for that line
 *  - bank transfer: a finance approval (Core issues the invoice, no Stripe object exists)
 *  - none: the order is free for good (100% off every invoice)
 * Everything is idempotent: a second call for the same line does nothing.
 */
export type ChangePaidHook = (m: EntityManager, item: ItemRow, proformaId: string | null) => Promise<void>;

@Injectable()
export class FulfilmentService {
  private readonly log = new Logger("Fulfilment");
  private readonly paidHooks: OrderPaidHook[] = [];
  private readonly refundHooks: RefundHook[] = [];

  constructor(
    private readonly wallet: WalletService, private readonly coupons: CouponsService, private readonly settings: BillingSettingsService,
    private readonly transactions: TransactionRecorderService,
  ) {}

  onOrderPaid(h: OrderPaidHook) { this.paidHooks.push(h); }
  onRefund(h: RefundHook) { this.refundHooks.push(h); }
  /** A bank-transfer plan or add-on change was approved: apply it to the live subscription (it must not restart the period like a new order does). */
  onChangePaid(h: ChangePaidHook) { this.changeHook = h; }
  private changeHook?: ChangePaidHook;

  // ---------- Card: Stripe invoice events ----------

  /**
   * A subscription's FIRST invoice is paid in Stripe. Activates the line only when the invoice is really paid and its amount
   * equals what Core charged for that line (amount_due after the wallet credit). Anything else leaves the product closed.
   * Returns "paid", "mismatch", "not_order" (a renewal or an old-style subscription) or "pending".
   */
  async onCardInvoicePaid(m: EntityManager, invoice: Stripe.Invoice, eventCreated: number, receiptUrl: string | null = null): Promise<"paid" | "mismatch" | "not_order" | "pending"> {
    const raw = invoice as unknown as Record<string, any>;
    const stripeSubId = idOf(raw.parent?.subscription_details?.subscription ?? raw.subscription);
    if (!stripeSubId || invoice.billing_reason !== "subscription_create") return "not_order";
    const item = await this.itemByStripeSub(m, stripeSubId);
    if (!item) return "not_order";
    if (item.payment_status === "paid") return "paid";
    if (item.payment_status === "cancelled" || item.payment_status === "refunded") return "pending";
    if (invoice.status !== "paid" || (invoice.amount_remaining ?? 0) !== 0) return "pending";

    const [ctx] = await m.query(`SELECT o.stripe_customer_id FROM orders ord JOIN organisations o ON o.id = ord.org_id WHERE ord.id = $1`, [item.order_id]);
    const invoiceCustomer = idOf((invoice as unknown as { customer?: unknown }).customer);
    if (!ctx?.stripe_customer_id || invoiceCustomer !== ctx.stripe_customer_id || (invoice.currency ?? "").toLowerCase() !== "aed") {
      await m.query(`UPDATE order_items SET payment_status = 'failed', failure_reason = 'INVOICE_MISMATCH' WHERE id = $1 AND payment_status <> 'paid'`, [item.id]);
      await auditAuto(m, "system", "fulfilment", "order.invoice_mismatch", "order", item.order_id, { metadata: { orderItemId: item.id, invoiceId: invoice.id } });
      await this.syncOrderStatus(m, item.order_id);
      return "mismatch";
    }
    const expected = toFils(item.charge_amount);
    if ((invoice.amount_due ?? -1) !== expected) {
      await m.query(`UPDATE order_items SET payment_status = 'failed', failure_reason = 'AMOUNT_MISMATCH' WHERE id = $1 AND payment_status <> 'paid'`, [item.id]);
      await auditAuto(m, "system", "fulfilment", "order.amount_mismatch", "order", item.order_id, {
        metadata: { orderItemId: item.id, invoiceId: invoice.id, stripeAmount: invoice.amount_due, coreAmount: expected },
      });
      this.log.error(`Invoice ${invoice.id} amount ${invoice.amount_due} differs from Core ${expected} for item ${item.id}: product not activated`);
      await this.syncOrderStatus(m, item.order_id);
      return "mismatch";
    }
    await this.transactions.record(m, invoice, "invoice.paid", eventCreated, receiptUrl);
    const [tx] = await m.query(`SELECT id FROM transactions WHERE stripe_invoice_id = $1`, [invoice.id]);
    if (tx) {
      await m.query(
        `UPDATE transactions SET order_id = $2, order_item_id = $3, net_amount = $4, discount_amount = $5, wallet_amount = $6, kind = 'invoice' WHERE id = $1`,
        [tx.id, item.order_id, item.id, item.net, item.discount, item.wallet_applied],
      );
    }
    await this.markPaid(m, item, "card");
    return "paid";
  }

  async onCardInvoiceFailed(m: EntityManager, invoice: Stripe.Invoice, reason: string | null, needsAction = false): Promise<void> {
    const raw = invoice as unknown as Record<string, any>;
    const stripeSubId = idOf(raw.parent?.subscription_details?.subscription ?? raw.subscription);
    if (!stripeSubId) return;
    const item = await this.itemByStripeSub(m, stripeSubId);
    if (!item || item.payment_status === "paid") return;
    await m.query(`UPDATE order_items SET payment_status = CASE WHEN $2 = 'failed' AND payment_status = 'requires_action' THEN payment_status ELSE $2 END, failure_reason = $3
                    WHERE id = $1 AND payment_status IN ('pending','processing','failed','requires_action')`,
      [item.id, needsAction ? "requires_action" : "failed", (reason ?? "Payment failed").slice(0, 200)]);
    await this.syncOrderStatus(m, item.order_id);
  }

  private async itemByStripeSub(m: EntityManager, stripeSubId: string): Promise<ItemRow | undefined> {
    return firstRow<ItemRow>(await m.query(`SELECT * FROM order_items WHERE stripe_subscription_id = $1 FOR UPDATE`, [stripeSubId]));
  }

  // ---------- Common: mark a line paid, move the order along ----------

  /** The line is paid. Spends its wallet share, opens the product (bank / none; card opens through the Stripe sync), and moves the order. */
  async markPaid(m: EntityManager, item: ItemRow, via: "card" | "bank" | "none", proformaId: string | null = null): Promise<void> {
    const updated = firstRow<{ id: string }>(await m.query(
      `UPDATE order_items SET payment_status = 'paid', fulfilled_at = now(), failure_reason = NULL
        WHERE id = $1 AND payment_status NOT IN ('paid','cancelled','refunded') RETURNING id`, [item.id]));
    if (!updated) return; // already paid (replay) or closed
    const order = firstRow<OrderRow>(await m.query(`SELECT * FROM orders WHERE id = $1`, [item.order_id])) as OrderRow;
    await this.wallet.spend(m, order.org_id, order.id, item.id, toFils(item.wallet_applied));

    if (via !== "card") {
      if (item.kind !== "new" && this.changeHook) await this.changeHook(m, item as never, proformaId);
      else await this.activateCoreSubscription(m, item, order, via, proformaId);
    } else if (item.subscription_id) {
      await m.query(`UPDATE subscriptions SET discount_invoices_left = GREATEST(discount_invoices_left - 1, 0) WHERE id = $1 AND discount_invoices_left IS NOT NULL`, [item.subscription_id]);
    }
    await auditAuto(m, "system", `order:${order.public_ref}`, "order.item_paid", "order", order.id, { orgId: order.org_id, metadata: { orderItemId: item.id, product: item.product_code, via } });
    await this.syncOrderStatus(m, order.id);
  }

  /** Recomputes the order status from its lines. When every line is paid: records the coupon use, closes the wallet hold, emails once. */
  async syncOrderStatus(m: EntityManager, orderId: string): Promise<void> {
    const order = firstRow<OrderRow>(await m.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]));
    if (!order || ["paid", "expired", "cancelled", "refunded"].includes(order.status)) return;
    const items = (await m.query(`SELECT * FROM order_items WHERE order_id = $1`, [orderId])) as ItemRow[];
    const paid = items.filter((i) => i.payment_status === "paid");

    if (paid.length === items.length && items.length > 0) {
      await m.query(`UPDATE orders SET status = 'paid', paid_at = now() WHERE id = $1`, [orderId]);
      await this.coupons.consume(m, orderId, toFils(order.discount_total));
      await this.wallet.closeReservation(m, orderId);
      for (const h of this.paidHooks) await h(m, orderId);
      await this.sendConfirmation(m, order, items);
      await auditAuto(m, "system", `order:${order.public_ref}`, "order.paid", "order", orderId, { orgId: order.org_id, metadata: { total: order.total } });
    } else if (paid.length > 0 && order.status !== "partially_paid") {
      await m.query(`UPDATE orders SET status = 'partially_paid' WHERE id = $1`, [orderId]);
    }
  }

  private async sendConfirmation(m: EntityManager, order: OrderRow, items: ItemRow[]) {
    const who = await ownerEmail(m, order.org_id);
    const names = (await m.query(`SELECT p.id, pr.name AS product, p.name AS plan FROM plans p JOIN products pr ON pr.code = p.product_code WHERE p.id = ANY($1::uuid[])`, [items.map((i) => i.plan_id)])) as { id: string; product: string; plan: string }[];
    const bank = order.payment_method === "bank_transfer";
    const rows: [string, string][] = [
      ...items.map((i): [string, string] => { const n = names.find((x) => x.id === i.plan_id); return [`${n?.product ?? i.product_code} (${n?.plan ?? "plan"})`, `AED ${i.total}`]; }),
      ["Order reference", order.public_ref], ["Paid by", bank ? "Bank transfer" : order.payment_method === "card" ? "Card" : "No payment needed"],
    ];
    const common = { tone: "success" as const, highlight: { label: "Order total", value: `AED ${order.total}`, note: "VAT included" }, rowsTitle: "Order summary", rows, ctaUrl: myDocflowLink("/products"), ctaLabel: "Open my products" };
    await queueNotice(m, {
      dedupeKey: `order_paid:${order.id}`, to: who.to, orgId: order.org_id,
      notice: bank ? {
        ...common, subject: "Your bank transfer is approved", heading: "Your bank transfer is approved",
        paragraphs: [`Hello ${who.name}, good news: our finance team confirmed your bank transfer.`, "Your plan is now active. You can open your products from My DocFlow right away."],
      } : {
        ...common, subject: "Your DocFlow order is confirmed", heading: "Thank you, your order is confirmed",
        paragraphs: [`Hello ${who.name}, we received your payment. Your products are now active and ready to use.`],
      },
    });
  }

  // ---------- Opening a product without Stripe (bank transfer, free for good) ----------

  async activateCoreSubscription(m: EntityManager, item: ItemRow, order: OrderRow, via: "bank" | "none", proformaId: string | null): Promise<void> {
    const now = new Date();
    const end = addInterval(now, item.billing_interval);
    const sub = firstRow<{ id: string; version: number; org_id: string; product_code: string; plan_id: string; features: object; quantity: number; status: string }>(await m.query(
      `UPDATE subscriptions SET status = 'active', current_period_start = $2, current_period_end = $3, billing_anchor = COALESCE(billing_anchor, $2),
              payment_method = $4, restricted_at = NULL, grace_until = NULL,
              discount_invoices_left = CASE WHEN discount_invoices_left IS NULL THEN NULL ELSE GREATEST(discount_invoices_left - 1, 0) END
        WHERE id = $1 RETURNING id, version, org_id, product_code, plan_id, features, quantity, status`,
      [item.subscription_id, now, end, via === "bank" ? "bank_transfer" : "none"]));
    if (!sub) throw new Error(`Order item ${item.id} has no subscription`);
    // a Core trial of the same product is closed by the paid subscription (same rule as the Stripe sync)
    await m.query(`UPDATE subscriptions SET status = 'canceled', canceled_at = now(), ended_at = now()
                    WHERE org_id = $1 AND product_code = $2 AND status = 'trialing' AND stripe_subscription_id IS NULL AND id <> $3`, [sub.org_id, sub.product_code, sub.id]);
    await ownerGetsProduct(m, sub.org_id, sub.product_code, { type: "system", id: `order:${order.public_ref}` });
    await auditAuto(m, "system", `order:${order.public_ref}`, "subscription.activated", "subscription", sub.id, { orgId: sub.org_id, changes: { status: ["incomplete", "active"] }, metadata: { via } });
    await writeOutboxEvent(m, {
      eventType: "subscription.activated", aggregateType: "subscription", aggregateId: sub.id, aggregateVersion: sub.version, orgId: sub.org_id, destination: sub.product_code,
      payload: { subscriptionId: sub.id, orgId: sub.org_id, productCode: sub.product_code, planId: sub.plan_id, status: "active", features: sub.features, quantity: sub.quantity, currentPeriodEnd: end, trialEnd: null },
    });

    const number = await this.settings.nextNumber(m, "tax_invoice");
    const [plan] = await m.query(`SELECT name FROM plans WHERE id = $1`, [item.plan_id]);
    await m.query(
      `INSERT INTO transactions (stripe_invoice_id, invoice_number, org_id, subscription_id, product_code, plan_name, status, billing_reason, currency, amount_due, amount_paid, tax_amount,
                                 period_start, period_end, issued_at, paid_at, last_event_at, payment_method, core_invoice_number, order_id, order_item_id, proforma_id, kind, net_amount, discount_amount, wallet_amount)
       VALUES (NULL,$1,$2,$3,$4,$5,'paid','subscription_create','AED',$6,$7,$8,$9,$10,now(),now(),now(),$11,$1,$12,$13,$14,'invoice',$15,$16,$17)`,
      [number, order.org_id, sub.id, item.product_code, plan.name, item.total, item.charge_amount, item.vat, now, end, via === "bank" ? "bank_transfer" : "none",
       order.id, item.id, proformaId, item.net, item.discount, item.wallet_applied],
    );
  }

  // ---------- Unpaid orders: release what they hold ----------

  /** Expired / cancelled without payment: coupon use and wallet credit go back, lines close, product subscriptions that never started end. */
  async closeUnpaid(m: EntityManager, orderId: string, status: "expired" | "cancelled", reason: string): Promise<boolean> {
    const order = firstRow<OrderRow>(await m.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]));
    if (!order || !["pending_payment", "awaiting_transfer"].includes(order.status)) return false;
    await m.query(`UPDATE orders SET status = $2 WHERE id = $1`, [orderId, status]);
    await m.query(`UPDATE order_items SET payment_status = 'cancelled' WHERE order_id = $1 AND payment_status <> 'paid'`, [orderId]);
    await m.query(`UPDATE subscriptions SET status = 'incomplete_expired', ended_at = now() WHERE order_item_id IN (SELECT id FROM order_items WHERE order_id = $1) AND status = 'incomplete'`, [orderId]);
    await this.coupons.release(m, orderId);
    await this.wallet.release(m, orderId);
    await auditAuto(m, "system", `order:${order.public_ref}`, `order.${status}`, "order", orderId, { orgId: order.org_id, metadata: { reason } });
    return true;
  }

  // ---------- Refunds: history stays, effects reverse ----------

  /** Reverses the effects of a refund inside the caller's transaction. The Stripe refund (card) is done by the caller first. */
  async applyRefund(m: EntityManager, orderId: string, o: { actor: string; reason: string; creditNoteNumber: () => Promise<string> }): Promise<{ transactionIds: string[]; creditNotes: string[] }> {
    const order = firstRow<OrderRow>(await m.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [orderId]));
    if (!order || !["paid", "partially_paid"].includes(order.status)) throw conflict("ORDER_NOT_REFUNDABLE", "Only a paid order can be refunded (it may already have been refunded).");
    const txs = await m.query(`SELECT * FROM transactions WHERE order_id = $1 AND status = 'paid' FOR UPDATE`, [orderId]);
    const ids: string[] = []; const notes: string[] = [];
    for (const t of txs) {
      const paid = toFils(t.amount_paid) + toFils(t.wallet_amount);
      const number = await o.creditNoteNumber();
      await m.query(`INSERT INTO credit_notes (number, transaction_id, order_id, amount, vat_amount, reason, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [number, t.id, orderId, fromFils(Math.max(paid, 1)), t.tax_amount, o.reason, o.actor]);
      await m.query(`UPDATE transactions SET status = 'refunded', refunded_amount = $2 WHERE id = $1`, [t.id, fromFils(paid)]);
      if (t.subscription_id) {
        await m.query(`UPDATE subscriptions SET status = 'canceled', canceled_at = now(), ended_at = now(), cancel_at_period_end = false WHERE id = $1 AND status <> 'canceled'`, [t.subscription_id]);
      }
      if (t.order_item_id) {
        await m.query(`UPDATE order_items SET payment_status = 'refunded' WHERE id = $1`, [t.order_item_id]);
        await this.wallet.restoreForItem(m, order.org_id, orderId, t.order_item_id);
      }
      ids.push(t.id); notes.push(number);
    }
    await this.coupons.reverse(m, orderId, o.reason);
    for (const h of this.refundHooks) await h(m, orderId, ids);
    await m.query(`UPDATE orders SET status = 'refunded' WHERE id = $1`, [orderId]);
    await auditAuto(m, "system", o.actor, "order.refund_applied", "order", orderId, { orgId: order.org_id, metadata: { reason: o.reason, creditNotes: notes } });
    return { transactionIds: ids, creditNotes: notes };
  }
}
