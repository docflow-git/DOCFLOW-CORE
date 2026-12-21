import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import Stripe from "stripe";
import { DataSource } from "typeorm";
import { PlaceOrder } from "./orders/orders.service";
import { QuoteRequest } from "./orders/quote.service";
import { RenewalService } from "./renewals/renewal.service";
import { StripeCardChanges } from "./subscriptions/card-changes";
import { SubscriptionsService } from "./subscriptions/subscriptions.service";
import { UsageService } from "./subscriptions/usage.service";
import { buildKit, organisation, person, plan, product, RUN, type Kit } from "./test-kit";

/**
 * One real Stripe TEST-mode pass (never live): a card order paid with Stripe's test card, then Core checks the real invoice.
 * Runs only when STRIPE_LIVE_TEST=1 and STRIPE_SECRET_KEY is an sk_test_ key. Creates test-mode objects in the Stripe test account.
 */
const URL = process.env.TEST_DATABASE_URL; const KEY = process.env.STRIPE_SECRET_KEY ?? "";
const on = !!URL && process.env.STRIPE_LIVE_TEST === "1" && KEY.startsWith("sk_test_");
const d = on ? describe : describe.skip;
const LV = `lv${RUN}`;
let ds: DataSource; let k: Kit; let stripe: Stripe; let planId = ""; let hiPlanId = "";

d("real Stripe test mode", () => {
  before(async () => {
    stripe = new Stripe(KEY);
    ds = await new DataSource({ type: "postgres", url: URL, entities: [], extra: { max: 10 } }).initialize();
    k = buildKit(ds, stripe);
    await ds.query(`UPDATE billing_settings SET stripe_tax_rate_id = NULL, stripe_tax_rate_pct = NULL, vat_rate = 0.05 WHERE id`);
    await product(ds, LV);
    planId = await plan(ds, { product: LV, family: `lv${RUN}`, price: "42.00", name: "Live test plan", sort: 10 });
    hiPlanId = await plan(ds, { product: LV, family: `lvhi${RUN}`, price: "100.00", name: "Live test plan Pro", sort: 20 });
  });
  after(async () => { await ds?.query(`UPDATE billing_settings SET stripe_tax_rate_id = NULL, stripe_tax_rate_pct = NULL WHERE id`); await ds?.destroy(); });

  it("card order: real SetupIntent, real subscription, real invoice equal to Core's amount, product opens", async () => {
    const u = await person(ds, "owner"); const org = await organisation(ds, u);
    const q = await k.quotes.create(u.auth, QuoteRequest.parse({ customerId: org, items: [{ planId, modules: [], addons: [], fees: [] }], useWallet: false }));
    assert.equal(q.dueNow, "44.10");
    const o = await k.orders.place(u.auth, PlaceOrder.parse({ quoteId: q.quoteId, paymentMethod: "card" }), `live-key-${RUN}-${"x".repeat(8)}`);
    const [row] = await ds.query(`SELECT stripe_setup_intent_id FROM orders WHERE id = $1`, [o.id]);
    const si = await stripe.setupIntents.confirm(row.stripe_setup_intent_id, { payment_method: "pm_card_visa", return_url: "https://example.test/return" });
    assert.equal(si.status, "succeeded");
    const r = await k.orders.confirmCard(u.auth, o.id);
    assert.equal(r.status, "paid", JSON.stringify(r.items));
    const [sub] = await ds.query(`SELECT * FROM subscriptions WHERE org_id = $1 AND product_code = $2`, [org, LV]);
    assert.equal(sub.status, "active"); assert.match(sub.stripe_subscription_id, /^sub_/);
    const inv = await stripe.invoices.list({ subscription: sub.stripe_subscription_id, limit: 1 });
    assert.equal(inv.data[0].amount_due, 4410); assert.equal(inv.data[0].currency, "aed");
    await stripe.subscriptions.cancel(sub.stripe_subscription_id); // leave the Stripe test account tidy
  });

  it("card upgrade: Core's prorated amount is charged off-session on a real invoice, and the Stripe subscription moves to the new plan", async () => {
    const u = await person(ds, "owner"); const org = await organisation(ds, u);
    const q = await k.quotes.create(u.auth, QuoteRequest.parse({ customerId: org, items: [{ planId, modules: [], addons: [], fees: [] }], useWallet: false }));
    const o = await k.orders.place(u.auth, PlaceOrder.parse({ quoteId: q.quoteId, paymentMethod: "card" }), `live-key2-${RUN}-${"x".repeat(8)}`);
    const [row] = await ds.query(`SELECT stripe_setup_intent_id FROM orders WHERE id = $1`, [o.id]);
    await stripe.setupIntents.confirm(row.stripe_setup_intent_id, { payment_method: "pm_card_visa", return_url: "https://example.test/return" });
    assert.equal((await k.orders.confirmCard(u.auth, o.id)).status, "paid");
    const [sub] = await ds.query(`SELECT * FROM subscriptions WHERE org_id = $1 AND product_code = $2`, [org, LV]);
    try {
      const usage = new UsageService({ usage: async () => ({}) } as never);
      const cardChanges = new StripeCardChanges(ds, k.stripeSvc as never);
      const renewals = new RenewalService(ds, k.settings, k.catalogue, usage, k.bank, cardChanges);
      const subs = new SubscriptionsService(ds, k.access, k.settings, k.catalogue, usage, k.bank, renewals, cardChanges);
      const preview = await subs.previewUpgrade(u.auth, org, sub.id, { planId: hiPlanId }) as any;
      const r = await subs.upgrade(u.auth, org, sub.id, { planId: hiPlanId, expectedTotal: preview.total ?? preview.charge }) as any;
      assert.equal(r.status, "applied", JSON.stringify(r));
      const [after] = await ds.query(`SELECT plan_id FROM subscriptions WHERE id = $1`, [sub.id]);
      assert.equal(after.plan_id, hiPlanId);
      const invs = await stripe.invoices.list({ subscription: undefined as never, customer: (await ds.query(`SELECT stripe_customer_id FROM organisations WHERE id = $1`, [org]))[0].stripe_customer_id, limit: 5 });
      assert.ok(invs.data.some((i) => i.status === "paid" && i.amount_paid > 0 && i.amount_paid !== 4410), "a second, paid, prorated invoice exists at Stripe");
      const live = await stripe.subscriptions.retrieve(sub.stripe_subscription_id);
      assert.equal(live.items.data[0].price.unit_amount, 10000, "Stripe now bills the new plan from the next period");
    } finally { await stripe.subscriptions.cancel(sub.stripe_subscription_id); }
  });
});
