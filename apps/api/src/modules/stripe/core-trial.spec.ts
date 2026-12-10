import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConflictException } from "@nestjs/common";
import type Stripe from "stripe";
import type { DataSource, EntityManager } from "typeorm";
import { CheckoutService } from "../checkout/checkout.service";
import { SubscriptionSyncService } from "./subscription-sync.service";

/**
 * A Core trial (trialing, no Stripe id) and a paid checkout for the same organisation + product:
 *  - while the checkout is incomplete, the trial stays live (an owner who abandons the checkout keeps it)
 *  - when Stripe says the payment worked, the webhook closes the trial in the same transaction that activates the paid row
 */
type Row = { id: string; org_id: string; product_code: string; status: string; stripe_subscription_id: string | null };

const TRIAL: Row = { id: "trial-1", org_id: "org-1", product_code: "kyb", status: "trialing", stripe_subscription_id: null };
const PAID: Row = { id: "paid-1", org_id: "org-1", product_code: "kyb", status: "incomplete", stripe_subscription_id: "sub_paid" };

/** A tiny subscriptions table that applies the UPDATEs the code runs, so the final state can be checked. */
function table(rows: Row[]) {
  const data = rows.map((r) => ({ ...r }));
  const statements: string[] = [];
  const query = async (sql: string, params: unknown[] = []): Promise<any> => { // eslint-disable-line @typescript-eslint/no-explicit-any
    statements.push(sql);
    if (/FROM subscriptions WHERE stripe_subscription_id = \$1 FOR UPDATE/.test(sql)) {
      return data.filter((r) => r.stripe_subscription_id === params[0]).map((r) => ({ ...r, plan_id: "p", features: {}, quantity: 1, last_stripe_event_at: null }));
    }
    if (/SET status = 'canceled', canceled_at = now\(\), ended_at = now\(\)/.test(sql)) {
      const closed = data.filter((r) => r.org_id === params[0] && r.product_code === params[1] && r.status === "trialing" && !r.stripe_subscription_id && r.id !== params[2]);
      closed.forEach((r) => (r.status = "canceled"));
      return [closed.map((r) => ({ id: r.id })), closed.length];
    }
    if (/UPDATE subscriptions SET\s+status=\$2/.test(sql)) {
      const r = data.find((x) => x.id === params[0])!;
      // The one-live-row index: trialing/active/past_due/unpaid/paused may not exist twice for an org + product.
      const slot = (s: string) => ["trialing", "active", "past_due", "unpaid", "paused"].includes(s);
      if (slot(params[1] as string) && data.some((x) => x.id !== r.id && x.org_id === r.org_id && x.product_code === r.product_code && slot(x.status))) {
        throw Object.assign(new Error("duplicate key value violates unique constraint \"uq_sub_org_product_live\""), { code: "23505" });
      }
      r.status = params[1] as string;
      return [[{ version: 2, current_period_end: null, trial_end: null }], 1];
    }
    if (/SELECT id, status, stripe_subscription_id FROM subscriptions/.test(sql)) {
      return data.filter((r) => r.org_id === params[0] && r.product_code === params[1] && !["canceled", "incomplete_expired"].includes(r.status));
    }
    if (/UPDATE subscriptions SET status='incomplete_expired'/.test(sql)) {
      const r = data.find((x) => x.id === params[0] && x.status === "incomplete");
      if (r) r.status = "incomplete_expired";
      return [];
    }
    return [];
  };
  const status = (id: string) => data.find((r) => r.id === id)?.status;
  return { query, statements, status };
}

const stripeSub = (status: Stripe.Subscription.Status) =>
  ({ id: "sub_paid", status, items: { data: [] }, cancel_at_period_end: false, trial_start: null, trial_end: null, canceled_at: null, ended_at: null }) as unknown as Stripe.Subscription;
const source = { id: "evt_1", type: "customer.subscription.updated", actor: "stripe" as const, created: 1_800_000_000 };

