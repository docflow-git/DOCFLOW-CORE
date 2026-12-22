import type { EntityManager } from "typeorm";
import { writeOutboxEvent } from "../../outbox/outbox-writer";

export interface WantedItem { extraId: string; kind: "module" | "addon"; quantity: number; unitPrice: string }

/** Makes the live subscription_items equal to `want`: update what stays, add what is new, mark the rest removed. History stays. */
export async function syncItems(m: EntityManager, subId: string, interval: "month" | "year", want: WantedItem[], keepPending = false): Promise<void> {
  const live = await m.query(`SELECT id, extra_id FROM subscription_items WHERE subscription_id = $1 AND status <> 'removed' FOR UPDATE`, [subId]) as { id: string; extra_id: string }[];
  for (const w of want) {
    const row = live.find((l) => l.extra_id === w.extraId);
    if (row) await m.query(`UPDATE subscription_items SET quantity = $2, unit_price = $3, status = 'active', pending_quantity = CASE WHEN $4::boolean THEN pending_quantity ELSE NULL END, ends_at = NULL WHERE id = $1`, [row.id, w.quantity, w.unitPrice, keepPending]);
    else await m.query(`INSERT INTO subscription_items (subscription_id, extra_id, kind, quantity, unit_price, billing_interval) VALUES ($1,$2,$3,$4,$5,$6)`, [subId, w.extraId, w.kind, w.quantity, w.unitPrice, interval]);
  }
  for (const l of live) if (!want.some((w) => w.extraId === l.extra_id)) await m.query(`UPDATE subscription_items SET status = 'removed', ends_at = now(), pending_quantity = NULL WHERE id = $1`, [l.id]);
}

/** Tells the product (kyb, suite, ...) about the subscription as it is now. A worker delivers outbox rows later. */
export async function emitSubscriptionEvent(m: EntityManager, subId: string, eventType: "subscription.updated" | "subscription.activated" | "subscription.canceled"): Promise<void> {
  const [s] = await m.query(`SELECT id, org_id, product_code, plan_id, status, features, quantity, current_period_end, version FROM subscriptions WHERE id = $1`, [subId]);
  await writeOutboxEvent(m, {
    eventType, aggregateType: "subscription", aggregateId: s.id, aggregateVersion: s.version, orgId: s.org_id, destination: s.product_code,
    payload: { subscriptionId: s.id, orgId: s.org_id, productCode: s.product_code, planId: s.plan_id, status: s.status, features: s.features, quantity: s.quantity, currentPeriodEnd: s.current_period_end, trialEnd: null },
  });
}
