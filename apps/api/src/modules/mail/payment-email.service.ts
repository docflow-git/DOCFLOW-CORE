import { Injectable } from "@nestjs/common";
import type Stripe from "stripe";
import type { EntityManager } from "typeorm";
import { firstRow } from "../../common/utils/db";
import { fromMinorUnits } from "../../common/utils/money";
import type { PaymentSuccessData } from "./templates/payment-success";

const idOf = (v: unknown): string | null => (typeof v === "string" ? v : v && typeof v === "object" && "id" in v ? String((v as { id: unknown }).id) : null);

export { fromMinorUnits }; // kept here for existing imports; the helper lives in common/utils/money

/**
 * Queues the "payment received" email (with the invoice) for a paid Stripe invoice.
 * Call it INSIDE the transaction that records the payment: the email row is saved or lost together with the payment,
 * and the unique dedupe_key means a replayed event never queues a second email. Sending happens later (EmailDispatcher).
 */
@Injectable()
export class PaymentEmailService {
  /** Returns true when an email was queued. */
  async queuePaymentSuccess(m: EntityManager, invoice: Stripe.Invoice): Promise<boolean> {
    if (!invoice.amount_paid || invoice.amount_paid <= 0) return false; // free trial / zero invoice: nothing was paid

    const raw = invoice as unknown as Record<string, any>;
    const stripeSubId = idOf(raw.parent?.subscription_details?.subscription ?? raw.subscription);
    if (!stripeSubId) return false; // not a subscription invoice

    const row = firstRow<{
      id: string; org_id: string; billing_interval: string; first_name: string | null; last_name: string | null;
      email: string | null; billing_email: string; plan_name: string; product_name: string | null; product_code: string; current_period_end: Date | null;
    }>(
      await m.query(
        `SELECT s.id, s.org_id, s.billing_interval, s.product_code, s.current_period_end,
                u.email, u.first_name, u.last_name, o.billing_email, p.name AS plan_name, pr.name AS product_name
           FROM subscriptions s
           JOIN organisations o ON o.id = s.org_id
           JOIN plans p ON p.id = s.plan_id
           LEFT JOIN users u ON u.id = s.created_by
           LEFT JOIN products pr ON pr.code = s.product_code
          WHERE s.stripe_subscription_id = $1`,
        [stripeSubId],
      ),
    );
    // Stripe can be faster than our own insert at checkout: failing here makes the event retry.
    if (!row) throw new Error(`Subscription ${stripeSubId} is not in the database yet`);

    const to = row.email ?? row.billing_email;
    const line = invoice.lines?.data?.[0] as unknown as { period?: { end?: number } } | undefined;
    const periodEnd = line?.period?.end ?? null;
    const paidAt = invoice.status_transitions?.paid_at ?? invoice.created;

    const data: PaymentSuccessData = {
      customerName: [row.first_name, row.last_name].filter(Boolean).join(" ") || to.split("@")[0]!,
      productName: row.product_name ?? row.product_code,
      planName: row.plan_name,
      amount: fromMinorUnits(invoice.amount_paid),
      currency: invoice.currency.toUpperCase(),
      billingInterval: row.billing_interval,
      invoiceNumber: invoice.number ?? invoice.id!,
      paidAt: new Date(paidAt * 1000).toISOString(),
      renewsAt: periodEnd ? new Date(periodEnd * 1000).toISOString() : row.current_period_end ? new Date(row.current_period_end).toISOString() : null,
      hostedInvoiceUrl: invoice.hosted_invoice_url ?? null,
      invoicePdfUrl: invoice.invoice_pdf ?? null,
    };

    const inserted = await m.query(
      `INSERT INTO email_outbox (dedupe_key, kind, to_email, org_id, subscription_id, payload)
       VALUES ($1,'payment_success',$2,$3,$4,$5::jsonb)
       ON CONFLICT (dedupe_key) DO NOTHING RETURNING id`,
      [`payment_success:${invoice.id}`, to, row.org_id, row.id, JSON.stringify(data)],
    );
    return inserted.length > 0;
  }
}