/** CheckoutService with only the database and a Stripe client that records cancellations. */
function checkout(t: ReturnType<typeof table>) {
  const canceled: string[] = [];
  const stripe = { client: { subscriptions: { cancel: async (id: string) => { canceled.push(id); } } } };
  const svc = new CheckoutService(undefined as never, { query: t.query } as unknown as DataSource, stripe as never, undefined as never, undefined as never);
  return { dropAbandoned: (svc as unknown as { dropAbandoned(o: string, p: string): Promise<void> }).dropAbandoned.bind(svc), canceled };
}

describe("Core trial + paid checkout", () => {
  it("starting a paid checkout while trialing is allowed and keeps the trial", async () => {
    const t = table([TRIAL]);
    await checkout(t).dropAbandoned("org-1", "kyb");
    assert.equal(t.status("trial-1"), "trialing");
  });

  it("an abandoned checkout keeps the trial: a new checkout replaces the abandoned one, Stripe expiring it changes nothing", async () => {
    const t = table([TRIAL, PAID]);
    const c = checkout(t);
    await c.dropAbandoned("org-1", "kyb"); // the owner comes back and starts again
    assert.deepEqual([t.status("trial-1"), t.status("paid-1")], ["trialing", "incomplete_expired"]);
    assert.deepEqual(c.canceled, ["sub_paid"], "the abandoned Stripe subscription is cancelled, the trial has nothing in Stripe");

    const t2 = table([TRIAL, PAID]); // or Stripe expires the unpaid checkout after 23 hours
    await new SubscriptionSyncService().sync({ query: t2.query } as unknown as EntityManager, stripeSub("incomplete_expired"), source);
    assert.deepEqual([t2.status("trial-1"), t2.status("paid-1")], ["trialing", "incomplete_expired"]);
    assert.ok(!t2.statements.some((s) => s.includes("SET status = 'canceled'")), "the trial is never touched");
  });

  it("a successful payment closes the trial and activates the paid row, trial first, in the same transaction", async () => {
    const t = table([TRIAL, PAID]);
    const m = { query: t.query } as unknown as EntityManager;
    assert.equal(await new SubscriptionSyncService().sync(m, stripeSub("active"), source), "processed");
    assert.deepEqual([t.status("trial-1"), t.status("paid-1")], ["canceled", "active"]);

    const closeAt = t.statements.findIndex((s) => s.includes("SET status = 'canceled'"));
    const activateAt = t.statements.findIndex((s) => /UPDATE subscriptions SET\s+status=\$2/.test(s));
    assert.ok(closeAt >= 0 && closeAt < activateAt, "closed before the activation, or the one-live-row index would refuse it");
    assert.ok(t.statements.some((s) => s.includes("audit_log")), "both changes are audited");
    assert.ok(t.statements.some((s) => s.includes("outbox_events")), "the product hears about the activation");
  });

  it("only Core trials are closed: the trial row of another product, or a trial with a Stripe id, is not", async () => {
    const otherProduct = { ...TRIAL, id: "trial-ws", product_code: "workspace" };
    const t = table([TRIAL, otherProduct, PAID]);
    await new SubscriptionSyncService().sync({ query: t.query } as unknown as EntityManager, stripeSub("active"), source);
    assert.deepEqual([t.status("trial-1"), t.status("trial-ws")], ["canceled", "trialing"]);
    const close = t.statements.find((s) => s.includes("SET status = 'canceled'"))!;
    assert.match(close, /stripe_subscription_id IS NULL/);
  });

  it("an organisation already paying (a Stripe-backed subscription) still gets ALREADY_SUBSCRIBED", async () => {
    for (const status of ["active", "trialing"]) {
      const t = table([{ ...PAID, status }]);
      await assert.rejects(checkout(t).dropAbandoned("org-1", "kyb"), (e: unknown) =>
        e instanceof ConflictException && (e.getResponse() as { code: string }).code === "ALREADY_SUBSCRIBED");
    }
  });
});
