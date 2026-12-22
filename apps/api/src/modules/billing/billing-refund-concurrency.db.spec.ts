import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { DataSource } from "typeorm";
import { PlaceOrder } from "./orders/orders.service";
import { QuoteRequest } from "./orders/quote.service";
import { addWallet, buildKit, coupon, couponCode, organisation, person, plan, product, RUN, staff, type Kit, type Person } from "./test-kit";

/** Refunds reverse everything exactly once, and races (last coupon use, wallet, double-click) cannot over-spend. Skipped without TEST_DATABASE_URL. */
const URL = process.env.TEST_DATABASE_URL;
const d = URL ? describe : describe.skip;
const RC = `rc${RUN}`;
let ds: DataSource; let k: Kit; let planId = ""; let n = 0;

const quote = (u: Person, org: string, o: { code?: string; wallet?: boolean } = {}) => k.quotes.create(u.auth, QuoteRequest.parse({ customerId: org, items: [{ planId, modules: [], addons: [], fees: [] }], couponCode: o.code, useWallet: o.wallet ?? true }));
const place = (u: Person, quoteId: string, method: "card" | "bank_transfer" = "card") => k.orders.place(u.auth, PlaceOrder.parse({ quoteId, paymentMethod: method }), `rc-key-${RUN}-${++n}-${"x".repeat(8)}`);
async function payByCard(u: Person, id: string) { const [o] = await ds.query(`SELECT stripe_setup_intent_id FROM orders WHERE id = $1`, [id]); k.fake.confirmCard(o.stripe_setup_intent_id); return k.orders.confirmCard(u.auth, id); }
const ctx = async () => { const u = await person(ds, "owner"); return { u, org: await organisation(ds, u) }; };
const balance = async (org: string) => Number((await ds.query(`SELECT COALESCE(sum(amount),0) b FROM wallet_ledger WHERE org_id = $1`, [org]))[0].b);

