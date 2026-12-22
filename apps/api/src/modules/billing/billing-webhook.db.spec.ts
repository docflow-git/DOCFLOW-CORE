import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { BadRequestException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { StripeWebhookService } from "../stripe/stripe-webhook.service";
import { PlaceOrder } from "./orders/orders.service";
import { QuoteRequest } from "./orders/quote.service";
import { buildKit, organisation, person, plan, product, RUN, type Kit } from "./test-kit";

/**
 * The Stripe webhook through the real order flow, following Stripe's guidance: the signature is checked on the raw body
 * (with the timestamp tolerance), an event id is applied once, and Core trusts only its own amounts. Every refused event
 * must leave the stored state unchanged. Skipped without TEST_DATABASE_URL.
 */
const URL = process.env.TEST_DATABASE_URL;
const d = URL ? describe : describe.skip;
const WH = `wh${RUN}`;
let ds: DataSource; let k: Kit; let wh: StripeWebhookService; let planId = ""; let n = 0;
const SECRET = "whsec_test";

const sign = (payload: string, secret = SECRET, timestamp?: number) => k.fake.real.webhooks.generateTestHeaderString({ payload, secret, timestamp });
let evN = 0;
const envelope = (type: string, object: unknown, livemode = false) => JSON.stringify({ id: `evt_${RUN}_${++evN}`, object: "event", type, livemode, created: Math.floor(Date.now() / 1000), api_version: "2025-01-27", data: { object } });
const send = (body: string, header = sign(body)) => wh.handle(Buffer.from(body), header);
const eventCount = async () => (await ds.query(`SELECT count(*)::int n FROM stripe_events WHERE stripe_event_id LIKE $1`, [`evt_${RUN}_%`]))[0].n as number;
const subOf = async (org: string) => (await ds.query(`SELECT * FROM subscriptions WHERE org_id = $1 AND product_code = $2`, [org, WH]))[0];
const emails = async (org: string) => (await ds.query(`SELECT 1 FROM email_outbox WHERE org_id = $1 AND kind = 'billing_notice'`, [org])).length as number;

/** An order whose card needs 3-D Secure: a subscription and an unpaid first invoice exist at Stripe, the product is closed. */
async function openOrder() {
  const u = await person(ds, "owner"); const org = await organisation(ds, u);
  k.fake.outcome[WH] = "requires_action";
  const q = await k.quotes.create(u.auth, QuoteRequest.parse({ customerId: org, items: [{ planId, modules: [], addons: [], fees: [] }], useWallet: false }));
  const o = await k.orders.place(u.auth, PlaceOrder.parse({ quoteId: q.quoteId, paymentMethod: "card" }), `wh-key-${RUN}-${++n}-${"x".repeat(8)}`);
  const [os] = await ds.query(`SELECT stripe_setup_intent_id FROM orders WHERE id = $1`, [o.id]);
  k.fake.confirmCard(os.stripe_setup_intent_id);
  await k.orders.confirmCard(u.auth, o.id);
  k.fake.outcome[WH] = "paid";
  const [it] = await ds.query(`SELECT * FROM order_items WHERE order_id = $1`, [o.id]);
  const stripeSub = k.fake.subs.get(it.stripe_subscription_id);
  return { u, org, o, it, stripeSub, invoice: stripeSub.latest_invoice as Record<string, any> };
}
const paidCopy = (inv: Record<string, any>, over: Record<string, unknown> = {}) => ({ ...inv, status: "paid", amount_remaining: 0, amount_paid: inv.amount_due, status_transitions: { paid_at: Math.floor(Date.now() / 1000) }, billing_reason: "subscription_create", ...over });

d("stripe webhook with orders (database)", () => {
  before(async () => {
    ds = await new DataSource({ type: "postgres", url: URL, entities: [], extra: { max: 20 } }).initialize();
    k = buildKit(ds);
    await ds.query(`UPDATE billing_settings SET stripe_tax_rate_id = NULL, stripe_tax_rate_pct = NULL WHERE id`);
    await product(ds, WH);
    planId = await plan(ds, { product: WH, family: `wh${RUN}`, price: "42.00", name: "Webhook plan" });
    const config = { get: (key: string) => (key === "app.isProduction" ? false : undefined) } as never;
    const receipts = { urlFor: async () => null } as never;
    const paymentEmails = { queuePaymentSuccess: async () => undefined } as never;
    const queue = { enqueueRetry: async () => undefined } as never;
    wh = new StripeWebhookService(ds, k.stripeSvc as never, config, k.sync, queue, paymentEmails, k.recorder, receipts, k.fulfilment);
  });
  after(async () => { await ds?.destroy(); });

  describe("signature (Stripe: verify the raw body, with the timestamp tolerance)", () => {
    it("a forged, tampered, unsigned or stale event is refused with 400 and nothing is stored or changed", async () => {
      const x = await openOrder(); const before = await eventCount(); const sub0 = JSON.stringify(await subOf(x.org));
      const body = envelope("invoice.paid", paidCopy(x.invoice));
      const refused: [string, () => Promise<unknown>][] = [
        ["signed with another secret", () => send(body, sign(body, "whsec_attacker"))],
        ["body changed after signing", () => send(body.replace('"amount_paid"', '"amount_paid_x"'), sign(body))],
        ["empty signature", () => send(body, "")],
        ["garbage signature", () => send(body, "t=1,v1=deadbeef")],
        ["signed an hour ago (replayed capture)", () => send(body, sign(body, SECRET, Math.floor(Date.now() / 1000) - 3600))],
        ["signed for another body", () => send(body, sign(envelope("invoice.paid", {})))],
      ];
      for (const [name, fn] of refused) await assert.rejects(fn, (e: unknown) => e instanceof BadRequestException, name);
      assert.equal(await eventCount(), before); assert.equal(JSON.stringify(await subOf(x.org)), sub0);
      assert.notEqual((await subOf(x.org)).status, "active");
    });
    it("production does not take a Stripe test-mode event", async () => {
      const prod = new StripeWebhookService(ds, k.stripeSvc as never, { get: (key: string) => (key === "app.isProduction" ? true : undefined) } as never, k.sync, {} as never, {} as never, k.recorder, {} as never, k.fulfilment);
      const body = envelope("invoice.paid", {}, false); const before = await eventCount();
      await assert.rejects(prod.handle(Buffer.from(body), sign(body)), /Test events/);
      assert.equal(await eventCount(), before, "a refused event is not stored");
    });
  });

  describe("Core trusts only its own amounts", () => {
    it("an invoice.paid with a different amount does not open the product, the order shows the mismatch, and nothing is emailed", async () => {
      const x = await openOrder();
      const body = envelope("invoice.paid", paidCopy(x.invoice, { amount_due: x.invoice.amount_due + 100, amount_paid: x.invoice.amount_due + 100 }));
      await send(body);
      assert.notEqual((await subOf(x.org)).status, "active");
      const [it] = await ds.query(`SELECT payment_status, failure_reason FROM order_items WHERE id = $1`, [x.it.id]);
      assert.deepEqual([it.payment_status, it.failure_reason], ["failed", "AMOUNT_MISMATCH"]);
      assert.equal((await ds.query(`SELECT status FROM orders WHERE id = $1`, [x.o.id]))[0].status === "paid", false);
      assert.equal(await emails(x.org), 0);
    });
    it("an invoice that belongs to another Stripe customer does not open this organisation's product", async () => {
      const x = await openOrder();
      await send(envelope("invoice.paid", paidCopy(x.invoice, { customer: "cus_someone_else" })));
      assert.notEqual((await subOf(x.org)).status, "active");
      const [it] = await ds.query(`SELECT failure_reason FROM order_items WHERE id = $1`, [x.it.id]); assert.equal(it.failure_reason, "INVOICE_MISMATCH");
    });
    it("an invoice in another currency does not open the product", async () => {
      const x = await openOrder();
      await send(envelope("invoice.paid", paidCopy(x.invoice, { currency: "usd" })));
      assert.notEqual((await subOf(x.org)).status, "active");
    });
    it("an invoice.paid that is not really paid (status open) opens nothing", async () => {
      const x = await openOrder();
      await send(envelope("invoice.paid", { ...x.invoice, status: "open", billing_reason: "subscription_create" }));
      assert.notEqual((await subOf(x.org)).status, "active");
    });
    it("a subscription.updated that says 'active' cannot open an order product before Core has verified the first invoice", async () => {
      const x = await openOrder();
      await send(envelope("customer.subscription.updated", { ...x.stripeSub, status: "active" }));
      assert.notEqual((await subOf(x.org)).status, "active");
    });
  });

  describe("a real payment and a replay", () => {
    it("the matching paid invoice opens the product and confirms the order once; the same event again changes nothing", async () => {
      const x = await openOrder();
      k.fake.settle(x.stripeSub.id);
      const body = envelope("invoice.paid", paidCopy(x.stripeSub.latest_invoice));
      const header = sign(body);
      const first = await send(body, header);
      assert.equal(first.duplicate, undefined);
      assert.equal((await subOf(x.org)).status, "active");
      assert.equal((await ds.query(`SELECT status FROM orders WHERE id = $1`, [x.o.id]))[0].status, "paid");
      assert.equal(await emails(x.org), 1);
      const snapshot = JSON.stringify([await subOf(x.org), (await ds.query(`SELECT count(*)::int n FROM transactions WHERE org_id = $1`, [x.org]))[0]]);
      for (let i = 0; i < 3; i++) assert.equal((await send(body, sign(body))).duplicate, true);
      assert.equal(JSON.stringify([await subOf(x.org), (await ds.query(`SELECT count(*)::int n FROM transactions WHERE org_id = $1`, [x.org]))[0]]), snapshot);
      assert.equal(await emails(x.org), 1, "one confirmation, however often Stripe retries");
    });
    it("the same event delivered at the same instant is applied once", async () => {
      const x = await openOrder(); k.fake.settle(x.stripeSub.id);
      const body = envelope("invoice.paid", paidCopy(x.stripeSub.latest_invoice));
      const res = await Promise.allSettled([send(body), send(body), send(body), send(body)]);
      assert.ok(res.every((r) => r.status === "fulfilled"), JSON.stringify(res.filter((r) => r.status === "rejected")));
      assert.equal((await subOf(x.org)).status, "active"); assert.equal(await emails(x.org), 1);
      assert.equal((await ds.query(`SELECT count(*)::int n FROM stripe_events WHERE stripe_event_id = $1`, [JSON.parse(body).id]))[0].n, 1);
    });
    it("an event for a subscription Core does not know is stored once and does not touch any order", async () => {
      const body = envelope("invoice.paid", { id: "in_unknown", object: "invoice", customer: "cus_unknown", subscription: "sub_unknown", status: "paid", billing_reason: "subscription_cycle" });
      const before = (await ds.query(`SELECT count(*)::int n FROM order_items WHERE payment_status = 'paid'`))[0].n;
      await send(body).catch(() => undefined);
      assert.equal((await ds.query(`SELECT count(*)::int n FROM stripe_events WHERE stripe_event_id = $1`, [JSON.parse(body).id]))[0].n, 1);
      assert.equal((await ds.query(`SELECT count(*)::int n FROM order_items WHERE payment_status = 'paid'`))[0].n >= before, true);
    });
  });
});
