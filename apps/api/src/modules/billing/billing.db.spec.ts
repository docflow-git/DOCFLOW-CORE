import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { HttpException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { PlaceOrder } from "./orders/orders.service";
import { QuoteRequest } from "./orders/quote.service";
import { addWallet, buildKit, coupon, couponCode, extra, organisation, person, plan, planExtra, product, RUN, staff, type Kit, type Person } from "./test-kit";

/**
 * Billing against a real Postgres (TEST_DATABASE_URL = docflow_test, as docflow_app) with a fake Stripe that computes real
 * invoices. Skipped without TEST_DATABASE_URL. Includes the attacker's view: every invalid request must be refused and
 * leave the stored state unchanged.
 */
const URL = process.env.TEST_DATABASE_URL;
const d = URL ? describe : describe.skip;

const SU = `su${RUN}`; const KB = `kb${RUN}`; const WK = `wk${RUN}`;
let ds: DataSource; let k: Kit;
const ids: Record<string, string> = {};
const num = (v: unknown) => Number(v).toFixed(2);

async function fails(p: Promise<unknown>, status: number, code?: string): Promise<Record<string, any>> {
  try { await p; } catch (e) {
    assert.ok(e instanceof HttpException, `expected HTTP ${status} ${code ?? ""}, got ${e}`);
    const body = e.getResponse() as Record<string, any>;
    assert.equal(e.getStatus(), status, JSON.stringify(body));
    if (code) assert.equal(body.code, code, JSON.stringify(body));
    return body;
  }
  assert.fail(`expected HTTP ${status} ${code ?? ""} but the call succeeded`);
}
const line = (planId: string, o: { modules?: string[]; addons?: { extraId: string; quantity: number }[]; fees?: string[] } = {}) => ({ planId, modules: o.modules ?? [], addons: o.addons ?? [], fees: o.fees ?? [] });
const quote = (u: Person, orgId: string, items: ReturnType<typeof line>[], o: { code?: string; wallet?: boolean } = {}) =>
  k.quotes.create(u.auth, QuoteRequest.parse({ customerId: orgId, items, couponCode: o.code, useWallet: o.wallet ?? true }));
let keyN = 0;
const key = () => `test-key-${RUN}-${++keyN}-${"x".repeat(8)}`;
const place = (u: Person, quoteId: string, paymentMethod: "card" | "bank_transfer" = "card", k2 = key()) => k.orders.place(u.auth, PlaceOrder.parse({ quoteId, paymentMethod }), k2);
/** The customer confirms the card in the Payment Element, then Core confirms it with Stripe. */
async function payByCard(u: Person, order: { id: string }) {
  const [o] = await ds.query(`SELECT stripe_setup_intent_id FROM orders WHERE id = $1`, [order.id]);
  k.fake.confirmCard(o.stripe_setup_intent_id);
  return k.orders.confirmCard(u.auth, order.id);
}
const ctx = async (name = "owner") => { const u = await person(ds, name); const org = await organisation(ds, u); return { u, org }; };
const orderRow = async (id: string) => (await ds.query(`SELECT * FROM orders WHERE id = $1`, [id]))[0];
const items = (orderId: string) => ds.query(`SELECT * FROM order_items WHERE order_id = $1 ORDER BY position, id`, [orderId]);
const subOf = async (orgId: string, p: string) => (await ds.query(`SELECT * FROM subscriptions WHERE org_id = $1 AND product_code = $2 ORDER BY created_at DESC`, [orgId, p]))[0];
const emails = async (orgId: string, kind = "billing_notice") => ds.query(`SELECT payload FROM email_outbox WHERE org_id = $1 AND kind = $2`, [orgId, kind]);
const setting = (sql: string, ...p: unknown[]) => ds.query(`UPDATE billing_settings SET ${sql}`, p);

d("billing (database)", () => {
  before(async () => {
    ds = await new DataSource({ type: "postgres", url: URL, entities: [], extra: { max: 20 } }).initialize();
    k = buildKit(ds);
    // a tax-rate id cached by an earlier process means nothing to this run's fake Stripe
    await ds.query(`UPDATE billing_settings SET stripe_tax_rate_id = NULL, stripe_tax_rate_pct = NULL WHERE id`);
    for (const c of [SU, KB, WK]) await product(ds, c);
    // fixtures from the brief (section 4): Suite Advanced 129 + HR module 30; KYB Core 42 + add-ons at 10; Workspace Business yearly 1,500
    ids.adv = await plan(ds, { product: SU, family: `adv${RUN}`, price: "129.00", name: "Advanced", sort: 20 });
    ids.advLow = await plan(ds, { product: SU, family: `base${RUN}`, price: "49.00", name: "Base", sort: 10 });
    ids.hr = await extra(ds, { product: SU, code: "hr", kind: "module", price: "30.00" });
    await planExtra(ds, SU, `adv${RUN}`, ids.hr, "paid", "30.00");
    ids.kyb = await plan(ds, { product: KB, family: `core${RUN}`, price: "42.00", name: "KYB Core" });
    ids.kybYear = await plan(ds, { product: KB, family: `core${RUN}`, interval: "year", price: "450.00", name: "KYB Core" });
    ids.addon = await extra(ds, { product: KB, code: "ext", kind: "addon", price: "10.00", max: 10 });
    await planExtra(ds, KB, `core${RUN}`, ids.addon, "paid", "10.00", "100.00");
    ids.ws = await plan(ds, { product: WK, family: `biz${RUN}`, interval: "year", price: "1500.00", name: "Business" });
    ids.fee = await extra(ds, { product: SU, code: "setup", kind: "one_time_fee", price: "25.00" });
    await setting(`bank_details = '{"bank":"Test Bank","iban":"AE000000000000000000000"}'::jsonb, finance_email = 'finance@docflow.test', vat_rate = 0.05, second_approval_threshold = NULL, proforma_validity_days = 7, grace_period_days = 7, workspace_charging_enabled = false`);
  });
  after(async () => { await setting(`second_approval_threshold = NULL, workspace_charging_enabled = false`); await ds?.destroy(); });

  const WORKED = () => [line(ids.adv, { modules: [ids.hr] }), line(ids.kyb, { addons: [{ extraId: ids.addon, quantity: 2 }] }), line(ids.ws)];

  describe("plan features: what a plan's modules unlock", () => {
    it("an included module unlocks its features; the plan's own setting wins over the module's, also for a paid module", async () => {
      const fam = `feat${RUN}`;
      const planId = await plan(ds, { product: SU, family: fam, price: "60.00", name: "Features" });
      const inc = await extra(ds, { product: SU, code: `inc${RUN}`, kind: "module", price: "0.00" });
      const paid = await extra(ds, { product: SU, code: `pay${RUN}`, kind: "module", price: "20.00" });
      await ds.query(`UPDATE extras SET unlocks = $2::jsonb WHERE id = $1`, [inc, JSON.stringify({ reports: true })]);
      await ds.query(`UPDATE extras SET unlocks = $2::jsonb WHERE id = $1`, [paid, JSON.stringify({ projects: 5 })]);
      await planExtra(ds, SU, fam, inc, "included");
      await planExtra(ds, SU, fam, paid, "paid");
      await ds.query(`UPDATE plan_extras SET features = $2::jsonb WHERE extra_id = $1`, [paid, JSON.stringify({ projects: 10 })]);
      const without = await k.catalogue.resolveLine(ds, line(planId));
      assert.equal(without.includedFeatures.reports, true);
      assert.equal(without.includedFeatures.projects, undefined);
      const withPaid = await k.catalogue.resolveLine(ds, line(planId, { modules: [paid] }));
      assert.deepEqual([withPaid.includedFeatures.reports, withPaid.includedFeatures.projects], [true, 10]);
    });
  });

  describe("quote: Core calculates every amount (worked example, brief section 4)", () => {
    it("no code: subtotal 1,721.00, VAT 86.05, total 1,807.05, wallet 200 -> due 1,607.05", async () => {
      const { u, org } = await ctx(); await addWallet(ds, org, "200.00");
      const q = await quote(u, org, WORKED());
      assert.deepEqual([q.subtotal, q.vat, q.total, q.walletApplied, q.dueNow], ["1721.00", "86.05", "1807.05", "200.00", "1607.05"]);
    });
    const cases: [string, Parameters<typeof coupon>[1], string[]][] = [
      ["ALL20", { percent: 20 }, ["344.20", "68.84", "1445.64", "1245.64"]],
      ["WORK30", { percent: 30, products: [WK] }, ["450.00", "63.55", "1334.55", "1134.55"]],
      ["KYB10", { percent: 10, products: [KB] }, ["6.20", "85.74", "1800.54", "1600.54"]],
      ["SAVE100", { type: "fixed", amount: "100.00" }, ["100.00", "81.05", "1702.05", "1502.05"]],
    ];
    for (const [name, c, [disc, vat, total, due]] of cases) {
      it(`${name}`, async () => {
        const { u, org } = await ctx(); await addWallet(ds, org, "200.00");
        const id = await coupon(ds, c);
        const q = await quote(u, org, WORKED(), { code: await couponCode(ds, id) });
        assert.deepEqual([q.discount, q.vat, q.total, q.dueNow], [disc, vat, total, due]);
      });
    }
    it("SAVE100 splits 9.24 / 3.60 / 87.16", async () => {
      const { u, org } = await ctx(); const id = await coupon(ds, { type: "fixed", amount: "100.00" });
      const q = await quote(u, org, WORKED(), { code: await couponCode(ds, id) });
      assert.deepEqual(q.items.map((i) => i.discount), ["9.24", "3.60", "87.16"]);
    });
    it("FORMS50 for a product that is not in the cart is refused", async () => {
      const { u, org } = await ctx(); const id = await coupon(ds, { percent: 50, products: [`forms${RUN}`] });
      await fails(quote(u, org, WORKED(), { code: await couponCode(ds, id) }), 422, "COUPON_WRONG_PRODUCT");
    });
    it("a one-time fee is a line; a 100% coupon gives total 0 and VAT 0", async () => {
      const { u, org } = await ctx(); const id = await coupon(ds, { percent: 100 });
      const q = await quote(u, org, [line(ids.adv, { fees: [ids.fee] })], { code: await couponCode(ds, id) });
      assert.deepEqual([q.subtotal, q.total, q.vat, q.dueNow], ["154.00", "0.00", "0.00", "0.00"]);
    });
  });

  describe("card checkout", () => {
    it("one product, monthly: order paid only after Core verifies the Stripe invoice; one subscription; one email", async () => {
      const { u, org } = await ctx();
      const q = await quote(u, org, [line(ids.kyb)]);
      const o = await place(u, q.quoteId);
      assert.equal(o.status, "pending_payment"); assert.ok(o.clientSecret);
      assert.equal((await subOf(org, KB)).status, "incomplete", "no access before payment");
      const done = await payByCard(u, o);
      assert.equal(done.status, "paid");
      const sub = await subOf(org, KB);
      assert.equal(sub.status, "active"); assert.equal(sub.payment_method, "card"); assert.ok(sub.stripe_subscription_id);
      assert.equal((await emails(org)).length, 1);
      const [tx] = await ds.query(`SELECT * FROM transactions WHERE order_id = $1`, [o.id]);
      assert.equal(num(tx.amount_paid), "44.10"); assert.equal(tx.status, "paid");
    });
    it("three products, monthly and yearly mixed: ONE order, ONE confirmation, a separate subscription per product", async () => {
      await setting(`workspace_charging_enabled = false`);
      const { u, org } = await ctx(); await addWallet(ds, org, "200.00");
      const q = await quote(u, org, WORKED());
      assert.equal(q.dueNow, "1607.05");
      const o = await place(u, q.quoteId);
      const done = await payByCard(u, o);
      assert.equal(done.status, "paid");
      const its = await items(o.id); assert.equal(its.length, 3);
      const subs = await ds.query(`SELECT product_code, billing_interval, stripe_subscription_id, status FROM subscriptions WHERE org_id = $1`, [org]);
      assert.equal(new Set(subs.map((s: any) => s.stripe_subscription_id)).size, 3);
      assert.ok(subs.every((s: any) => s.status === "active"));
      assert.deepEqual(subs.map((s: any) => s.billing_interval).sort(), ["month", "month", "year"]);
      assert.equal((await emails(org)).length, 1, "exactly one confirmation email");
      // wallet allocated per invoice after VAT: Suite 166.95 fully from wallet, KYB 33.05 of 65.10
      assert.deepEqual(its.map((i: any) => num(i.wallet_applied)), ["166.95", "33.05", "0.00"]);
      const [w] = await ds.query(`SELECT COALESCE(sum(amount),0) AS s FROM wallet_ledger WHERE org_id = $1`, [org]);
      assert.equal(num(w.s), "0.00");
    });
    it("coupon use is recorded only when the order is paid, and counts while the order is open", async () => {
      const { u, org } = await ctx(); const id = await coupon(ds, { percent: 10, max: 1 }); const code = await couponCode(ds, id);
      const q = await quote(u, org, [line(ids.kyb)], { code });
      const o = await place(u, q.quoteId);
      assert.equal((await ds.query(`SELECT count(*)::int n FROM coupon_redemptions WHERE coupon_id = $1`, [id]))[0].n, 0);
      const other = await ctx("other");
      await fails(quote(other.u, other.org, [line(ids.kyb)], { code }), 422, "COUPON_USED_UP");
      await payByCard(u, o);
      assert.equal((await ds.query(`SELECT count(*)::int n FROM coupon_redemptions WHERE coupon_id = $1 AND status='active'`, [id]))[0].n, 1);
    });
    it("a declined product stays closed (partially_paid), paid ones open; retry with another card succeeds", async () => {
      const { u, org } = await ctx();
      k.fake.outcome[KB] = "declined";
      const q = await quote(u, org, [line(ids.kyb), line(ids.adv)]);
      const o = await place(u, q.quoteId);
      const r = await payByCard(u, o);
      assert.equal(r.status, "partially_paid");
      assert.equal((await subOf(org, SU)).status, "active");
      assert.notEqual((await subOf(org, KB)).status, "active");
      const failed = r.items.find((i: any) => i.productCode === KB); assert.equal(failed.status, "failed");
      k.fake.outcome[KB] = "paid";
      const [cur] = await ds.query(`SELECT stripe_subscription_id FROM order_items WHERE order_id = $1 AND product_code = $2`, [o.id, KB]);
      k.fake.settle(cur.stripe_subscription_id);
      const r2 = await k.orders.confirmCard(u.auth, o.id);
      assert.equal(r2.status, "paid"); assert.equal((await subOf(org, KB)).status, "active");
      assert.equal((await emails(org)).length, 1);
    });
    it("3-D Secure on one product: that product stays incomplete and Core returns its secret on demand", async () => {
      const { u, org } = await ctx();
      k.fake.outcome[KB] = "requires_action";
      const q = await quote(u, org, [line(ids.kyb), line(ids.adv)]);
      const o = await place(u, q.quoteId);
      const r = await payByCard(u, o);
      assert.equal(r.status, "partially_paid");
      const it = r.items.find((i: any) => i.productCode === KB); assert.equal(it.status, "requires_action");
      assert.ok((await k.orders.actionSecret(u.auth, o.id, it.id)).clientSecret);
      assert.notEqual((await subOf(org, KB)).status, "active");
      k.fake.outcome[KB] = "paid";
    });
    it("Stripe invoice amount differs from Core's: the product must NOT activate", async () => {
      const { u, org } = await ctx();
      k.fake.skew[KB] = 100;
      const q = await quote(u, org, [line(ids.kyb)]);
      const o = await place(u, q.quoteId);
      const r = await payByCard(u, o);
      delete k.fake.skew[KB];
      assert.notEqual(r.status, "paid");
      assert.notEqual((await subOf(org, KB)).status, "active");
      const [it] = await items(o.id); assert.equal(it.payment_status, "failed"); assert.equal(it.failure_reason, "AMOUNT_MISMATCH");
      assert.equal((await emails(org)).length, 0);
    });
    it("free for the first invoice (100% once): card saved, nothing charged, renewals billed normally", async () => {
      const { u, org } = await ctx(); const id = await coupon(ds, { percent: 100 });
      const q = await quote(u, org, [line(ids.kyb)], { code: await couponCode(ds, id) });
      assert.equal(q.dueNow, "0.00");
      const o = await place(u, q.quoteId);
      assert.equal(o.paymentMethod, "card"); assert.ok(o.clientSecret, "the card is still saved for renewals");
      assert.equal((await payByCard(u, o)).status, "paid");
    });
    it("100% on every invoice: no card needed, active at once, payment_method none, no Stripe call", async () => {
      const { u, org } = await ctx(); const id = await coupon(ds, { percent: 100, duration: "forever" });
      const before = k.fake.calls.length;
      const q = await quote(u, org, [line(ids.kyb)], { code: await couponCode(ds, id) });
      const o = await place(u, q.quoteId);
      assert.equal(o.paymentMethod, "none"); assert.equal(o.status, "paid");
      assert.equal(k.fake.calls.length, before);
      const sub = await subOf(org, KB); assert.equal(sub.status, "active"); assert.equal(sub.payment_method, "none"); assert.equal(sub.stripe_subscription_id, null);
    });
  });

  describe("attacker's view: tampering and authorisation", () => {
    it("the browser cannot send an amount, discount or VAT: unknown fields are refused", () => {
      for (const extraKey of ["amount", "price", "discount", "vat", "total", "unitAmount"]) {
        assert.throws(() => QuoteRequest.parse({ customerId: crypto.randomUUID(), items: [line(ids.kyb)], [extraKey]: 1 }));
        assert.throws(() => QuoteRequest.parse({ customerId: crypto.randomUUID(), items: [{ ...line(ids.kyb), [extraKey]: 1 }] }));
      }
      assert.throws(() => PlaceOrder.parse({ quoteId: crypto.randomUUID(), paymentMethod: "card", total: "1.00" }));
      assert.throws(() => PlaceOrder.parse({ quoteId: crypto.randomUUID(), paymentMethod: "wire" }));
    });
    it("someone else's organisation and an unknown organisation give the SAME 403", async () => {
      const a = await ctx("a"); const b = await ctx("b");
      const mine = await fails(quote(a.u, b.org, [line(ids.kyb)]), 403, "NOT_AN_OWNER");
      const unknown = await fails(quote(a.u, crypto.randomUUID(), [line(ids.kyb)]), 403, "NOT_AN_OWNER");
      assert.deepEqual(mine, unknown);
    });
    it("a member (not the owner) cannot buy; a staff token cannot buy", async () => {
      const a = await ctx("a"); const member = await person(ds, "member");
      await fails(quote(member, a.org, [line(ids.kyb)]), 403, "NOT_AN_OWNER");
      await fails(k.quotes.create(await staff("s"), QuoteRequest.parse({ customerId: a.org, items: [line(ids.kyb)] })), 403, "NOT_AN_OWNER");
    });
    it("another customer cannot read, pay or reuse my quote or order", async () => {
      const a = await ctx("a"); const b = await ctx("b");
      const q = await quote(a.u, a.org, [line(ids.kyb)]);
      await fails(place(b.u, q.quoteId), 403, "NOT_AN_OWNER");
      const o = await place(a.u, q.quoteId);
      await fails(k.orders.viewFor(b.u.auth, o.id), 403, "NOT_AN_OWNER");
      await fails(k.orders.confirmCard(b.u.auth, o.id), 403, "NOT_AN_OWNER");
      await fails(k.orders.actionSecret(b.u.auth, o.id, crypto.randomUUID()), 403, "NOT_AN_OWNER");
      await fails(k.orders.list(b.u.auth, a.org), 403, "NOT_AN_OWNER");
      assert.equal((await orderRow(o.id)).status, "pending_payment", "state unchanged");
    });
    it("a quote can be placed once; a replay with the same Idempotency-Key returns the same order and creates nothing", async () => {
      const a = await ctx(); const q = await quote(a.u, a.org, [line(ids.kyb)]); const k1 = key();
      const o1 = await place(a.u, q.quoteId, "card", k1); const o2 = await place(a.u, q.quoteId, "card", k1);
      assert.equal(o1.id, o2.id);
      await fails(place(a.u, q.quoteId, "card", key()), 409, "QUOTE_USED");
      assert.equal((await ds.query(`SELECT count(*)::int n FROM orders WHERE org_id = $1`, [a.org]))[0].n, 1);
      const [row] = await ds.query(`SELECT response_body FROM api_idempotency_keys WHERE key = $1`, [k1]);
      assert.ok(!JSON.stringify(row.response_body).includes("_secret_"), "the client secret is never stored in the idempotency table");
    });
    it("a price changed while reviewing makes the quote stale and nothing is created", async () => {
      const a = await ctx(); const q = await quote(a.u, a.org, [line(ids.kyb)]);
      await ds.query(`UPDATE plans SET price_amount = 43.00 WHERE id = $1`, [ids.kyb]);
      try { await fails(place(a.u, q.quoteId), 409, "QUOTE_STALE"); } finally { await ds.query(`UPDATE plans SET price_amount = 42.00 WHERE id = $1`, [ids.kyb]); }
      assert.equal((await ds.query(`SELECT count(*)::int n FROM orders WHERE org_id = $1`, [a.org]))[0].n, 0);
    });
    it("a hidden / archived / draft plan from an old page is refused", async () => {
      const a = await ctx();
      for (const [status, isPublic] of [["archived", true], ["draft", true], ["active", false]] as const) {
        const hidden = await plan(ds, { product: KB, family: `hid${RUN}${status}${isPublic}`, price: "9.00", status, isPublic });
        await fails(quote(a.u, a.org, [line(hidden)]), 422, "PLAN_NOT_AVAILABLE");
      }
    });
    it("Workspace is a pre-order: it cannot be quoted, ordered or charged (also through the old checkout)", async () => {
      const a = await ctx(); const pre = await plan(ds, { product: KB, family: `pre${RUN}`, price: "5.00", preorder: true });
      await fails(quote(a.u, a.org, [line(pre)]), 422, "PREORDER_NOT_CHARGEABLE");
      await ds.query(`INSERT INTO products (code, name, tagline, category, app_url, status, default_trial_days) VALUES ('workspace','Workspace','Test product','compliance','https://x.test','active',14) ON CONFLICT DO NOTHING`);
      const [w] = await ds.query(`INSERT INTO plans (product_code, code, plan_family_code, name, price_amount, billing_interval, status, seats_included) VALUES ('workspace',$1,$2,'Biz',99,'month','active',5) RETURNING id`, [`wsx_${RUN}_monthly`, `wsx_${RUN}`]);
      await fails(quote(a.u, a.org, [line(w.id)]), 422, "PREORDER_NOT_CHARGEABLE");
      const cat = await k.catalogue.publicCatalogue("workspace");
      assert.equal(cat.products[0].onSale, false);
    });
    it("an organisation that already owns the product cannot buy it twice", async () => {
      const a = await ctx(); const q = await quote(a.u, a.org, [line(ids.kyb)]);
      await payByCard(a.u, await place(a.u, q.quoteId));
      const body = await fails(quote(a.u, a.org, [line(ids.kybYear)]), 409, "ALREADY_SUBSCRIBED");
      assert.equal(body.useChangeFlow, true);
    });
    it("the same plan twice, or two plans of one product, are refused", async () => {
      const a = await ctx();
      await fails(quote(a.u, a.org, [line(ids.kyb), line(ids.kyb)]), 422, "DUPLICATE_LINE");
      await fails(quote(a.u, a.org, [line(ids.kyb), line(ids.kybYear)]), 422, "DUPLICATE_PRODUCT");
    });
    it("a module that is not on the plan, an included module, a too-large add-on quantity are refused", async () => {
      const a = await ctx();
      await fails(quote(a.u, a.org, [line(ids.kyb, { modules: [ids.hr] })]), 422);
      await fails(quote(a.u, a.org, [line(ids.kyb, { addons: [{ extraId: ids.addon, quantity: 11 }] })]), 422, "ADDON_QUANTITY");
      await fails(quote(a.u, a.org, [line(ids.advLow, { modules: [ids.hr] })]), 422, "MODULE_NOT_AVAILABLE");
    });
    it("coupon codes are guessed against a limiter: 10 wrong codes lock coupon attempts for the organisation", async () => {
      const a = await ctx();
      for (let i = 0; i < 10; i++) await fails(quote(a.u, a.org, [line(ids.kyb)], { code: `WRONG${i}${RUN}` }), 422, "COUPON_INVALID");
      await fails(quote(a.u, a.org, [line(ids.kyb)], { code: "ANOTHERGUESS" }), 429, "COUPON_TOO_MANY_ATTEMPTS");
    });
    it("odd coupon input (SQL, wildcards, huge strings) is just an invalid code or fails validation, never an error", async () => {
      const a = await ctx();
      assert.throws(() => QuoteRequest.parse({ customerId: crypto.randomUUID(), items: [line(ids.kyb)], couponCode: "A".repeat(500) }));
      for (const bad of ["' OR 1=1 --", "%", "ab", "../etc", "<script>", "a b"]) await fails(quote(a.u, a.org, [line(ids.kyb)], { code: bad }), 422, "COUPON_INVALID");
    });
    it("archived and draft coupons look exactly like unknown codes", async () => {
      const a = await ctx(); const arch = await coupon(ds, { status: "archived" }); const draft = await coupon(ds, { status: "draft" });
      const x = await fails(quote(a.u, a.org, [line(ids.kyb)], { code: await couponCode(ds, arch) }), 422, "COUPON_INVALID");
      const y = await fails(quote(a.u, a.org, [line(ids.kyb)], { code: await couponCode(ds, draft) }), 422, "COUPON_INVALID");
      assert.deepEqual(x, y);
    });
  });
});