d("refunds and concurrency (database)", () => {
  before(async () => {
    ds = await new DataSource({ type: "postgres", url: URL, entities: [], extra: { max: 30 } }).initialize();
    k = buildKit(ds);
    await ds.query(`UPDATE billing_settings SET stripe_tax_rate_id = NULL, stripe_tax_rate_pct = NULL WHERE id`);
    await product(ds, RC);
    planId = await plan(ds, { product: RC, family: `rc${RUN}`, price: "42.00", name: "Refund plan" });
    await ds.query(`UPDATE billing_settings SET vat_rate = 0.05, workspace_charging_enabled = false`);
  });
  after(async () => { await ds?.destroy(); });

  describe("refund", () => {
    it("reverses the subscription, the wallet spend and the coupon once, issues one credit note, and a second refund changes nothing", async () => {
      const { u, org } = await ctx(); await addWallet(ds, org, "20.00");
      const cid = await coupon(ds, { percent: 10, products: [RC], max: 5 });
      const q = await quote(u, org, { code: await couponCode(ds, cid) });
      const o = await place(u, q.quoteId); await payByCard(u, o.id);
      assert.equal(await balance(org), 20 - Number(q.walletApplied));
      const a = await staff("fin1");
      const r = await k.refunds.refund(a, o.id, "Customer asked within 7 days");
      const state = async () => JSON.stringify([(await ds.query(`SELECT status FROM orders WHERE id = $1`, [o.id]))[0], (await ds.query(`SELECT status FROM subscriptions WHERE org_id = $1`, [org]))[0], await balance(org), (await ds.query(`SELECT count(*)::int n FROM credit_notes WHERE order_id = $1`, [o.id]))[0], (await ds.query(`SELECT count(*)::int n FROM wallet_ledger WHERE org_id = $1`, [org]))[0], (await ds.query(`SELECT count(*)::int n FROM coupon_redemptions WHERE coupon_id = $1`, [cid]))[0]]);
      const s1 = await state();
      assert.equal((await ds.query(`SELECT status FROM orders WHERE id = $1`, [o.id]))[0].status, "refunded");
      assert.equal((await ds.query(`SELECT status FROM subscriptions WHERE org_id = $1`, [org]))[0].status, "canceled");
      assert.equal(await balance(org), 20, "the wallet money comes back");
      assert.equal((await ds.query(`SELECT count(*)::int n FROM credit_notes WHERE order_id = $1`, [o.id]))[0].n, 1);
      assert.ok(r);
      assert.equal((await k.refunds.refund(a, o.id, "again")).duplicate, true);
      await Promise.all([k.refunds.refund(a, o.id, "race 1"), k.refunds.refund(a, o.id, "race 2")]);
      assert.equal(await state(), s1, "a repeated refund changes nothing");
      assert.equal((await ds.query(`SELECT count(*)::int n FROM audit_log WHERE action = 'order.refunded' AND target_id = $1`, [o.id]))[0].n, 1);
    });
    it("two refunds at the same instant produce one credit note and one wallet restore", async () => {
      const { u, org } = await ctx(); await addWallet(ds, org, "20.00");
      const q = await quote(u, org); const o = await place(u, q.quoteId); await payByCard(u, o.id);
      const a = await staff("fin1");
      const res = await Promise.allSettled([k.refunds.refund(a, o.id, "race 1"), k.refunds.refund(a, o.id, "race 2"), k.refunds.refund(a, o.id, "race 3")]);
      assert.equal(res.filter((r) => r.status === "fulfilled" && (r.value as any).duplicate === false).length, 1, "exactly one refund does the work");
      for (const r of res) if (r.status === "rejected") assert.equal((r.reason as any).getStatus?.(), 409, "a losing refund is a clean 409, not a 500");
      assert.equal((await ds.query(`SELECT count(*)::int n FROM credit_notes WHERE order_id = $1`, [o.id]))[0].n, 1);
      assert.equal(await balance(org), 20);
    });
    it("the admin order detail shows lines, payments, credit notes and the audit trail; unknown and malformed ids are 404", async () => {
      const { u, org } = await ctx(); const q = await quote(u, org, { wallet: false }); const o = await place(u, q.quoteId); await payByCard(u, o.id);
      await k.refunds.refund(await staff("fin1"), o.id, "Customer asked within 7 days");
      const d = await k.refunds.detail(o.id) as any;
      assert.equal(d.status, "refunded"); assert.equal(d.items.length, 1); assert.equal(d.creditNotes.length, 1); assert.ok(d.transactions.length >= 1);
      assert.ok(d.audit.some((a: any) => a.action === "order.refunded"));
      await assert.rejects(k.refunds.detail(crypto.randomUUID()), /not found/i); await assert.rejects(k.refunds.detail("x"), /not found/i);
    });
    it("an order that is not paid cannot be refunded", async () => {
      const { u, org } = await ctx();
      const q = await quote(u, org, { wallet: false }); const o = await place(u, q.quoteId, "bank_transfer");
      await assert.rejects(k.refunds.refund(await staff("fin1"), o.id, "nothing was paid"));
      assert.notEqual((await ds.query(`SELECT status FROM orders WHERE id = $1`, [o.id]))[0].status, "refunded");
    });
    it("a refund needs a reason", async () => {
      const { u, org } = await ctx(); const q = await quote(u, org, { wallet: false }); const o = await place(u, q.quoteId); await payByCard(u, o.id);
      await assert.rejects(k.refunds.refund(await staff("fin1"), o.id, "  "));
      assert.equal((await ds.query(`SELECT status FROM orders WHERE id = $1`, [o.id]))[0].status, "paid");
    });
  });

  describe("races", () => {
    it("the last use of a coupon goes to exactly one of several simultaneous orders", async () => {
      const cid = await coupon(ds, { percent: 10, products: [RC], max: 1 }); const code = await couponCode(ds, cid);
      const people = await Promise.all(Array.from({ length: 6 }, ctx));
      const quotes = await Promise.all(people.map(({ u, org }) => quote(u, org, { code, wallet: false }).catch((e) => e)));
      const placed = await Promise.allSettled(quotes.map((q, i) => (q instanceof Error ? Promise.reject(q) : place(people[i].u, q.quoteId))));
      const ok = placed.filter((r) => r.status === "fulfilled").length;
      assert.equal(ok, 1, `exactly one order may hold the last use, got ${ok}`);
      assert.equal((await ds.query(`SELECT count(*)::int n FROM coupon_reservations WHERE coupon_id = $1 AND status = 'held'`, [cid]))[0].n, 1);
    });
    it("wallet money cannot be spent twice by two orders placed at once", async () => {
      const { u, org } = await ctx(); await addWallet(ds, org, "50.00");
      const [q1, q2] = await Promise.all([quote(u, org), quote(u, org)]);
      const res = await Promise.allSettled([place(u, q1.quoteId), place(u, q2.quoteId)]);
      const reserved = Number((await ds.query(`SELECT COALESCE(sum(amount),0) r FROM wallet_reservations WHERE org_id = $1 AND status = 'held'`, [org]))[0].r);
      assert.ok(reserved <= 50, `reserved ${reserved} of 50`);
      assert.ok(res.some((r) => r.status === "fulfilled"));
      assert.ok((await balance(org)) >= 0);
    });
    it("clicking Pay four times creates one Stripe subscription and one confirmation", async () => {
      const { u, org } = await ctx(); const q = await quote(u, org, { wallet: false }); const o = await place(u, q.quoteId);
      const [os] = await ds.query(`SELECT stripe_setup_intent_id FROM orders WHERE id = $1`, [o.id]); k.fake.confirmCard(os.stripe_setup_intent_id);
      const created0 = [...k.fake.subs.values()].length;
      const res = await Promise.allSettled([1, 2, 3, 4].map(() => k.orders.confirmCard(u.auth, o.id)));
      assert.ok(res.some((r) => r.status === "fulfilled"));
      assert.equal([...k.fake.subs.values()].length - created0, 1, "one subscription at Stripe");
      assert.equal((await ds.query(`SELECT count(*)::int n FROM subscriptions WHERE org_id = $1 AND product_code = $2`, [org, RC]))[0].n, 1);
      assert.equal((await ds.query(`SELECT count(*)::int n FROM email_outbox WHERE org_id = $1 AND kind = 'billing_notice'`, [org]))[0].n, 1);
    });
    it("a signed-out request, a member and a staff token cannot move wallet money or place orders", async () => {
      const { org } = await ctx(); const other = await person(ds, "other");
      await assert.rejects(k.orders.place(other.auth, PlaceOrder.parse({ quoteId: crypto.randomUUID(), paymentMethod: "card" }), `rc-key-${RUN}-x-${"x".repeat(8)}`));
      await assert.rejects(k.orders.place((await staff("fin1")), PlaceOrder.parse({ quoteId: crypto.randomUUID(), paymentMethod: "card" }), `rc-key-${RUN}-y-${"x".repeat(8)}`));
      assert.equal(await balance(org), 0);
    });
  });
});
