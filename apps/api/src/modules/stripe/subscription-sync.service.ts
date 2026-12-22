import { Injectable } from "@nestjs/common";
import type Stripe from "stripe";
import type { EntityManager } from "typeorm";
import { firstRow } from "../../common/utils/db";
import { accessStatus, isLiveAccess } from "../access/access-status";
import { ownerGetsProduct } from "../members/member-store";
import { writeOutboxEvent } from "../outbox/outbox-writer";
import type { SubscriptionStatus } from "../subscriptions/subscription.entity";

export type SyncOutcome = "processed" | "ignored";

/** Where a change comes from: a Stripe webhook event, or one of our own jobs (reconciliation). Stored in audit_log. */
export interface SyncSource {
  /** evt_... for a webhook, a job id for our own jobs. */
  id: string;
  /** Stripe event type, or "reconciliation". */
  type: string;
  actor: "stripe" | "system";
  /** Unix seconds. A change older than what the row already holds is ignored (webhooks can arrive out of order). */
  created: number;
}

const ts = (n?: number | null) => (n ? new Date(n * 1000) : null);
const live = (s: string) => s === "active" || s === "trialing";
/** Statuses covered by the one-live-row-per-org-and-product index (uq_sub_org_product_live). */
const holdsLiveSlot = (s: string) => ["trialing", "active", "past_due", "unpaid", "paused"].includes(s);

type SubRow = {
  id: string; org_id: string; product_code: string; plan_id: string; status: string;
  features: Record<string, unknown>; quantity: number; last_stripe_event_at: Date | null; order_item_id: string | null;
};

/**
 * Applies one Stripe subscription to our `subscriptions` row, and writes the audit_log row and (for activation and
 * cancellation) the outbox_events row that go with a status change. Used by the webhook and by the daily reconciliation,
 * so both behave the same.
 */
