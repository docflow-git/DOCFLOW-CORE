import { Injectable } from "@nestjs/common";
import type Stripe from "stripe";
import type { EntityManager } from "typeorm";
import { firstRow } from "../../common/utils/db";
import { fromMinorUnits } from "../../common/utils/money";
import type { TransactionStatus } from "./transaction.entity";
import { TransactionsRepository, type TransactionInput } from "./transactions.repository";

/** The invoice events that become a transaction, and the status each one means. (Refund events are deliberately not handled.) */
export const STATUS_BY_EVENT = {
  "invoice.finalized": "open",
  "invoice.paid": "paid",
  "invoice.payment_failed": "failed",
  "invoice.voided": "void",
} as const satisfies Record<string, TransactionStatus>;
export type RecordableEvent = keyof typeof STATUS_BY_EVENT;
export const isRecordable = (type: string): type is RecordableEvent => type in STATUS_BY_EVENT;

const idOf = (v: unknown): string | null => (typeof v === "string" ? v : v && typeof v === "object" && "id" in v ? String((v as { id: unknown }).id) : null);
const date = (unix?: number | null) => (unix ? new Date(unix * 1000) : null);

/** The Stripe subscription an invoice belongs to, or null for an invoice that is not for a subscription. */
export function subscriptionIdOf(invoice: Stripe.Invoice): string | null {
  const raw = invoice as unknown as Record<string, any>;
  return idOf(raw.parent?.subscription_details?.subscription ?? raw.subscription);
}

/** Stripe invoice -> the money columns of a transaction. Pure: easy to test. */
export function mapInvoice(invoice: Stripe.Invoice, status: TransactionStatus) {
  const raw = invoice as unknown as Record<string, any>;
  const taxMinor = Array.isArray(raw.total_taxes) ? raw.total_taxes.reduce((sum: number, t: { amount?: number }) => sum + (t.amount ?? 0), 0) : 0;
  const period = (invoice.lines?.data?.[0] as unknown as { period?: { start?: number; end?: number } } | undefined)?.period;
  return {
    stripeInvoiceId: invoice.id as string,
    invoiceNumber: invoice.number ?? null,
    status,
    billingReason: invoice.billing_reason ?? null,
    currency: invoice.currency.toUpperCase(),
    amountDue: fromMinorUnits(invoice.amount_due ?? 0),
    amountPaid: fromMinorUnits(invoice.amount_paid ?? 0),
    taxAmount: fromMinorUnits(taxMinor),
    attemptCount: invoice.attempt_count ?? 0,
    failureReason: status === "failed" ? (raw.last_finalization_error?.message ?? null) : null,
    periodStart: date(period?.start),
    periodEnd: date(period?.end),
    issuedAt: date(invoice.created) as Date,
    paidAt: status === "paid" ? date(invoice.status_transitions?.paid_at ?? invoice.created) : null,
    hostedInvoiceUrl: invoice.hosted_invoice_url ?? null,
    invoicePdfUrl: invoice.invoice_pdf ?? null,
  };
}

/**
 * Writes the transaction for a subscription invoice. Called by the Stripe webhook INSIDE its transaction, so the row is
 * saved or lost together with the subscription change; a replayed event updates the same row.
 */
@Injectable()
export class TransactionRecorderService {
  constructor(private readonly repo: TransactionsRepository) {}

  /**
   * Returns true when the row was written, false when the invoice is not a subscription invoice or an older event was skipped.
   * `receiptUrl` is Stripe's receipt page for a paid invoice (the caller looks it up); null leaves an existing one in place.
   */
  async record(m: EntityManager, invoice: Stripe.Invoice, eventType: RecordableEvent, eventCreated: number, receiptUrl: string | null = null): Promise<boolean> {
    const stripeSubscriptionId = subscriptionIdOf(invoice);
    if (!stripeSubscriptionId || !invoice.id) return false;

    const sub = firstRow<{ id: string; org_id: string; product_code: string; plan_name: string }>(
      await m.query(
        `SELECT s.id, s.org_id, s.product_code, p.name AS plan_name
           FROM subscriptions s JOIN plans p ON p.id = s.plan_id WHERE s.stripe_subscription_id = $1`,
        [stripeSubscriptionId],
      ),
    );
    // Stripe can be faster than our own insert at checkout: failing here makes the event retry.
    if (!sub) throw new Error(`Subscription ${stripeSubscriptionId} is not in the database yet`);

    const input: TransactionInput = {
      ...mapInvoice(invoice, STATUS_BY_EVENT[eventType]),
      orgId: sub.org_id,
      subscriptionId: sub.id,
      stripeSubscriptionId,
      productCode: sub.product_code,
      planName: sub.plan_name,
      receiptUrl: eventType === "invoice.paid" ? receiptUrl : null,
      eventCreated,
    };
    return this.repo.upsert(m, input);
  }
}
