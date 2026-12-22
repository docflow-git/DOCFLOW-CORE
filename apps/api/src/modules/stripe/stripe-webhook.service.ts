import { BadRequestException, Injectable, InternalServerErrorException, Logger, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type Stripe from "stripe";
import { DataSource, EntityManager } from "typeorm";
import { firstRow } from "../../common/utils/db";
import { PaymentEmailService } from "../mail/payment-email.service";
import { FulfilmentService } from "../billing/orders/fulfilment.service";
import { isRecordable, TransactionRecorderService } from "../transactions/transaction-recorder.service";
import { StripeQueueService } from "./stripe-queue.service";
import { StripeReceiptService } from "./stripe-receipt.service";
import { StripeService } from "./stripe.service";
import { SubscriptionSyncService, type SyncOutcome } from "./subscription-sync.service";

type Outcome = SyncOutcome | "skipped";
const idOf = (v: unknown): string | null => (typeof v === "string" ? v : v && typeof v === "object" && "id" in v ? String((v as { id: unknown }).id) : null);

/** Ids we index stripe_events by, taken from whichever object the event carries. */
function extractIds(event: Stripe.Event): { customerId: string | null; subscriptionId: string | null } {
  const obj = event.data.object as unknown as Record<string, any>;
  const customerId = idOf(obj.customer);
  const subscriptionId = event.type.startsWith("customer.subscription.")
    ? (obj.id as string)
    : idOf(obj.parent?.subscription_details?.subscription ?? obj.subscription);
  return { customerId, subscriptionId };
}

/**
 * Stripe -> DocFlow. Every event is written to `stripe_events` first (once per evt_ id, so a repeat delivery is a no-op),
 * then applied to `subscriptions` in one transaction together with the audit_log row and, when a product must be told,
 * the outbox_events row.
 * A failure is saved on the event (status 'failed') and the event is queued for automatic retries (BullMQ: 5 tries, exponential
 * backoff). Stripe gets 200 because the event is safe in our database; if it cannot even be queued (Redis down) Stripe gets 500
 * and sends it again. Failed events can also be retried from Admin.
 */
@Injectable()
export class StripeWebhookService {
  private readonly log = new Logger("StripeWebhook");
  private readonly rejectTestEvents: boolean;

  constructor(
    private readonly ds: DataSource,
    private readonly stripe: StripeService,
    config: ConfigService,
    private readonly sync: SubscriptionSyncService,
    private readonly queue: StripeQueueService,
    private readonly paymentEmails: PaymentEmailService,
    private readonly transactions: TransactionRecorderService,
    private readonly receipts: StripeReceiptService,
    private readonly fulfilment: FulfilmentService,
  ) {
    // Production only takes live events, unless STRIPE_ACCEPT_TEST_EVENTS=true: for testing production with Stripe test
    // keys. Turn it off (and use live keys) before real customers pay.
    const acceptTest = String(config.get("STRIPE_ACCEPT_TEST_EVENTS") ?? "").toLowerCase() === "true";
    this.rejectTestEvents = config.get<boolean>("app.isProduction") === true && !acceptTest;
    if (acceptTest && config.get<boolean>("app.isProduction") === true) this.log.warn("STRIPE_ACCEPT_TEST_EVENTS is on: Stripe test events are accepted in production");
  }

  async handle(rawBody: Buffer, signature: string) {
    if (!this.stripe.webhookSecret) throw new ServiceUnavailableException("Webhook is not configured");

    let event: Stripe.Event;
    try {
      event = this.stripe.client.webhooks.constructEvent(rawBody, signature, this.stripe.webhookSecret);
    } catch {
      throw new BadRequestException("Invalid Stripe signature");
    }
    if (this.rejectTestEvents && !event.livemode) throw new BadRequestException("Test events are not accepted in production");

    const { customerId, subscriptionId } = extractIds(event);
    const inserted = await this.ds.query(
      `INSERT INTO stripe_events
         (stripe_event_id, type, api_version, livemode, stripe_created_at, stripe_customer_id, stripe_subscription_id, org_id, payload)
       VALUES ($1,$2,$3,$4,to_timestamp($5::double precision),$6::text,$7,(SELECT id FROM organisations WHERE stripe_customer_id = $6::text),$8::jsonb)
       ON CONFLICT (stripe_event_id) DO NOTHING RETURNING stripe_event_id`,
      [event.id, event.type, event.api_version ?? null, event.livemode, event.created, customerId, subscriptionId, JSON.stringify(event)],
    );

    if (!inserted.length) {
      const [seen] = await this.ds.query(`SELECT status FROM stripe_events WHERE stripe_event_id = $1`, [event.id]);
      if (seen && (seen.status === "processed" || seen.status === "ignored")) return { received: true, duplicate: true };
      // 'received' or 'failed': an earlier attempt did not finish, so run it again.
    }

    try {
      const outcome = await this.run(event, subscriptionId);
      return { received: true, status: outcome };
    } catch (e) {
      await this.recordFailure(event.id, e);
      try {
        await this.queue.enqueueRetry(event.id);
      } catch (queueError) {
        this.log.error(`${event.id} could not be queued for retry: ${queueError instanceof Error ? queueError.message : queueError}`);
        throw new InternalServerErrorException("Event processing failed"); // Stripe will send it again
      }
      return { received: true, status: "retry_scheduled" };
    }
  }

  /**
   * Applies a stored event again (queue worker, Admin "Retry"). Does nothing for an event that is already done.
   * Throws when it fails again (the failure is saved on the event), which is what makes BullMQ try later.
   */
  async processStored(eventId: string): Promise<Outcome> {
    const [row] = await this.ds.query(`SELECT payload, status, stripe_subscription_id FROM stripe_events WHERE stripe_event_id = $1`, [eventId]);
    if (!row) throw new NotFoundException("Stripe event not found");
    if (row.status === "processed" || row.status === "ignored") return "skipped";
    try {
      return await this.run(row.payload as Stripe.Event, row.stripe_subscription_id);
    } catch (e) {
      await this.recordFailure(eventId, e);
      throw e;
    }
  }

  /** Admin "Retry": one attempt now, so the person sees the result. If it fails again the automatic retries take over. */
  async retryNow(eventId: string): Promise<{ status: Outcome | "failed"; error?: string }> {
    try {
      return { status: await this.processStored(eventId) };
    } catch (e) {
      if (e instanceof NotFoundException) throw e;
      await this.queue.enqueueRetry(eventId).catch((qe) => this.log.error(`${eventId} could not be queued: ${qe instanceof Error ? qe.message : qe}`));
      return { status: "failed", error: e instanceof Error ? e.message : String(e) };
    }
  }

  private async recordFailure(eventId: string, e: unknown): Promise<void> {
    const message = e instanceof Error ? e.message : String(e);
    this.log.error(`${eventId} failed: ${message}`);
    await this.ds
      .query(
        `UPDATE stripe_events SET status='failed', processed_at=NULL, attempts = attempts + 1, error=$2
          WHERE stripe_event_id=$1 AND status NOT IN ('processed','ignored')`,
        [eventId, message.slice(0, 500)],
      )
      .catch(() => undefined);
  }

  /** One transaction: lock the event row (two workers never apply it twice), apply it, mark it done. */
  private run(event: Stripe.Event, subscriptionId: string | null): Promise<Outcome> {
    return this.ds.transaction(async (m) => {
      const locked = firstRow<{ status: string }>(await m.query(`SELECT status FROM stripe_events WHERE stripe_event_id = $1 FOR UPDATE`, [event.id]));
      if (locked && (locked.status === "processed" || locked.status === "ignored")) return "skipped";

      const result = await this.apply(m, event, subscriptionId);
      await m.query(
        `UPDATE stripe_events SET status=$2, processed_at=now(), error=NULL,
                org_id = COALESCE(org_id, (SELECT org_id FROM subscriptions WHERE stripe_subscription_id = $3))
          WHERE stripe_event_id=$1`,
        [event.id, result, subscriptionId],
      );
      return result;
    });
  }

  private async apply(m: EntityManager, event: Stripe.Event, subscriptionId: string | null): Promise<SyncOutcome> {
    const source = { id: event.id, type: event.type, actor: "stripe" as const, created: event.created };
    switch (event.type) {
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
        return this.sync.sync(m, event.data.object as Stripe.Subscription, source);

      case "invoice.paid":
      case "invoice.payment_failed":
      case "invoice.payment_action_required": {
        if (!subscriptionId) return "ignored";
        const invoice = event.data.object as Stripe.Invoice;
        // The first invoice of an order line: Core checks that it is really paid and equals Core's own amount BEFORE the
        // subscription is synced, so a product never opens on an invoice Core has not verified.
        const receiptUrl = event.type === "invoice.paid" ? await this.receipts.urlFor(invoice.id) : null;
        let order: Awaited<ReturnType<FulfilmentService["onCardInvoicePaid"]>> = "not_order";
        if (event.type === "invoice.paid") order = await this.fulfilment.onCardInvoicePaid(m, invoice, event.created, receiptUrl);
        else await this.fulfilment.onCardInvoiceFailed(m, invoice, (invoice as unknown as { last_finalization_error?: { message?: string } }).last_finalization_error?.message ?? null, event.type === "invoice.payment_action_required");

        // The subscription's own status is the source of truth: read it fresh instead of guessing from the invoice.
        const sub = await this.stripe.client.subscriptions.retrieve(subscriptionId);
        const outcome = await this.sync.sync(m, sub, source);
        if (event.type === "invoice.payment_failed") {
          const row = firstRow<{ id: string; org_id: string }>(await m.query(`SELECT id, org_id FROM subscriptions WHERE stripe_subscription_id=$1`, [subscriptionId]));
          if (row) await this.sync.audit(m, source, row, "subscription.payment_failed", {}, { invoiceId: invoice.id });
        }
        // A paid renewal / old-style invoice: queue the "payment received" email. An order's first invoice is covered by ONE order confirmation instead.
        if (event.type === "invoice.paid" && order === "not_order") await this.paymentEmails.queuePaymentSuccess(m, invoice);
        // The invoice's money record (paid / failed), for Admin > Transactions.
        if (event.type !== "invoice.payment_action_required") await this.transactions.record(m, invoice, event.type as "invoice.paid" | "invoice.payment_failed", event.created, receiptUrl);
        return outcome;
      }

      // An invoice that is issued (open) or cancelled (void) changes no subscription, but it is a transaction.
      case "invoice.finalized":
      case "invoice.voided":
        return isRecordable(event.type) && (await this.transactions.record(m, event.data.object as Stripe.Invoice, event.type, event.created)) ? "processed" : "ignored";

      default:
        return "ignored";
    }
  }
}