@Injectable()
export class SubscriptionSyncService {
  async sync(m: EntityManager, sub: Stripe.Subscription, source: SyncSource): Promise<SyncOutcome> {
    let row = firstRow<SubRow>(
      await m.query(
        `SELECT id, org_id, product_code, plan_id, status, features, quantity, last_stripe_event_at, order_item_id
           FROM subscriptions WHERE stripe_subscription_id = $1 FOR UPDATE`,
        [sub.id],
      ),
    );
    // Our own row may not carry the Stripe id yet (Core saves it right after Stripe answers): find it by the id we put in the metadata.
    const coreId = sub.metadata?.subscriptionId;
    if (!row && coreId && /^[0-9a-f-]{36}$/i.test(coreId)) {
      row = firstRow<SubRow>(await m.query(
        `UPDATE subscriptions SET stripe_subscription_id = $2 WHERE id = $1 AND stripe_subscription_id IS NULL AND payment_method = 'card'
            AND org_id IN (SELECT id FROM organisations WHERE stripe_customer_id = $3)
          RETURNING id, org_id, product_code, plan_id, status, features, quantity, last_stripe_event_at, order_item_id`,
        [coreId, sub.id, typeof sub.customer === "string" ? sub.customer : sub.customer?.id]));
    }
    // Stripe can be faster than our own insert at checkout. Throwing fails the event, and the retry queue tries it again.
    if (!row) throw new Error(`Subscription ${sub.id} is not in the database yet`);
    if (row.last_stripe_event_at && new Date(row.last_stripe_event_at).getTime() / 1000 > source.created) return "ignored"; // older than what we hold

    // An order line opens its product only after Core has verified the payment (FulfilmentService). Until then a live Stripe
    // status changes nothing here; the verified invoice triggers the sync again.
    if (row.order_item_id && holdsLiveSlot(sub.status)) {
      const [oi] = await m.query(`SELECT payment_status FROM order_items WHERE id = $1`, [row.order_item_id]);
      if (oi?.payment_status !== "paid") return "ignored";
    }

    const item = sub.items.data[0];
    const start = item?.current_period_start ?? null;
    const end = item?.current_period_end ?? null;
    const periodOk = !!start && !!end && end > start;
    const endedAt = sub.status === "canceled" ? ts(sub.ended_at) ?? new Date() : ts(sub.ended_at);

    // The paid subscription takes over from the organisation's Core trial (trialing, no Stripe id), if it has one. Closed in this
    // transaction and before the update below, which would otherwise break the one-live-row index. While the checkout is still
    // incomplete the trial is left alone, so an owner who abandons the checkout keeps it.
    if (holdsLiveSlot(sub.status) && !holdsLiveSlot(row.status)) {
      const [closed] = await m.query(
        `UPDATE subscriptions SET status = 'canceled', canceled_at = now(), ended_at = now()
          WHERE org_id = $1 AND product_code = $2 AND status = 'trialing' AND stripe_subscription_id IS NULL AND id <> $3
          RETURNING id`,
        [row.org_id, row.product_code, row.id],
      );
      for (const trial of (closed ?? []) as { id: string }[]) {
        await this.audit(m, source, { id: trial.id, org_id: row.org_id }, "subscription.trial_closed", { status: ["trialing", "canceled"] }, { replacedBy: row.id });
      }
    }

    // An UPDATE ... RETURNING is answered as [rows, rowCount]: firstRow() gives the row. Its version is the one AFTER this update.
    const updated = firstRow<{ version: number; current_period_end: Date | null; trial_end: Date | null }>(
      await m.query(
        `UPDATE subscriptions SET
            status=$2, stripe_price_id=COALESCE($3, stripe_price_id), trial_start=$4, trial_end=$5,
            current_period_start=$6, current_period_end=$7, cancel_at_period_end=$8, canceled_at=$9, ended_at=$10,
            last_stripe_event_at=to_timestamp($11::double precision)
          WHERE id=$1 RETURNING version, current_period_end, trial_end`,
        [
          row.id, sub.status, item?.price?.id ?? null, ts(sub.trial_start), ts(sub.trial_end),
          periodOk ? ts(start) : null, periodOk ? ts(end) : null, sub.cancel_at_period_end, ts(sub.canceled_at), endedAt, source.created,
        ],
      ),
    );

    // The subscription is live now (paid, past_due grace, or a trial): the owner gets the product. Does nothing when they have
    // it already. A cancellation changes no membership: access is controlled by entitlements.
    if (isLiveAccess(accessStatus(sub.status as SubscriptionStatus, updated?.trial_end ?? null))) {
      await ownerGetsProduct(m, row.org_id, row.product_code, { type: source.actor, id: source.id });
    }

    if (row.status !== sub.status) {
      const action = live(sub.status) && !live(row.status) ? "subscription.activated" : sub.status === "canceled" ? "subscription.canceled" : "subscription.updated";
      await this.audit(m, source, row, action, { status: [row.status, sub.status] }, {});

      // Tell the product (kyb, ...) about activation and cancellation. A worker delivers outbox rows later.
      if (action !== "subscription.updated") {
        await writeOutboxEvent(m, {
          eventType: action,
          aggregateType: "subscription",
          aggregateId: row.id,
          aggregateVersion: updated?.version as number, // checked by writeOutboxEvent: never null
          orgId: row.org_id,
          destination: row.product_code,
          payload: {
            subscriptionId: row.id, orgId: row.org_id, productCode: row.product_code, planId: row.plan_id,
            status: sub.status, features: row.features, quantity: row.quantity,
            currentPeriodEnd: updated?.current_period_end ?? null, trialEnd: updated?.trial_end ?? null,
          },
        });
      }
    }
    return "processed";
  }

  audit(m: EntityManager, source: SyncSource, row: { id: string; org_id: string }, action: string, changes: object, extra: object) {
    return m.query(
      `INSERT INTO audit_log (actor_type, actor_id, org_id, action, target_type, target_id, changes, metadata)
       VALUES ($1,$2,$3,$4,'subscription',$5,$6::jsonb,$7::jsonb)`,
      [source.actor, source.id, row.org_id, action, row.id, JSON.stringify(changes), JSON.stringify({ stripeEventType: source.type, ...extra })],
    );
  }
}
