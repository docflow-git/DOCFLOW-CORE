import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import type { AuthUser } from "../../auth/auth.types";
import { StripeService } from "../../stripe/stripe.service";
import { auditStaff } from "../audit";
import { conflict, notFound } from "../billing-errors";
import { BillingSettingsService } from "../billing-settings.service";
import { toFils } from "../pricing/money";
import { FulfilmentService } from "./fulfilment.service";

/**
 * Refunds. Paid history is never deleted: the transaction becomes 'refunded', a credit note is numbered, the coupon use is reversed
 * (it no longer counts toward the limit), wallet credit the order spent returns to the wallet, and rewards it earned are reversed.
 * A card refund goes back through Stripe first; a bank-transfer refund is paid by finance outside Core and recorded here.
 */
@Injectable()
export class RefundService {
  constructor(private readonly ds: DataSource, private readonly stripe: StripeService, private readonly fulfilment: FulfilmentService, private readonly settings: BillingSettingsService) {}

  list(status?: string) {
    return this.ds.query(
      `SELECT o.id, o.public_ref AS reference, o.status, o.payment_method AS "paymentMethod", o.total, o.due_now AS "dueNow", o.paid_at AS "paidAt", o.created_at AS "createdAt", g.name AS organisation
         FROM orders o JOIN organisations g ON g.id = o.org_id WHERE ($1::text IS NULL OR o.status = $1) ORDER BY o.created_at DESC LIMIT 200`, [status ?? null]);
  }

  /** Everything finance needs to decide on a refund: lines, coupon, payments, credit notes and the order's audit trail. */
  async detail(orderId: string) {
    const [o] = await this.ds.query(
      `SELECT o.id, o.public_ref AS reference, o.status, o.payment_method AS "paymentMethod", o.currency, o.vat_rate AS "vatRate", o.subtotal, o.discount_total AS "discountTotal", o.vat_total AS "vatTotal", o.total,
              o.wallet_applied AS "walletApplied", o.due_now AS "dueNow", o.paid_at AS "paidAt", o.created_at AS "createdAt", o.expires_at AS "expiresAt", o.org_id AS "orgId", g.name AS organisation,
              c.name AS "couponName", cc.code AS "couponCode"
         FROM orders o JOIN organisations g ON g.id = o.org_id LEFT JOIN coupons c ON c.id = o.coupon_id LEFT JOIN coupon_codes cc ON cc.id = o.coupon_code_id WHERE o.id = $1`, [/^[0-9a-f-]{36}$/i.test(orderId) ? orderId : "00000000-0000-0000-0000-000000000000"]);
    if (!o) throw notFound("Order not found");
    const items = await this.ds.query(
      `SELECT oi.id, oi.product_code AS "productCode", p.name AS "planName", oi.billing_interval AS "interval", oi.kind, oi.subtotal, oi.discount, oi.net, oi.vat, oi.total, oi.wallet_applied AS "walletApplied",
              oi.charge_amount AS "chargeAmount", oi.payment_status AS "status", oi.failure_reason AS "failureReason", oi.fulfilled_at AS "fulfilledAt"
         FROM order_items oi LEFT JOIN plans p ON p.id = oi.plan_id WHERE oi.order_id = $1 ORDER BY oi.position, oi.id`, [o.id]);
    const transactions = await this.ds.query(`SELECT id, status, kind, amount_paid AS "amountPaid", refunded_amount AS "refundedAmount", core_invoice_number AS "invoiceNumber", payment_method AS "paymentMethod", paid_at AS "paidAt" FROM transactions WHERE order_id = $1 ORDER BY created_at`, [o.id]);
    const creditNotes = await this.ds.query(`SELECT number, amount, vat_amount AS "vatAmount", reason, created_at AS "createdAt" FROM credit_notes WHERE order_id = $1 ORDER BY created_at`, [o.id]);
    const audit = await this.ds.query(`SELECT action, actor_type AS "actorType", occurred_at AS "createdAt", reason FROM audit_log WHERE target_type = 'order' AND target_id = $1 ORDER BY seq`, [o.id]);
    return { ...o, items, transactions, creditNotes, audit };
  }

  async refund(actor: AuthUser, orderId: string, reason: string) {
    const [o] = await this.ds.query(`SELECT id, status, payment_method FROM orders WHERE id = $1`, [orderId]);
    if (!o) throw notFound("Order not found");
    if (o.status === "refunded") return { status: "refunded", duplicate: true };
    if (!["paid", "partially_paid"].includes(o.status)) throw conflict("ORDER_NOT_REFUNDABLE", "Only a paid order can be refunded.");

    const txs = await this.ds.query(`SELECT id, stripe_invoice_id, stripe_subscription_id, amount_paid FROM transactions WHERE order_id = $1 AND status = 'paid'`, [orderId]);
    for (const t of txs) {
      if (t.stripe_invoice_id && toFils(t.amount_paid) > 0) {
        const payments = await this.stripe.client.invoicePayments.list({ invoice: t.stripe_invoice_id, limit: 5 });
        const pi = payments.data.map((p) => p.payment.payment_intent).find(Boolean);
        const piId = typeof pi === "string" ? pi : (pi as { id?: string } | undefined)?.id;
        if (piId) await this.stripe.client.refunds.create({ payment_intent: piId, amount: toFils(t.amount_paid), metadata: { orderId } }, { idempotencyKey: `refund:${t.id}` });
      }
      if (t.stripe_subscription_id) await this.stripe.client.subscriptions.cancel(t.stripe_subscription_id).catch((e: { code?: string }) => { if (e.code !== "resource_missing") throw e; });
    }
    const result = await this.ds.transaction(async (m) => {
      const r = await this.fulfilment.applyRefund(m, orderId, { actor: actor.id, reason, creditNoteNumber: () => this.settings.nextNumber(m, "credit_note") });
      await auditStaff(m, actor, "order.refunded", "order", orderId, { metadata: { creditNotes: r.creditNotes }, reason });
      return r;
    });
    return { status: "refunded", duplicate: false, creditNotes: result.creditNotes };
  }
}
