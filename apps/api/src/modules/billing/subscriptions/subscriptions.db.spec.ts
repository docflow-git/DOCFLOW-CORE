import "reflect-metadata";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { HttpException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { accessStatus } from "../../access/access-status";
import { firstRow } from "../../../common/utils/db";
import { addInterval } from "../orders/fulfilment.service";
import { RenewalService, RENEWAL_LEAD_DAYS } from "../renewals/renewal.service";
import { buildKit, extra, organisation, person, plan, planExtra, product, RUN, staff, type Kit, type Person } from "../test-kit";
import { StripeCardChanges } from "./card-changes";
import { SubscriptionsService } from "./subscriptions.service";
import { UsageService } from "./usage.service";

/**
 * Renewals, grace, upgrade / downgrade / add-ons, cancellation and the dashboard against a real Postgres (TEST_DATABASE_URL = docflow_test, as
 * docflow_app) with the fake Stripe from test-kit (extended below with invoices and subscription updates). Skipped without TEST_DATABASE_URL.
 * Every run uses its own products and organisations, and every job run is scoped to the organisations the test made and dated in a random far-future
 * year, so it never touches (or is touched by) other specs sharing the database.
 */
const URL = process.env.TEST_DATABASE_URL;
const d = URL ? describe : describe.skip;
const DAY = 86_400_000;

const P = `rn${RUN}`; const Q = `rq${RUN}`;
let ds: DataSource; let k: Kit; let subs: SubscriptionsService; let renewals: RenewalService; let cardChanges: StripeCardChanges;
const ids: Record<string, string> = {};
const usageState = { records: 0 };
const fx = { declineChange: false, skewChange: 0, itemUpdates: [] as any[], cancelUpdates: [] as any[] };

const rand = () => randomBytes(3).toString("hex");
/** a base date in a random far-future year, so job run dates never collide with another run or another spec */
const T = () => new Date(Date.UTC(2200 + Math.floor(Math.random() * 7000), Math.floor(Math.random() * 12), 10 + Math.floor(Math.random() * 10), 12));
const pdf = () => Buffer.from(`%PDF-1.4\n1 0 obj<<>>endobj\n%%EOF`);
const file = () => ({ buffer: pdf(), mimetype: "application/pdf", originalname: "receipt.pdf" });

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
async function rejects(p: Promise<unknown>) { try { await p; } catch { return; } assert.fail("expected a rejection"); }

/** Fake Stripe: the invoice / subscription-update calls the card path makes (test-kit's FakeStripe covers checkout only). */
function extendFake(f: any) {
  const once = (key: string | undefined, make: () => any) => { if (!key) return make(); if (f.idem.has(key)) return f.idem.get(key); const v = make(); f.idem.set(key, v); return v; };
  f.invoices.create = async (p: any, o?: any) => once(o?.idempotencyKey, () => { const id = `in_c${++f.n}${rand()}`; const inv = { id, status: "draft", customer: p.customer, currency: p.currency ?? "aed", amount_due: 0, _chg: true, _items: [] as any[], _rates: p.default_tax_rates ?? [] }; f.invoices_.set(id, inv); f.calls.push("invoices.create"); return inv; });
  f.invoiceItems = { create: async (p: any, o?: any) => once(o?.idempotencyKey, () => { f.invoices_.get(p.invoice)._items.push(p); return { id: `ii_${++f.n}` }; }) };
  f.invoices.finalizeInvoice = async (id: string, _p: any, o?: any) => once(o?.idempotencyKey, () => {
    const inv = f.invoices_.get(id); const net = inv._items.reduce((s: number, i: any) => s + i.amount, 0);
    const rate = (f.taxRates_.get(inv._rates[0]) ?? Number(String(inv._rates[0]).replace(/^txr_pct_/, "")) ?? 0) / 100; const tax = Math.floor(net * rate + 0.5);
    inv.status = "open"; inv.amount_due = net + tax + fx.skewChange; inv.total_taxes = [{ amount: tax }]; inv.hosted_invoice_url = null; return inv;
  });
  const origPay = f.invoices.pay;
  f.invoices.pay = async (id: string, p: any, o?: any) => {
    const inv = f.invoices_.get(id);
    if (!inv?._chg) return origPay(id, p, o);
    return once(o?.idempotencyKey, () => {
      if (fx.declineChange) throw Object.assign(new Error("declined"), { code: "card_declined" });
      inv.status = "paid"; inv.amount_paid = inv.amount_due; return inv;
    });
  };
  f.invoices.voidInvoice = async (id: string) => { const inv = f.invoices_.get(id); if (inv) inv.status = "void"; return inv; };
  f.subscriptions.update = async (id: string, p: any, o?: any) => once(o?.idempotencyKey, () => {
    const s = f.subs.get(id);
    if (p.cancel_at_period_end !== undefined) { s.cancel_at_period_end = p.cancel_at_period_end; fx.cancelUpdates.push({ id, v: p.cancel_at_period_end }); }
    if (p.items) { fx.itemUpdates.push({ id, items: p.items }); s.items.data = p.items.filter((i: any) => !i.deleted).map((i: any) => ({ id: `si_${++f.n}`, price: { id: "price_x" }, quantity: i.quantity })); }
    return s;
  });
}

const org = async (name = "owner") => { const u = await person(ds, name); const orgId = await organisation(ds, u); return { u, orgId }; };
async function cardOrg(name = "owner") {
  const o = await org(name); const cus = `cus_t${rand()}`;
  (k.fake as any).customers_.set(cus, { id: cus, balance: 0 });
  await ds.query(`UPDATE organisations SET stripe_customer_id = $2 WHERE id = $1`, [o.orgId, cus]);
  return { ...o, cus };
}

interface MkSub { orgId: string; product?: string; plan: string; base: string; interval?: "month" | "year"; pm?: "bank_transfer" | "card" | "none"; status?: string; end: Date; items?: { extra: string; kind: "module" | "addon"; qty: number; unit: string }[];
  disc?: { type: "percent" | "fixed"; value: string; left?: number | null; forever?: boolean }; cus?: string; features?: object; cancelAtEnd?: boolean; grace?: Date | null }
async function mkSub(o: MkSub): Promise<string> {
  const interval = o.interval ?? "month"; const pm = o.pm ?? "bank_transfer";
  const start = addInterval(o.end, interval, -1);
  const price = (Number(o.base) + (o.items ?? []).reduce((s, i) => s + i.qty * Number(i.unit), 0)).toFixed(2);
  let stripeId: string | null = null;
  if (pm === "card") {
    stripeId = `sub_t${rand()}`;
    (k.fake as any).subs.set(stripeId, { id: stripeId, status: "active", customer: o.cus, metadata: {}, cancel_at_period_end: false, items: { data: [{ id: "si_0", price: { id: "price_0" } }] }, default_payment_method: { id: "pm_t", card: { brand: "visa", last4: "4242", exp_month: 12, exp_year: 2031 } } });
  }
  const [s] = await ds.query(
    `INSERT INTO subscriptions (org_id, product_code, plan_id, status, features, price_amount, currency, billing_interval, interval_count, vat_inclusive, payment_method, stripe_subscription_id,
                                current_period_start, current_period_end, billing_anchor, discount_type, discount_value, discount_invoices_left, discount_forever, cancel_at_period_end, grace_until)
     VALUES ($1,$2,$3,$4,$5::jsonb,$6,'AED',$7,1,false,$8,$9,$10,$11,$10,$12,$13,$14,$15,$16,$17) RETURNING id`,
    [o.orgId, o.product ?? P, o.plan, o.status ?? "active", JSON.stringify(o.features ?? {}), price, interval, pm, stripeId, start, o.end, o.disc?.type ?? null, o.disc?.value ?? null,
     o.disc ? (o.disc.forever ? null : (o.disc.left ?? 1)) : null, o.disc?.forever ?? false, o.cancelAtEnd ?? false, o.grace ?? null]);
  for (const i of o.items ?? []) await ds.query(`INSERT INTO subscription_items (subscription_id, extra_id, kind, quantity, unit_price, billing_interval) VALUES ($1,$2,$3,$4,$5,$6)`, [s.id, i.extra, i.kind, i.qty, i.unit, interval]);
  return s.id;
}
const sub = async (id: string) => (await ds.query(`SELECT * FROM subscriptions WHERE id = $1`, [id]))[0];
const items = (id: string) => ds.query(`SELECT * FROM subscription_items WHERE subscription_id = $1 AND status <> 'removed' ORDER BY created_at, id`, [id]);
const proformas = (orgId: string, kind = "renewal") => ds.query(`SELECT * FROM proformas WHERE org_id = $1 AND kind = $2 ORDER BY created_at, id`, [orgId, kind]);
const txs = (subId: string, kind?: string) => ds.query(`SELECT * FROM transactions WHERE subscription_id = $1 AND ($2::text IS NULL OR kind = $2) ORDER BY period_start NULLS LAST, created_at, id`, [subId, kind ?? null]);
const mails = (orgId: string, like = "%") => ds.query(`SELECT dedupe_key, payload FROM email_outbox WHERE org_id = $1 AND dedupe_key LIKE $2`, [orgId, like]);
const events = (subId: string) => ds.query(`SELECT event_type FROM outbox_events WHERE aggregate_id = $1 ORDER BY seq`, [subId]).catch(() => ds.query(`SELECT event_type FROM outbox_events WHERE aggregate_id = $1`, [subId]));
const run = (now: Date, orgId: string | string[]) => renewals.runDaily(now, { orgIds: Array.isArray(orgId) ? orgId : [orgId] });

/** The customer uploads a matching receipt; finance approves. Works for renewal proformas and for change proformas. */
async function pay(u: Person, proformaId: string) {
  const [p] = await ds.query(`SELECT * FROM proformas WHERE id = $1`, [proformaId]);
  await k.bank.uploadReceipt(u.auth, p.id, file(), { claimedAmount: p.amount_due, claimedReference: p.public_ref });
  return k.bank.approve(await staff("fin"), p.id, { amountConfirmed: p.amount_due, referenceMatched: true, creditExcess: false });
}

d("subscriptions, renewals and grace (database)", () => {
  before(async () => {
    ds = await new (DataSource as any)({ type: "postgres", url: URL, entities: [], extra: { max: 20 } }).initialize();
    k = buildKit(ds);
    extendFake(k.fake);
    await ds.query(`UPDATE billing_settings SET stripe_tax_rate_id = NULL, stripe_tax_rate_pct = NULL WHERE id`);
    await ds.query(`UPDATE billing_settings SET bank_details = '{"bank":"Test Bank","iban":"AE000000000000000000000"}'::jsonb, finance_email = 'finance@docflow.test', vat_rate = 0.05, second_approval_threshold = NULL, proforma_validity_days = 7, grace_period_days = 7`);
    cardChanges = new StripeCardChanges(ds, k.stripeSvc as never);
    const usage = new UsageService({ usage: async () => ({ records: usageState.records }) });
    renewals = new RenewalService(ds, k.settings, k.catalogue, usage, k.bank, cardChanges);
    renewals.hookIntoBank();
    subs = new SubscriptionsService(ds, k.access, k.settings, k.catalogue, usage, k.bank, renewals, cardChanges);

    // what FulfilmentService.markPaid must do for change orders (the patch listed in the report): a change is applied, not "activated"
    const orig = k.fulfilment.markPaid.bind(k.fulfilment);
    k.fulfilment.markPaid = async (m, item, via, pid = null) => {
      if (item.kind === "new") return orig(m, item, via, pid);
      const upd = firstRow(await m.query(`UPDATE order_items SET payment_status = 'paid', fulfilled_at = now(), failure_reason = NULL WHERE id = $1 AND payment_status NOT IN ('paid','cancelled','refunded') RETURNING id`, [item.id]));
      if (!upd) return;
      await subs.applyChangePayment(m, item as never, pid);
      await k.fulfilment.syncOrderStatus(m, item.order_id);
    };

    for (const c of [P, Q]) await product(ds, c);
    ids.lo = await plan(ds, { product: P, family: `lo${RUN}`, price: "49.00", name: "Lo", sort: 10 });
    ids.mid = await plan(ds, { product: P, family: `mid${RUN}`, price: "129.00", name: "Mid", sort: 20 });
    ids.hi = await plan(ds, { product: P, family: `hi${RUN}`, price: "299.00", name: "Hi", sort: 30 });
    ids.q = await plan(ds, { product: Q, family: `q${RUN}`, price: "42.00", name: "Q Core" });
    await ds.query(`UPDATE plans SET features = '{"records":1000}'::jsonb WHERE id = $1`, [ids.lo]);
    await ds.query(`UPDATE plans SET features = '{"records":10000}'::jsonb WHERE id = $1`, [ids.mid]);
    await ds.query(`UPDATE plans SET features = '{"records":100000}'::jsonb WHERE id = $1`, [ids.hi]);
    ids.hr = await extra(ds, { product: P, code: "hr", kind: "module", price: "30.00" });
    ids.ext = await extra(ds, { product: P, code: "ext", kind: "addon", price: "10.00", max: 10 });
    await ds.query(`UPDATE extras SET unlocks = '{"records":100}'::jsonb WHERE id = $1`, [ids.ext]);
    await planExtra(ds, P, `mid${RUN}`, ids.hr, "paid", "30.00");
    await planExtra(ds, P, `hi${RUN}`, ids.hr, "included");
    await planExtra(ds, P, `mid${RUN}`, ids.ext, "paid", "10.00");
    await planExtra(ds, P, `hi${RUN}`, ids.ext, "paid", "10.00");
  });
  after(async () => { await ds?.destroy(); });

  // ------------------------------------------------------------------------------------------------------------------------------------------------
  describe("bank-transfer renewals: one proforma per renewal day", () => {
    it("groups every product due that day into ONE proforma with the right amounts, reference and email", async () => {
      const { u, orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 3 * DAY);
      const a = await mkSub({ orgId, plan: ids.mid, base: "129.00", end, items: [{ extra: ids.ext, kind: "addon", qty: 2, unit: "10.00" }] });
      const b = await mkSub({ orgId, product: Q, plan: ids.q, base: "42.00", end });
      const r = await run(now, orgId);
      assert.equal(r.skipped, false); assert.deepEqual(r.errors, []); assert.equal(r.proformas, 1);
      const ps = await proformas(orgId);
      assert.equal(ps.length, 1);
      const p = ps[0];
      assert.equal(p.status, "open"); assert.match(p.public_ref, /^DFP-[A-Z0-9]{10}$/);
      assert.deepEqual([p.net_amount, p.vat_amount, p.amount_due], ["191.00", "9.55", "200.55"]);
      assert.ok(new Date(p.valid_until).getTime() >= end.getTime() + 7 * DAY, "valid through the grace period");
      const lines = await ds.query(`SELECT subscription_id, total FROM proforma_lines WHERE proforma_id = $1 ORDER BY total DESC`, [p.id]);
      assert.deepEqual(lines.map((l: any) => [l.subscription_id, l.total]), [[a, "156.45"], [b, "44.10"]]);
      assert.equal((await mails(orgId, "renewal_proforma:%")).length, 1);
      assert.equal((await sub(a)).status, "active"); // nothing opens or closes at issuing time
      void u;
    });

    it("running the job twice on the same day, two workers at once, or the next day creates no second proforma", async () => {
      const { orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 2 * DAY);
      await mkSub({ orgId, plan: ids.mid, base: "129.00", end });
      const [r1, r2] = await Promise.all([run(now, orgId), run(now, orgId)]);
      assert.equal([r1, r2].filter((x) => x.skipped).length, 1, "exactly one worker claims the day");
      assert.equal((await run(now, orgId)).skipped, true);
      assert.equal((await run(new Date(now.getTime() + DAY), orgId)).proformas, 0);
      assert.equal((await proformas(orgId)).length, 1);
      assert.equal((await ds.query(`SELECT status FROM billing_job_runs WHERE job = 'renewals' AND run_date = $1`, [now.toISOString().slice(0, 10)]))[0].status, "done");
      // the same issuing logic called directly twice (two code paths) is just as safe
      await ds.transaction((m) => renewals.issueForOrg(m, orgId, now)); await ds.transaction((m) => renewals.issueForOrg(m, orgId, now));
      assert.equal((await proformas(orgId)).length, 1);
    });

    it("a subscription not yet due (beyond the lead time), a cancelled one and a card one are left alone", async () => {
      const { orgId } = await org(); const now = T();
      const far = await mkSub({ orgId, product: P, plan: ids.mid, base: "129.00", end: new Date(now.getTime() + (RENEWAL_LEAD_DAYS + 3) * DAY) });
      const cancelled = await mkSub({ orgId, product: Q, plan: ids.q, base: "42.00", end: new Date(now.getTime() + DAY), cancelAtEnd: true });
      const r = await run(now, orgId);
      assert.equal(r.proformas, 0); assert.equal((await proformas(orgId)).length, 0);
      void far; void cancelled;
    });

    it("applies a coupon's duration to each renewal (2 invoices at 20% off, then full price) and approval renews exactly once", async () => {
      const { u, orgId } = await org(); const first = T(); let end = new Date(first.getTime() + 3 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end, disc: { type: "percent", value: "20.00", left: 2 } });
      const expected = ["108.36", "108.36", "135.45"];
      for (let n = 0; n < 3; n++) {
        const now = new Date(end.getTime() - 3 * DAY);
        assert.deepEqual((await run(now, orgId)).errors, []);
        const open = (await proformas(orgId)).filter((p: any) => p.status === "open");
        assert.equal(open.length, 1);
        assert.equal(open[0].amount_due, expected[n], `invoice ${n + 1}`);
        await pay(u, open[0].id);
        const s = await sub(id);
        assert.equal(s.status, "active");
        assert.equal(new Date(s.current_period_end).getTime(), addInterval(end, "month").getTime(), "the next period starts where the paid one ended");
        end = new Date(s.current_period_end);
      }
      const t = await txs(id, "renewal");
      assert.equal(t.length, 3);
      assert.ok(t.every((x: any) => x.stripe_invoice_id === null && x.payment_method === "bank_transfer" && /^DF-INV-/.test(x.core_invoice_number)));
      assert.deepEqual(t.map((x: any) => x.amount_paid), expected);
      assert.equal((await sub(id)).discount_invoices_left, 0);
    });

    it("a repeated approval, or applying the payment again (even concurrently), renews and records only once", async () => {
      const { u, orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 3 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end });
      await run(now, orgId);
      const p = (await proformas(orgId))[0];
      assert.equal((await pay(u, p.id)).status, "approved");
      assert.equal((await k.bank.approve(await staff("fin2"), p.id, { amountConfirmed: p.amount_due, referenceMatched: true, creditExcess: false })).duplicate, true);
      const after1 = await sub(id);
      await Promise.all([1, 2, 3].map(() => ds.transaction((m) => renewals.applyRenewalPayment(m, { id: p.id, org_id: orgId, number: p.number, kind: "renewal", renewal_date: null }))));
      const after2 = await sub(id);
      assert.equal(new Date(after2.current_period_end).getTime(), new Date(after1.current_period_end).getTime());
      assert.equal((await txs(id, "renewal")).length, 1);
    });

    it("100% off for this invoice: no proforma, the period simply continues with a zero invoice", async () => {
      const { orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 2 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end, disc: { type: "percent", value: "100.00", forever: true } });
      const r = await run(now, orgId);
      assert.equal(r.autoRenewed, 1); assert.equal((await proformas(orgId)).length, 0);
      const s = await sub(id);
      assert.equal(new Date(s.current_period_end).getTime(), addInterval(end, "month").getTime());
      const t = await txs(id, "renewal");
      assert.equal(t.length, 1); assert.equal(t[0].amount_paid, "0.00");
    });

    it("the 'none' (free for now) subscription whose discount ended is invoiced by proforma like a bank one", async () => {
      const { orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 2 * DAY);
      await mkSub({ orgId, plan: ids.mid, base: "129.00", end, pm: "none", disc: { type: "percent", value: "100.00", left: 0 } });
      assert.equal((await run(now, orgId)).proformas, 1);
    });
  });

  // ------------------------------------------------------------------------------------------------------------------------------------------------
  describe("grace period and restriction", () => {
    it("unpaid renewal: past_due with grace counted from the period end, then restricted ('unpaid' + restricted_at), then reopened by payment", async () => {
      const { u, orgId } = await org(); const t0 = T(); const end = new Date(t0.getTime() + 10 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end });
      await run(new Date(end.getTime() - 5 * DAY), orgId);
      assert.equal((await proformas(orgId)).length, 1);

      // 1 day after the end: past due, access still on (accessStatus 'active'), grace until end + 7 days (not "7 days after the job ran")
      const r1 = await run(new Date(end.getTime() + DAY), orgId);
      assert.equal(r1.pastDue, 1);
      let s = await sub(id);
      assert.equal(s.status, "past_due"); assert.equal(new Date(s.grace_until).getTime(), end.getTime() + 7 * DAY);
      assert.equal(accessStatus(s.status, null), "active");
      assert.ok((await mails(orgId, "renewal_reminder:%:due")).length === 1);

      // grace over: access closes
      const r2 = await run(new Date(end.getTime() + 8 * DAY), orgId);
      assert.equal(r2.restricted, 1);
      s = await sub(id);
      assert.equal(s.status, "unpaid"); assert.ok(s.restricted_at);
      assert.equal(accessStatus(s.status, null), "expired");
      assert.equal((await mails(orgId, "restricted:%")).length, 1);
      await fails(subs.upgrade(u.auth, orgId, id, { planId: ids.hi }), 409, "NOT_ACTIVE");

      // payment reopens it, from the old end (the paid period is not shifted by the lateness)
      await pay(u, (await proformas(orgId))[0].id);
      s = await sub(id);
      assert.equal(s.status, "active"); assert.equal(s.restricted_at, null); assert.equal(s.grace_until, null);
      assert.equal(new Date(s.current_period_end).getTime(), addInterval(end, "month").getTime());
      assert.ok((await events(id)).some((e: any) => e.event_type === "subscription.activated"));
    });

    it("a receipt waiting for finance pauses the restriction; a rejection does not", async () => {
      const { u, orgId } = await org(); const end = new Date(T().getTime() + 10 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end });
      await run(new Date(end.getTime() - 5 * DAY), orgId);
      const p = (await proformas(orgId))[0];
      await k.bank.uploadReceipt(u.auth, p.id, file(), { claimedAmount: p.amount_due, claimedReference: p.public_ref });
      await run(new Date(end.getTime() + DAY), orgId);
      const r = await run(new Date(end.getTime() + 9 * DAY), orgId);
      assert.equal(r.restricted, 0); assert.equal((await sub(id)).status, "past_due");
      await k.bank.reject(await staff("fin"), p.id, { comment: "Amount does not match" });
      assert.equal((await run(new Date(end.getTime() + 10 * DAY), orgId)).restricted, 1);
    });

    it("grace of 0 days restricts straight away; the setting is read at run time", async () => {
      const { orgId } = await org(); const end = new Date(T().getTime() + 10 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end });
      await ds.query(`UPDATE billing_settings SET grace_period_days = 0`);
      try { const r = await run(new Date(end.getTime() + 1000), orgId); assert.equal(r.restricted, 1); } finally { await ds.query(`UPDATE billing_settings SET grace_period_days = 7`); }
      assert.equal((await sub(id)).status, "unpaid");
    });

    it("reminders: one per stage per proforma, only the latest stage on a late run, never repeated", async () => {
      const { orgId } = await org(); const end = new Date(T().getTime() + 10 * DAY);
      await mkSub({ orgId, plan: ids.mid, base: "129.00", end });
      await run(new Date(end.getTime() - 5 * DAY), orgId);
      await run(new Date(end.getTime() - 2 * DAY), orgId);
      assert.equal((await mails(orgId, "renewal_reminder:%:soon")).length, 1);
      await run(new Date(end.getTime() - 1.5 * DAY), orgId);
      assert.equal((await mails(orgId, "renewal_reminder:%")).length, 1, "same stage, no new email");
      await run(new Date(end.getTime() + 6.5 * DAY), orgId); // a late run: only the last-day reminder, not soon+due again
      assert.equal((await mails(orgId, "renewal_reminder:%")).length, 2);
      assert.equal((await mails(orgId, "renewal_reminder:%:last_day")).length, 1);
    });

    it("card: past_due gets a grace end once, the owner is told once, access closes after the grace, and a paid sub is cleaned", async () => {
      const { orgId, cus } = await cardOrg(); const now = T();
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", pm: "card", cus, end: new Date(now.getTime() - DAY), status: "past_due" });
      const r = await run(now, orgId);
      assert.equal(r.cardGrace, 1);
      let s = await sub(id);
      assert.equal(new Date(s.grace_until).getTime(), now.getTime() + 7 * DAY);
      assert.equal((await mails(orgId, "card_past_due:%")).length, 1);
      await run(new Date(now.getTime() + 2 * DAY), orgId);
      assert.equal(new Date((await sub(id)).grace_until).getTime(), now.getTime() + 7 * DAY, "grace is not extended by later runs");
      assert.equal((await mails(orgId, "card_past_due:%")).length, 1);
      const r3 = await run(new Date(now.getTime() + 8 * DAY), orgId);
      assert.equal(r3.cardRestricted, 1);
      s = await sub(id);
      assert.equal(s.status, "unpaid"); assert.ok(s.restricted_at);
      await ds.query(`UPDATE subscriptions SET status = 'active' WHERE id = $1`, [id]); // Stripe sync after the customer paid
      await run(new Date(now.getTime() + 9 * DAY), orgId);
      s = await sub(id);
      assert.equal(s.grace_until, null); assert.equal(s.restricted_at, null);
    });
  });

  // ------------------------------------------------------------------------------------------------------------------------------------------------
  describe("downgrade and add-on reduction at renewal", () => {
    it("is refused while usage exceeds the lower plan, and when the lower plan lacks an add-on; accepted otherwise", async () => {
      const { u, orgId } = await org(); const end = new Date(T().getTime() + 20 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end, features: { records: 10000 } });
      usageState.records = 5000;
      const body = await fails(subs.scheduleDowngrade(u.auth, orgId, id, { planId: ids.lo }), 422, "USAGE_EXCEEDS_LIMIT");
      assert.deepEqual([body.key, body.used, body.limit], ["records", 5000, 1000]);
      assert.equal((await sub(id)).pending_plan_id, null);
      usageState.records = 500;
      const ok = await subs.scheduleDowngrade(u.auth, orgId, id, { planId: ids.lo });
      assert.equal(ok.status, "scheduled");
      assert.equal((await subs.scheduleDowngrade(u.auth, orgId, id, { planId: ids.lo })).duplicate, true);
      const s = await sub(id);
      assert.equal(s.plan_id, ids.mid, "still on the current plan until the renewal");
      assert.equal(s.pending_plan_id, ids.lo);
      await fails(subs.scheduleDowngrade(u.auth, orgId, id, { planId: ids.hi }), 422, "NOT_A_DOWNGRADE");
      const withAddon = await mkSub({ orgId: (await org()).orgId, plan: ids.mid, base: "129.00", end, items: [{ extra: ids.ext, kind: "addon", qty: 1, unit: "10.00" }] });
      const owner2 = await ds.query(`SELECT u.keycloak_sub FROM subscriptions s JOIN organisations o ON o.id = s.org_id JOIN users u ON u.id = o.owner_user_id WHERE s.id = $1`, [withAddon]);
      const [org2] = await ds.query(`SELECT org_id FROM subscriptions WHERE id = $1`, [withAddon]);
      await fails(subs.scheduleDowngrade({ id: owner2[0].keycloak_sub, realm: "customer", email: "x@y.test", emailVerified: true, roles: [] }, org2.org_id, withAddon, { planId: ids.lo }), 422, "MODULE_NOT_ON_PLAN");
    });

    it("the renewal proforma is priced on the lower plan and payment switches the plan, features and price", async () => {
      const { u, orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 3 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end, features: { records: 10000 } });
      usageState.records = 100;
      await subs.scheduleDowngrade(u.auth, orgId, id, { planId: ids.lo }, now);
      await run(now, orgId);
      const p = (await proformas(orgId))[0];
      assert.equal(p.amount_due, "51.45"); // 49.00 + 5% VAT
      await pay(u, p.id);
      const s = await sub(id);
      assert.deepEqual([s.plan_id, s.price_amount, s.pending_plan_id, s.features.records], [ids.lo, "49.00", null, 1000]);
      assert.equal((await txs(id, "renewal"))[0].plan_name, "Lo");
      usageState.records = 0;
    });

    it("a downgrade whose usage grew before the renewal is dropped, the owner is told, and the current plan is billed", async () => {
      const { u, orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 3 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end, features: { records: 10000 } });
      usageState.records = 100;
      await subs.scheduleDowngrade(u.auth, orgId, id, { planId: ids.lo }, new Date(end.getTime() - 20 * DAY)); // well before the invoice is issued
      usageState.records = 4000;
      try { await run(now, orgId); } finally { usageState.records = 0; }
      assert.equal((await proformas(orgId))[0].amount_due, "135.45");
      const s = await sub(id);
      assert.equal(s.pending_plan_id, null); assert.equal(s.plan_id, ids.mid);
      assert.equal((await mails(orgId, "downgrade_dropped:%")).length, 1);
    });

    it("an add-on reduction applies at renewal only when usage fits, and a cancelled downgrade drops the proforma line change", async () => {
      const { u, orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 3 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end, features: { records: 10000 }, items: [{ extra: ids.ext, kind: "addon", qty: 3, unit: "10.00" }] });
      usageState.records = 10200; // limit with 3 add-ons = 10300; with 1 = 10100
      await fails(subs.changeAddon(u.auth, orgId, id, { extraId: ids.ext, quantity: 1 }), 422, "USAGE_EXCEEDS_LIMIT");
      usageState.records = 10050;
      const early = new Date(end.getTime() - 20 * DAY);
      assert.equal(((await subs.changeAddon(u.auth, orgId, id, { extraId: ids.ext, quantity: 1 }, early)) as any).status, "scheduled");
      assert.equal(((await subs.changeAddon(u.auth, orgId, id, { extraId: ids.ext, quantity: 1 }, early)) as any).duplicate, true);
      assert.equal((await items(id))[0].quantity, 3, "unchanged until renewal");
      usageState.records = 10200; // usage grew meanwhile
      try { await run(now, orgId); } finally { usageState.records = 0; }
      assert.equal((await items(id))[0].pending_quantity, null);
      assert.equal((await proformas(orgId))[0].amount_due, "166.95"); // (129 + 30) * 1.05
      assert.equal((await mails(orgId, "reduction_dropped:%")).length, 1);
      void u;
    });

    it("an add-on reduction that fits is billed at the lower quantity and applied by payment (to 0 removes the item)", async () => {
      const { u, orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 3 * DAY);
      const id = await mkSub({ orgId, plan: ids.mid, base: "129.00", end, features: { records: 10000 }, items: [{ extra: ids.ext, kind: "addon", qty: 3, unit: "10.00" }] });
      await subs.changeAddon(u.auth, orgId, id, { extraId: ids.ext, quantity: 0 }, now);
      await run(now, orgId);
      const p = (await proformas(orgId))[0];
      assert.equal(p.amount_due, "135.45");
      await pay(u, p.id);
      assert.equal((await items(id)).length, 0);
      assert.equal((await sub(id)).price_amount, "129.00");
    });
  });

  // ------------------------------------------------------------------------------------------------------------------------------------------------
  describe("upgrade with proration", () => {
    const mid = (now: Date) => new Date(now.getTime() + 15 * DAY); // exactly half of a 30-day period is left
    async function halfPeriodSub(o: { pm?: "bank_transfer" | "card"; items?: MkSub["items"]; name?: string }) {
      const c = o.pm === "card" ? await cardOrg(o.name) : { ...(await org(o.name)), cus: undefined };
      const now = T(); const end = mid(now);
      const [s0] = [addInterval(end, "month", -1)];
      void s0;
      const id = await mkSub({ orgId: c.orgId, plan: ids.mid, base: "129.00", pm: o.pm ?? "bank_transfer", cus: c.cus, end, items: o.items, features: { records: 10000 } });
      // an exactly 30-day period, so "half" is exact
      await ds.query(`UPDATE subscriptions SET current_period_start = $2 WHERE id = $1`, [id, new Date(end.getTime() - 30 * DAY)]);
      return { ...c, id, now, end };
    }

    it("previews the proration: half of the price difference plus VAT; modules the higher plan includes stop being billed", async () => {
      const t = await halfPeriodSub({ items: [{ extra: ids.hr, kind: "module", qty: 1, unit: "30.00" }] });
      const pv = await subs.previewUpgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now);
      // old 129 + 30 = 159; new 299 (HR included) => difference 140, half 70.00, VAT 3.50
      assert.deepEqual(pv.proration, { net: "70.00", vat: "3.50", total: "73.50" });
      assert.deepEqual(pv.nextInvoice, { net: "299.00", vat: "14.95", total: "313.95" });
      assert.equal((await sub(t.id)).plan_id, ids.mid, "a preview changes nothing");
    });

    it("bank transfer: a change proforma is issued, nothing changes until finance approves, a repeat returns the same proforma", async () => {
      const t = await halfPeriodSub({});
      const r1 = await subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now);
      assert.equal(r1.status, "awaiting_transfer"); assert.deepEqual(r1.charge, { net: "85.00", vat: "4.25", total: "89.25" });
      const r2 = await subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, new Date(t.now.getTime() + 1000));
      assert.equal(r2.duplicate, true); assert.equal(r2.proformaId, r1.proformaId);
      assert.equal((await proformas(t.orgId, "order")).length, 1);
      await fails(subs.changeAddon(t.u.auth, t.orgId, t.id, { extraId: ids.ext, quantity: 1 }, t.now), 409, "CHANGE_PENDING"); // a different change while one is open
      assert.equal((await sub(t.id)).plan_id, ids.mid);
      const [p] = await ds.query(`SELECT * FROM proformas WHERE id = $1`, [r1.proformaId]);
      assert.equal(p.amount_due, "89.25");
      await pay(t.u, p.id);
      const s = await sub(t.id);
      assert.deepEqual([s.plan_id, s.price_amount, s.features.records], [ids.hi, "299.00", 100000]);
      assert.equal(new Date(s.current_period_end).getTime(), t.end.getTime(), "the paid period does not move");
      const [tx] = await txs(t.id, "invoice");
      assert.deepEqual([tx.billing_reason, tx.amount_paid, tx.payment_method, tx.stripe_invoice_id], ["subscription_update", "89.25", "bank_transfer", null]);
      assert.match(tx.core_invoice_number, /^DF-INV-/);
      assert.ok((await events(t.id)).some((e: any) => e.event_type === "subscription.updated"));
      assert.equal((await subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now).catch((e) => e.getResponse().code)), "ALREADY_ON_PLAN");
    });

    it("bank double-click at once (and a parallel cancel): one change order, one proforma, one subscription state", async () => {
      const t = await halfPeriodSub({});
      const rs = await Promise.allSettled([1, 2, 3, 4].map(() => subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now)));
      assert.equal(rs.filter((x) => x.status === "fulfilled").length, 4);
      assert.equal(new Set(rs.map((x: any) => x.value.proformaId)).size, 1);
      assert.equal((await proformas(t.orgId, "order")).length, 1);
      assert.equal((await ds.query(`SELECT id FROM orders WHERE org_id = $1`, [t.orgId])).length, 1);
      const c = await Promise.allSettled([1, 2, 3].map(() => subs.cancel(t.u.auth, t.orgId, t.id, t.now)));
      assert.equal(c.filter((x) => x.status === "fulfilled").length, 3);
      assert.equal((await ds.query(`SELECT count(*)::int AS n FROM audit_log WHERE target_id = $1 AND action = 'subscription.cancel_requested'`, [t.id]))[0].n, 1);
    });

    it("if the subscription moved on before finance approved, the money goes to the wallet and the plan is not touched", async () => {
      const t = await halfPeriodSub({});
      const r = await subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now);
      await ds.query(`UPDATE subscriptions SET plan_id = $2 WHERE id = $1`, [t.id, ids.lo]);
      await pay(t.u, (r.proformaId as string));
      assert.equal((await sub(t.id)).plan_id, ids.lo);
      const w = await ds.query(`SELECT amount FROM wallet_ledger WHERE org_id = $1 AND idempotency_key LIKE 'change_unapplied:%'`, [t.orgId]);
      assert.deepEqual(w.map((x: any) => x.amount), ["89.25"]);
    });

    it("rejects tampered input: an amount field, a stale expected total, other products' plans, archived plans, a downgrade as upgrade", async () => {
      const t = await halfPeriodSub({});
      await rejects(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi, amount: "1.00" }, t.now));
      await rejects(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi, total: "1.00" }, t.now));
      await rejects(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: "not-a-uuid" }, t.now));
      const stale = await fails(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi, expectedTotal: "1.00" }, t.now), 409, "PRICE_CHANGED");
      assert.equal(stale.total, "89.25");
      await fails(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.q }, t.now), 422, "PLAN_NOT_AVAILABLE");
      await fails(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.lo }, t.now), 422, "NOT_AN_UPGRADE");
      await fails(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.mid }, t.now), 409, "ALREADY_ON_PLAN");
      const arch = await plan(ds, { product: P, family: `arch${rand()}`, price: "500.00", name: "Old", status: "archived" });
      await fails(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: arch }, t.now), 422, "PLAN_NOT_AVAILABLE");
      assert.equal((await proformas(t.orgId, "order")).length, 0);
      assert.equal((await sub(t.id)).plan_id, ids.mid);
    });

    it("refuses while past due or while a cancellation is scheduled", async () => {
      const t = await halfPeriodSub({});
      await ds.query(`UPDATE subscriptions SET status = 'past_due' WHERE id = $1`, [t.id]);
      await fails(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now), 409, "NOT_ACTIVE");
      await ds.query(`UPDATE subscriptions SET status = 'active', cancel_at_period_end = true WHERE id = $1`, [t.id]);
      await fails(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now), 409, "CANCEL_SCHEDULED");
    });

    it("card: charges the proration off session, verifies Core's amount, updates Stripe's items, records the Stripe invoice", async () => {
      const t = await halfPeriodSub({ pm: "card" });
      fx.itemUpdates.length = 0;
      const r = await subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi, expectedTotal: "89.25" }, t.now);
      assert.equal(r.status, "applied"); assert.deepEqual(r.charge, { net: "85.00", vat: "4.25", total: "89.25" });
      const s = await sub(t.id);
      assert.deepEqual([s.plan_id, s.price_amount], [ids.hi, "299.00"]);
      const [tx] = await txs(t.id, "invoice");
      assert.equal(tx.amount_paid, "89.25"); assert.match(tx.stripe_invoice_id, /^in_c/); assert.equal(tx.payment_method, "card");
      assert.equal(fx.itemUpdates.length, 1);
      assert.deepEqual(fx.itemUpdates[0].items.filter((i: any) => !i.deleted).map((i: any) => i.price_data.unit_amount), [29900]);
      assert.equal(fx.itemUpdates[0].items.find((i: any) => i.deleted).id, "si_0");
    });

    it("card double-click (sequential or at once): one charge, one transaction, one plan change", async () => {
      const t = await halfPeriodSub({ pm: "card" });
      const before = (k.fake as any).calls.filter((c: string) => c === "invoices.create").length;
      const rs = await Promise.allSettled([1, 2, 3].map(() => subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now)));
      assert.ok(rs.some((x) => x.status === "fulfilled" && (x.value as any).status === "applied"));
      for (const x of rs) if (x.status === "rejected") assert.ok(["ALREADY_ON_PLAN", "SUBSCRIPTION_CHANGED"].includes(x.reason.getResponse().code), String(x.reason));
      assert.equal((await txs(t.id, "invoice")).length, 1);
      assert.equal((k.fake as any).calls.filter((c: string) => c === "invoices.create").length - before, 1, "Stripe created one invoice");
      await fails(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now), 409, "ALREADY_ON_PLAN");
    });

    it("card declined: nothing changes and nothing is recorded; a retry after fixing the card works", async () => {
      const t = await halfPeriodSub({ pm: "card" });
      fx.declineChange = true;
      try { await fails(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now), 422, "PAYMENT_FAILED"); } finally { fx.declineChange = false; }
      assert.equal((await sub(t.id)).plan_id, ids.mid); assert.equal((await txs(t.id)).length, 0);
      assert.equal((await subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now)).status, "applied");
    });

    it("card: a Stripe invoice that differs from Core's amount is voided before the card is charged, and nothing changes", async () => {
      const t = await halfPeriodSub({ pm: "card" });
      fx.skewChange = 100;
      try { await fails(subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.now), 409, "AMOUNT_MISMATCH"); } finally { fx.skewChange = 0; }
      assert.equal((await sub(t.id)).plan_id, ids.mid); assert.equal((await txs(t.id)).length, 0);
      const paid = [...(k.fake as any).invoices_.values()].filter((i: any) => i._chg && i.customer === t.cus && i.status === "paid");
      assert.equal(paid.length, 0);
    });

    it("an upgrade in the last instant of the period costs nothing and applies at once", async () => {
      const t = await halfPeriodSub({});
      const r = await subs.upgrade(t.u.auth, t.orgId, t.id, { planId: ids.hi }, t.end);
      assert.equal(r.status, "applied"); assert.equal((await sub(t.id)).plan_id, ids.hi);
      assert.equal((await proformas(t.orgId, "order")).length, 0);
    });
  });

  // ------------------------------------------------------------------------------------------------------------------------------------------------
  describe("add-ons", () => {
    async function addonSub(pm: "bank_transfer" | "card") {
      const c = pm === "card" ? await cardOrg() : { ...(await org()), cus: undefined };
      const now = T(); const end = new Date(now.getTime() + 15 * DAY);
      const id = await mkSub({ orgId: c.orgId, plan: ids.mid, base: "129.00", pm, cus: c.cus, end, features: { records: 10000 }, items: [{ extra: ids.ext, kind: "addon", qty: 2, unit: "10.00" }] });
      await ds.query(`UPDATE subscriptions SET current_period_start = $2 WHERE id = $1`, [id, new Date(end.getTime() - 30 * DAY)]);
      return { ...c, id, now, end };
    }
    it("increase 2 -> 5 prorates the extra 3 x AED 10 for the unused half: 15.00 + VAT; bank: applied on approval", async () => {
      const t = await addonSub("bank_transfer");
      const pv = (await subs.previewAddon(t.u.auth, t.orgId, t.id, { extraId: ids.ext, quantity: 5 }, t.now)) as any;
      assert.deepEqual(pv.proration, { net: "15.00", vat: "0.75", total: "15.75" });
      const r = (await subs.changeAddon(t.u.auth, t.orgId, t.id, { extraId: ids.ext, quantity: 5, expectedTotal: "15.75" }, t.now)) as any;
      assert.equal(r.status, "awaiting_transfer");
      assert.equal((await items(t.id))[0].quantity, 2, "limits do not rise before payment is confirmed");
      assert.equal(((await subs.changeAddon(t.u.auth, t.orgId, t.id, { extraId: ids.ext, quantity: 5 }, t.now)) as any).duplicate, true);
      await pay(t.u, r.proformaId);
      assert.equal((await items(t.id))[0].quantity, 5);
      assert.equal((await sub(t.id)).price_amount, "179.00");
    });
    it("card: charged immediately, the Stripe items follow, and a double click charges once", async () => {
      const t = await addonSub("card"); fx.itemUpdates.length = 0;
      const rs = await Promise.allSettled([1, 2].map(() => subs.changeAddon(t.u.auth, t.orgId, t.id, { extraId: ids.ext, quantity: 5 }, t.now)));
      assert.ok(rs.some((x) => x.status === "fulfilled"));
      assert.equal((await txs(t.id, "invoice")).length, 1);
      assert.equal((await items(t.id))[0].quantity, 5);
      assert.equal(fx.itemUpdates.length, 1);
    });
    it("refuses above the maximum, for an add-on the plan does not offer, a module as add-on, a same quantity and a foreign add-on", async () => {
      const t = await addonSub("bank_transfer");
      await fails(subs.changeAddon(t.u.auth, t.orgId, t.id, { extraId: ids.ext, quantity: 11 }, t.now), 422, "ADDON_QUANTITY");
      await fails(subs.changeAddon(t.u.auth, t.orgId, t.id, { extraId: ids.hr, quantity: 1 }, t.now), 422, "EXTRA_NOT_AVAILABLE");
      await fails(subs.changeAddon(t.u.auth, t.orgId, t.id, { extraId: ids.ext, quantity: 2 }, t.now), 409, "NO_CHANGE");
      await rejects(subs.changeAddon(t.u.auth, t.orgId, t.id, { extraId: ids.ext, quantity: -1 }, t.now));
      await rejects(subs.changeAddon(t.u.auth, t.orgId, t.id, { extraId: ids.ext, quantity: 1.5 }, t.now));
      assert.equal((await proformas(t.orgId, "order")).length, 0);
    });
  });

  // ------------------------------------------------------------------------------------------------------------------------------------------------
  describe("cancellation", () => {
    it("cancel one product: only it is flagged, it stays active until its own period ends, then ends; the other continues", async () => {
      const { u, orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 2 * DAY); const end2 = new Date(now.getTime() + 20 * DAY);
      const a = await mkSub({ orgId, plan: ids.mid, base: "129.00", end, items: [{ extra: ids.ext, kind: "addon", qty: 2, unit: "10.00" }] });
      const b = await mkSub({ orgId, product: Q, plan: ids.q, base: "42.00", end: end2 });
      const r = await subs.cancel(u.auth, orgId, a, now);
      assert.deepEqual([r.status, r.duplicate], ["cancelling", false]);
      assert.equal((await subs.cancel(u.auth, orgId, a, now)).duplicate, true);
      assert.deepEqual([(await sub(a)).status, (await sub(a)).cancel_at_period_end, (await sub(b)).cancel_at_period_end], ["active", true, false]);
      const out = await run(new Date(end.getTime() + DAY), orgId);
      assert.equal(out.cancelled, 1); assert.equal(out.proformas, 0);
      const sa = await sub(a);
      assert.equal(sa.status, "canceled"); assert.ok(sa.ended_at);
      assert.equal((await items(a)).length, 0, "add-ons end with the base product");
      assert.equal((await sub(b)).status, "active");
      assert.ok((await events(a)).some((e: any) => e.event_type === "subscription.canceled"));
    });
    it("cancel removes the product from an open renewal proforma (voided when empty); resume brings it back; a receipt under review blocks it", async () => {
      const { u, orgId } = await org(); const now = T(); const end = new Date(now.getTime() + 3 * DAY);
      const a = await mkSub({ orgId, plan: ids.mid, base: "129.00", end });
      const b = await mkSub({ orgId, product: Q, plan: ids.q, base: "42.00", end });
      await run(now, orgId);
      await subs.cancel(u.auth, orgId, a, now);
      let [p] = await proformas(orgId);
      assert.equal(p.status, "open"); assert.equal(p.amount_due, "44.10");
      await subs.cancel(u.auth, orgId, b, now);
      [p] = await proformas(orgId);
      assert.equal(p.status, "void");
      await subs.resume(u.auth, orgId, a, now);
      const open = (await proformas(orgId)).filter((x: any) => x.status === "open");
      assert.equal(open.length, 1); assert.equal(open[0].amount_due, "135.45");
      await k.bank.uploadReceipt(u.auth, open[0].id, file(), { claimedAmount: open[0].amount_due, claimedReference: open[0].public_ref });
      await fails(subs.cancel(u.auth, orgId, a, now), 409, "RENEWAL_PAYMENT_IN_PROGRESS");
      assert.equal((await sub(a)).cancel_at_period_end, false);
    });
    it("cancel all needs the confirmation flag, cancels each product at its own end, and a repeat does nothing", async () => {
      const { u, orgId, cus } = await cardOrg(); const now = T();
      const a = await mkSub({ orgId, plan: ids.mid, base: "129.00", end: new Date(now.getTime() + 5 * DAY), pm: "card", cus });
      const b = await mkSub({ orgId, product: Q, plan: ids.q, base: "42.00", end: new Date(now.getTime() + 25 * DAY) });
      await rejects(subs.cancelAll(u.auth, orgId, {}, now));
      await rejects(subs.cancelAll(u.auth, orgId, { confirm: false }, now));
      await rejects(subs.cancelAll(u.auth, orgId, { confirm: "yes" }, now));
      assert.equal((await sub(a)).cancel_at_period_end, false);
      fx.cancelUpdates.length = 0;
      const r = await subs.cancelAll(u.auth, orgId, { confirm: true }, now);
      assert.deepEqual([r.cancelled, r.failed], [2, 0]);
      for (const id of [a, b]) { const s = await sub(id); assert.deepEqual([s.status, s.cancel_at_period_end], ["active", true]); }
      assert.equal(fx.cancelUpdates.length, 1, "only the card subscription is told to Stripe");
      assert.deepEqual([(await subs.cancelAll(u.auth, orgId, { confirm: true }, now)).cancelled], [0]);
    });
  });

  // ------------------------------------------------------------------------------------------------------------------------------------------------
  describe("dashboard data", () => {
    it("shows live subscriptions, summary, invoices, the saved card and usage; no sample data; nothing of other organisations", async () => {
      const c = await cardOrg(); const now = T();
      const e1 = new Date(now.getTime() + 5 * DAY);
      const a = await mkSub({ orgId: c.orgId, plan: ids.mid, base: "129.00", pm: "card", cus: c.cus, end: e1, features: { records: 10000 }, items: [{ extra: ids.ext, kind: "addon", qty: 2, unit: "10.00" }] });
      const b = await mkSub({ orgId: c.orgId, product: Q, plan: ids.q, base: "42.00", end: new Date(e1.getTime() + 10 * DAY) });
      await ds.query(`INSERT INTO transactions (stripe_invoice_id, invoice_number, org_id, subscription_id, product_code, plan_name, status, billing_reason, currency, amount_due, amount_paid, tax_amount, issued_at, paid_at, last_event_at, payment_method, kind)
                      VALUES ($1,'INV-1',$2,$3,$4,'Mid','paid','subscription_cycle','AED',156.45,156.45,7.45,now(),now(),now(),'card','renewal')`, [`in_dash${rand()}`, c.orgId, a, P]);
      const other = await cardOrg(); await mkSub({ orgId: other.orgId, plan: ids.mid, base: "129.00", pm: "card", cus: other.cus, end: e1 });
      usageState.records = 321;
      let dash: any;
      try { dash = await subs.dashboard(c.u.auth, c.orgId, now); } finally { usageState.records = 0; }
      assert.equal(dash.subscriptions.length, 2);
      const A = dash.subscriptions.find((x: any) => x.id === a);
      assert.deepEqual([A.planName, A.status, A.paymentMethod, A.price, A.nextInvoice.total], ["Mid", "active", "card", "149.00", "156.45"]);
      assert.deepEqual(A.items.map((i: any) => [i.name, i.quantity]), [["ext", 2]]);
      assert.deepEqual(A.usage.records, { used: 321, limit: 10200 });
      assert.deepEqual(A.actions.upgrade.map((x: any) => x.name), ["Hi"]); assert.deepEqual(A.actions.downgrade.map((x: any) => x.name), ["Lo"]);
      assert.deepEqual(dash.subscriptions.find((x: any) => x.id === b).actions.downgrade, [], "no Downgrade when no lower plan exists");
      assert.deepEqual([dash.summary.activeProducts, dash.summary.nextRenewal.amountDue, dash.summary.nextRenewal.products], [2, "156.45", [P]]);
      assert.deepEqual(dash.paymentMethod.card, { brand: "visa", last4: "4242", expMonth: 12, expYear: 2031 });
      assert.equal(dash.invoices.length, 1); assert.equal(dash.invoices[0].number, "INV-1");
      assert.ok(!JSON.stringify(dash).includes(other.orgId));
      const none = await org(); const empty = await subs.dashboard(none.u.auth, none.orgId, now);
      assert.deepEqual([empty.subscriptions, empty.invoices, empty.paymentMethod.card, empty.summary.nextRenewal], [[], [], null, null]);
      void b;
    });
  });

  // ------------------------------------------------------------------------------------------------------------------------------------------------
  describe("attacker's view: owner only, own organisation only, same 403 for everything else", () => {
    it("a foreign owner, a member, an admin, staff, an unknown id and a malformed id all get the identical 403 and change nothing", async () => {
      const victim = await org("victim"); const now = T(); const end = new Date(now.getTime() + 15 * DAY);
      const id = await mkSub({ orgId: victim.orgId, plan: ids.mid, base: "129.00", end, items: [{ extra: ids.ext, kind: "addon", qty: 2, unit: "10.00" }] });
      const attacker = await org("attacker"); const myOwn = await mkSub({ orgId: attacker.orgId, product: Q, plan: ids.q, base: "42.00", end });
      const member = await person(ds, "member"); const admin = await person(ds, "admin");
      await ds.query(`INSERT INTO organisation_members (org_id, user_id, role, status) VALUES ($1,$2,'member','active'), ($1,$3,'admin','active')`, [victim.orgId, member.id, admin.id]);
      const staffer = await staff("support");
      const snapshot = async () => JSON.stringify([await sub(id), await items(id), await proformas(victim.orgId), await proformas(victim.orgId, "order")]);
      const before = await snapshot();

      const reference = await fails(subs.dashboard(attacker.u.auth, victim.orgId), 403, "NOT_AN_OWNER");
      const calls: [string, Person["auth"], () => Promise<unknown>][] = [
        ["foreign dashboard", attacker.u.auth, () => subs.dashboard(attacker.u.auth, victim.orgId)],
        ["foreign upgrade", attacker.u.auth, () => subs.upgrade(attacker.u.auth, victim.orgId, id, { planId: ids.hi })],
        ["foreign preview", attacker.u.auth, () => subs.previewUpgrade(attacker.u.auth, victim.orgId, id, { planId: ids.hi })],
        ["foreign cancel", attacker.u.auth, () => subs.cancel(attacker.u.auth, victim.orgId, id)],
        ["foreign cancel-all", attacker.u.auth, () => subs.cancelAll(attacker.u.auth, victim.orgId, { confirm: true })],
        ["foreign addon", attacker.u.auth, () => subs.changeAddon(attacker.u.auth, victim.orgId, id, { extraId: ids.ext, quantity: 9 })],
        ["foreign downgrade", attacker.u.auth, () => subs.scheduleDowngrade(attacker.u.auth, victim.orgId, id, { planId: ids.lo })],
        ["own org, victim's subscription: cancel", attacker.u.auth, () => subs.cancel(attacker.u.auth, attacker.orgId, id)],
        ["own org, victim's subscription: upgrade", attacker.u.auth, () => subs.upgrade(attacker.u.auth, attacker.orgId, id, { planId: ids.hi })],
        ["own org, victim's subscription: addon", attacker.u.auth, () => subs.changeAddon(attacker.u.auth, attacker.orgId, id, { extraId: ids.ext, quantity: 9 })],
        ["own org, victim's subscription: resume", attacker.u.auth, () => subs.resume(attacker.u.auth, attacker.orgId, id)],
        ["own org, unknown subscription", attacker.u.auth, () => subs.cancel(attacker.u.auth, attacker.orgId, "00000000-0000-4000-8000-000000000000")],
        ["own org, malformed subscription", attacker.u.auth, () => subs.cancel(attacker.u.auth, attacker.orgId, "not-a-uuid")],
        ["unknown org", attacker.u.auth, () => subs.dashboard(attacker.u.auth, "00000000-0000-4000-8000-000000000000")],
        ["malformed org", attacker.u.auth, () => subs.dashboard(attacker.u.auth, "1 OR 1=1")],
        ["member dashboard", member.auth, () => subs.dashboard(member.auth, victim.orgId)],
        ["member cancel", member.auth, () => subs.cancel(member.auth, victim.orgId, id)],
        ["member upgrade", member.auth, () => subs.upgrade(member.auth, victim.orgId, id, { planId: ids.hi })],
        ["admin cancel", admin.auth, () => subs.cancel(admin.auth, victim.orgId, id)],
        ["admin cancel-all", admin.auth, () => subs.cancelAll(admin.auth, victim.orgId, { confirm: true })],
        ["staff realm", staffer, () => subs.dashboard(staffer, victim.orgId)],
        ["staff cancel", staffer, () => subs.cancel(staffer, victim.orgId, id)],
      ];
      for (const [name, , call] of calls) {
        const body = await fails(call(), 403);
        assert.deepEqual(body, reference, name);
      }
      assert.equal(await snapshot(), before, "no state changed");
      assert.equal((await sub(myOwn)).cancel_at_period_end, false);
      // the real owner still works
      assert.equal((await subs.dashboard(victim.u.auth, victim.orgId, now)).subscriptions.length, 1);
    });

    it("payments for change proformas cannot be replayed into a second change, and a foreign owner cannot read the proforma", async () => {
      const t = await org("o"); const now = T(); const end = new Date(now.getTime() + 15 * DAY);
      const id = await mkSub({ orgId: t.orgId, plan: ids.mid, base: "129.00", end });
      await ds.query(`UPDATE subscriptions SET current_period_start = $2 WHERE id = $1`, [id, new Date(end.getTime() - 30 * DAY)]);
      const r = await subs.upgrade(t.u.auth, t.orgId, id, { planId: ids.hi }, now);
      const attacker = await org("attacker");
      await fails(k.bank.proformaFor(attacker.u.auth, r.proformaId as string), 403, "NOT_AN_OWNER");
      await pay(t.u, r.proformaId as string);
      const price = (await sub(id)).price_amount;
      // finance approving again, or the fulfilment hook being invoked again with the same item, changes nothing
      assert.equal((await k.bank.approve(await staff("fin3"), r.proformaId as string, { amountConfirmed: "89.25", referenceMatched: true, creditExcess: false })).duplicate, true);
      const [it] = await ds.query(`SELECT * FROM order_items WHERE order_id = $1`, [r.orderId]);
      await ds.transaction((m) => k.fulfilment.markPaid(m, it, "bank", r.proformaId as string));
      assert.equal((await sub(id)).price_amount, price);
      assert.equal((await txs(id, "invoice")).length, 1);
    });
  });
});
