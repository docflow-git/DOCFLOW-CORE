import "reflect-metadata";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { HttpException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { buildKit, organisation, person, plan, product, RUN, staff, type Kit } from "../test-kit";
import { RewardsService } from "./rewards.service";

/** Rewards against a real Postgres (TEST_DATABASE_URL). Skipped without it. Includes the attacker's view. */
const URL = process.env.TEST_DATABASE_URL;
const d = URL ? describe : describe.skip;
const PA = `ra${RUN}`; const PB = `rb${RUN}`;
let ds: DataSource; let k: Kit; let rw: RewardsService; let admin: Awaited<ReturnType<typeof staff>>;
const ids: Record<string, string> = {};
const rand = () => randomBytes(4).toString("hex");

async function fails(p: Promise<unknown>, status: number, code?: string) {
  try { await p; } catch (e) {
    assert.ok(e instanceof HttpException, `expected HTTP ${status} ${code ?? ""}, got ${e}`);
    const body = e.getResponse() as Record<string, any>;
    assert.equal(e.getStatus(), status, JSON.stringify(body));
    if (code) assert.equal(body.code, code, JSON.stringify(body));
    return;
  }
  assert.fail(`expected HTTP ${status} ${code ?? ""} but the call succeeded`);
}
const ctx = async (name = "o") => { const u = await person(ds, name); const org = await organisation(ds, u); return { u, org }; };
type Ctx = Awaited<ReturnType<typeof ctx>>;
const bal = async (org: string) => (await ds.query(`SELECT COALESCE(SUM(amount),0)::numeric(12,2)::text AS s FROM wallet_ledger WHERE org_id = $1`, [org]))[0].s as string;
const ledger = (org: string) => ds.query(`SELECT entry_type, amount::text AS amount FROM wallet_ledger WHERE org_id = $1 ORDER BY created_at, id`, [org]);
const grants = (org: string) => ds.query(`SELECT * FROM reward_grants WHERE org_id = $1`, [org]);
const referral = async (referred: string) => (await ds.query(`SELECT * FROM referrals WHERE referred_org_id = $1`, [referred]))[0];

/** An order that is already paid, with one invoice, as the fulfilment would leave it. net/charge in AED strings. */
async function paidOrder(c: Ctx, o: { net?: string; charge?: string; product?: string; interval?: "month" | "year"; status?: string } = {}) {
  const prod = o.product ?? PA; const interval = o.interval ?? "month";
  const net = o.net ?? "100.00"; const charge = o.charge ?? "105.00";
  const pid = prod === PA ? (interval === "year" ? ids.yA : ids.mA) : ids.mB;
  const [ord] = await ds.query(
    `INSERT INTO orders (public_ref, org_id, user_id, payment_method, status, vat_rate, subtotal, discount_total, vat_total, total, wallet_applied, due_now, idempotency_key, paid_at)
     VALUES ($1,$2,$3,'bank_transfer',$4,0.05,$5,0,0,$6,0,$6,$7, CASE WHEN $4 IN ('paid','refunded') THEN now() END) RETURNING id`,
    [`R${rand()}${rand()}`, c.org, c.u.id, o.status ?? "paid", net, charge, `k-${randomUUID()}-xxxxxxxx`]);
  const [it] = await ds.query(
    `INSERT INTO order_items (order_id, product_code, plan_id, billing_interval, lines, subtotal, net, vat, total, charge_amount, payment_status, fulfilled_at)
     VALUES ($1,$2,$3,$4,'[]',$5,$5,0,$6,$6,'paid', now()) RETURNING id`, [ord.id, prod, pid, interval, net, charge]);
  await ds.query(
    `INSERT INTO transactions (org_id, product_code, plan_name, status, currency, amount_due, amount_paid, issued_at, paid_at, last_event_at, payment_method, order_id, order_item_id, core_invoice_number)
     VALUES ($1,$2,'T','paid','AED',$3,$3, now(), now(), now(), 'bank_transfer', $4, $5, $6)`, [c.org, prod, charge, ord.id, it.id, `INV-${rand()}${rand()}`]);
  return ord.id as string;
}
const paid = (orderId: string) => ds.transaction((m) => rw.onOrderPaid(m, orderId));
const refund = (orderId: string) => ds.transaction(async (m) => { await m.query(`UPDATE orders SET status = 'refunded' WHERE id = $1`, [orderId]); await rw.onRefund(m, orderId, []); });

async function program(o: Record<string, unknown> = {}, publish = true) {
  const p = await rw.createProgram(admin, { name: `P ${rand()}`, kind: "referral_percent", percent: "10", trigger: "first_paid_invoice", ...o });
  if (publish) await rw.publishProgram(admin, p.id);
  return p.id as string;
}
/** Only the programs of a test may run: archive every other program (other specs run in the same database). */
const isolate = () => ds.query(`UPDATE reward_programs SET status = 'archived' WHERE status <> 'archived'`);
async function referPair() {
  const referrer = await ctx("referrer"); const referee = await ctx("referee");
  const { code } = await rw.getOrCreateCode(referrer.u.auth, referrer.org);
  await rw.applyCode(referee.u.auth, referee.org, code);
  return { referrer, referee, code };
}

d("rewards (database)", () => {
  before(async () => {
    ds = await new DataSource({ type: "postgres", url: URL, entities: [], extra: { max: 20 } }).initialize();
    k = buildKit(ds);
    rw = new RewardsService(ds, k.access, k.wallet);
    admin = await staff("rewards");
    for (const c of [PA, PB]) await product(ds, c);
    ids.mA = await plan(ds, { product: PA, family: `fa${RUN}`, price: "100.00" });
    ids.yA = await plan(ds, { product: PA, family: `fa${RUN}`, price: "1000.00", interval: "year" });
    ids.mB = await plan(ds, { product: PB, family: `fb${RUN}`, price: "50.00" });
  });
  after(async () => { await isolate(); await ds.destroy(); });

  describe("admin programs", () => {
    it("create -> publish -> archive, each with an audit entry; never deleted", async () => {
      const id = await program({}, false);
      assert.equal((await rw.getProgram(id)).status, "draft");
      await rw.updateProgram(admin, id, { percent: "12.5" });
      await rw.publishProgram(admin, id);
      await fails(rw.updateProgram(admin, id, { percent: "50" }), 409, "PROGRAM_LOCKED");
      await rw.updateProgram(admin, id, { capPerOrg: "500.00" });
      await rw.archiveProgram(admin, id);
      await fails(rw.publishProgram(admin, id), 409, "PROGRAM_ARCHIVED");
      await fails(rw.updateProgram(admin, id, { name: "x y z" }), 409, "PROGRAM_ARCHIVED");
      const a = await ds.query(`SELECT action FROM audit_log WHERE target_type = 'reward_program' AND target_id = $1 ORDER BY seq`, [id]);
      assert.deepEqual(a.map((r: any) => r.action), ["reward_program.created", "reward_program.updated", "reward_program.published", "reward_program.updated", "reward_program.archived"]);
    });
    it("attacker: a customer or support user cannot manage programs; invalid programs are refused", async () => {
      const c = await ctx();
      await fails(rw.createProgram(c.u.auth, { name: "Hack", kind: "referral_fixed", amount: "999" }), 403);
      await fails(rw.createProgram({ ...admin, roles: ["support"] }, { name: "Hack", kind: "referral_fixed", amount: "999" }), 403);
      await fails(rw.createProgram(admin, { name: "No value", kind: "referral_percent" }), 422, "INVALID_PROGRAM");
      await fails(rw.createProgram(admin, { name: "Over", kind: "cashback_percent", percent: "150" }), 422, "INVALID_PROGRAM");
      await fails(rw.createProgram(admin, { name: "Dup ms", kind: "referral_milestone", milestones: [{ count: 5, amount: "300" }, { count: 5, amount: "750" }] }), 422, "INVALID_PROGRAM");
      await fails(rw.createProgram(admin, { name: "Dates", kind: "referral_fixed", amount: "5", startsAt: "2030-01-02T00:00:00Z", endsAt: "2030-01-01T00:00:00Z" }), 422, "INVALID_PROGRAM");
      await fails(rw.createProgram(admin, { name: "Extra", kind: "referral_fixed", amount: "5", status: "active" }), 422, "INVALID_PROGRAM");
      await fails(rw.publishProgram(c.u.auth, randomUUID()), 403);
      await fails(rw.archiveProgram(c.u.auth, randomUUID()), 403);
    });
  });

  describe("referral code", () => {
    it("owner gets one stable code; foreign / unknown / malformed org all give the same 403", async () => {
      const a = await ctx(); const b = await ctx();
      const c1 = await rw.getOrCreateCode(a.u.auth, a.org);
      assert.match(c1.code, /^[A-Z0-9]{10}$/);
      assert.equal((await rw.getOrCreateCode(a.u.auth, a.org)).code, c1.code);
      const concurrent = await Promise.all(Array.from({ length: 6 }, () => rw.getOrCreateCode(b.u.auth, b.org)));
      assert.equal(new Set(concurrent.map((x) => x.code)).size, 1);
      await fails(rw.getOrCreateCode(a.u.auth, b.org), 403, "NOT_AN_OWNER");
      await fails(rw.getOrCreateCode(a.u.auth, randomUUID()), 403, "NOT_AN_OWNER");
      await fails(rw.getOrCreateCode(a.u.auth, "nope"), 403, "NOT_AN_OWNER");
      await fails(rw.mySummary(a.u.auth, b.org), 403, "NOT_AN_OWNER");
      await fails(rw.applyCode(a.u.auth, b.org, c1.code), 403, "NOT_AN_OWNER");
      await fails(rw.getOrCreateCode(await staff("x"), a.org), 403, "NOT_AN_OWNER");
    });
    it("attacker: self-referral, same owner, same mailbox, existing customer and mutual referral are refused", async () => {
      const a = await ctx("a");
      const { code } = await rw.getOrCreateCode(a.u.auth, a.org);
      await fails(rw.applyCode(a.u.auth, a.org, code), 422, "REFERRAL_NOT_ELIGIBLE"); // own code
      const [org2] = await ds.query(`INSERT INTO organisations (name, owner_user_id, billing_email) VALUES ('Second', $1, $2) RETURNING id`, [a.u.id, a.u.email]);
      await fails(rw.applyCode(a.u.auth, org2.id, code), 422, "REFERRAL_NOT_ELIGIBLE"); // same owner, second organisation
      const [local, dom] = a.u.email.split("@");
      const twin = await person(ds, "twin");
      await ds.query(`UPDATE users SET email = $2 WHERE id = $1`, [twin.id, `${local}+alt@${dom}`]);
      const twinOrg = await organisation(ds, twin);
      await fails(rw.applyCode(twin.auth, twinOrg, code), 422, "REFERRAL_NOT_ELIGIBLE"); // same mailbox in disguise
      const t2 = await ctx("t2"); await ds.query(`UPDATE organisations SET billing_email = $2 WHERE id = $1`, [t2.org, a.u.email]);
      await fails(rw.applyCode(t2.u.auth, t2.org, code), 422, "REFERRAL_NOT_ELIGIBLE"); // same billing email
      const old = await ctx("old"); await paidOrder(old);
      await fails(rw.applyCode(old.u.auth, old.org, code), 422, "REFERRAL_NOT_ELIGIBLE"); // already a paying customer
      assert.equal(await referral(old.org), undefined);
      const b = await ctx("b"); await rw.applyCode(b.u.auth, b.org, code); // b referred by a
      const bc = await rw.getOrCreateCode(b.u.auth, b.org);
      await fails(rw.applyCode(a.u.auth, a.org, bc.code), 422, "REFERRAL_NOT_ELIGIBLE"); // a referred by b: mutual
      assert.equal((await ds.query(`SELECT count(*)::int AS n FROM referrals WHERE referred_org_id = $1`, [a.org]))[0].n, 0);
    });
    it("attacker: one referral per referee, unknown codes are throttled", async () => {
      const r1 = await ctx(); const r2 = await ctx(); const x = await ctx();
      const c1 = await rw.getOrCreateCode(r1.u.auth, r1.org); const c2 = await rw.getOrCreateCode(r2.u.auth, r2.org);
      await rw.applyCode(x.u.auth, x.org, c1.code.toLowerCase().replace(/^(.{4})/, "$1-"));
      await fails(rw.applyCode(x.u.auth, x.org, c2.code), 409, "REFERRAL_ALREADY_APPLIED");
      await fails(rw.applyCode(x.u.auth, x.org, c1.code), 409, "REFERRAL_ALREADY_APPLIED");
      assert.equal((await referral(x.org)).referrer_org_id, r1.org);
      const y = await ctx();
      for (let i = 0; i < 10; i++) await fails(rw.applyCode(y.u.auth, y.org, `ZZZZ${rand()}`.toUpperCase()), 422, "REFERRAL_INVALID");
      await fails(rw.applyCode(y.u.auth, y.org, c1.code), 429, "REFERRAL_TOO_MANY_ATTEMPTS");
      assert.equal(await referral(y.org), undefined);
      const z = await ctx(); // two different codes at once: exactly one wins
      const res = await Promise.allSettled([rw.applyCode(z.u.auth, z.org, c1.code), rw.applyCode(z.u.auth, z.org, c2.code)]);
      assert.equal(res.filter((r) => r.status === "fulfilled").length, 1);
    });
  });

  describe("grants", () => {
    it("pays the referrer only after the order is paid; replay and concurrent double hook give one grant", async () => {
      await isolate(); const pid = await program({ percent: "10" });
      const { referrer, referee } = await referPair();
      const [open] = await ds.query(`INSERT INTO orders (public_ref, org_id, user_id, payment_method, status, vat_rate, subtotal, discount_total, vat_total, total, wallet_applied, due_now, idempotency_key) VALUES ($1,$2,$3,'card','pending_payment',0.05,100,0,5,105,0,105,$4) RETURNING id`, [`R${rand()}${rand()}`, referee.org, referee.u.id, `k-${randomUUID()}-xxxxxxxx`]);
      await paid(open.id);
      assert.equal(await bal(referrer.org), "0.00"); assert.equal((await referral(referee.org)).status, "pending"); // unpaid -> nothing
      const o = await paidOrder(referee);
      await Promise.all([paid(o), paid(o), paid(o), paid(o)]);
      await paid(o); await paid(o);
      assert.equal(await bal(referrer.org), "10.00"); // 10% of net 100.00
      assert.equal((await grants(referrer.org)).length, 1);
      assert.equal((await grants(referrer.org))[0].program_id, pid);
      assert.equal((await referral(referee.org)).status, "qualified");
      assert.deepEqual((await ledger(referrer.org)).map((r: any) => r.entry_type), ["referral"]);
      assert.equal(await bal(referee.org), "0.00");
    });
    it("first_paid_invoice rewards only the first order; every_invoice rewards each, once per order", async () => {
      await isolate(); await program({ kind: "referral_fixed", amount: "7.50", trigger: "every_invoice" });
      const { referrer, referee } = await referPair();
      const o1 = await paidOrder(referee); const o2 = await paidOrder(referee);
      await paid(o1); await paid(o2); await paid(o2);
      assert.equal(await bal(referrer.org), "15.00");
      await isolate(); await program({ kind: "referral_fixed", amount: "7.50" });
      const p2 = await referPair();
      const a = await paidOrder(p2.referee); await paid(a);
      const b = await paidOrder(p2.referee); await paid(b);
      assert.equal(await bal(p2.referrer.org), "7.50");
    });
    it("scope: product, interval, wallet-funded part and program window", async () => {
      await isolate();
      await program({ kind: "cashback_percent", percent: "5", trigger: "every_invoice", productCodes: [PB] });
      await program({ kind: "cashback_percent", percent: "10", trigger: "every_invoice", billingInterval: "year" });
      await program({ kind: "cashback_percent", percent: "50", trigger: "every_invoice", startsAt: "2099-01-01T00:00:00Z" }); // not started
      const c = await ctx();
      await paid(await paidOrder(c, { product: PB, net: "200.00", charge: "210.00" })); assert.equal(await bal(c.org), "10.00"); // 5% of 200 (PB only)
      await paid(await paidOrder(c, { product: PA, net: "100.00", charge: "105.00" })); assert.equal(await bal(c.org), "10.00"); // monthly PA: no program
      await paid(await paidOrder(c, { product: PA, interval: "year", net: "1000.00", charge: "1050.00" })); assert.equal(await bal(c.org), "110.00"); // +10% yearly
      await paid(await paidOrder(c, { product: PB, interval: "year", net: "100.00", charge: "0.00" })); assert.equal(await bal(c.org), "110.00"); // wallet-funded: nothing
      // half wallet-funded: total 105, cash 52.50 -> base 50 -> 5% (PB) 2.50 + 10% (year) 5.00
      const half = await paidOrder(c, { product: PB, interval: "year", net: "100.00", charge: "52.50" });
      await ds.query(`UPDATE order_items SET total = 105.00 WHERE order_id = $1`, [half]);
      await paid(half); assert.equal(await bal(c.org), "117.50");
    });
    it("cap per organisation clips and then stops grants", async () => {
      await isolate(); await program({ kind: "referral_fixed", amount: "40.00", trigger: "every_invoice", capPerOrg: "100.00" });
      const { referrer, referee } = await referPair();
      for (let i = 0; i < 4; i++) await paid(await paidOrder(referee));
      assert.equal(await bal(referrer.org), "100.00"); // 40 + 40 + 20 + 0
      assert.equal((await grants(referrer.org)).length, 3);
    });
    it("milestone pays the configured amount exactly when the referral count is reached", async () => {
      await isolate(); await program({ kind: "referral_milestone", milestones: [{ count: 2, amount: "300" }, { count: 3, amount: "750" }] });
      const referrer = await ctx("ms"); const { code } = await rw.getOrCreateCode(referrer.u.auth, referrer.org);
      const seen: string[] = [];
      for (let i = 0; i < 3; i++) {
        const r = await ctx("msref"); await rw.applyCode(r.u.auth, r.org, code);
        await paid(await paidOrder(r)); seen.push(await bal(referrer.org));
      }
      assert.deepEqual(seen, ["0.00", "300.00", "1050.00"]);
    });
    it("concurrent: paid orders racing on a capped program never exceed the cap", async () => {
      await isolate(); await program({ kind: "referral_fixed", amount: "60.00", trigger: "every_invoice", capPerOrg: "100.00" });
      const { referrer, referee } = await referPair();
      const [a, b, c] = await Promise.all([paidOrder(referee), paidOrder(referee), paidOrder(referee)]);
      await Promise.all([paid(a), paid(b), paid(c)]);
      assert.equal(await bal(referrer.org), "100.00");
    });
    it("attacker: draft / archived programs grant nothing; a refunded, cancelled or unknown order earns nothing", async () => {
      await isolate();
      await program({ kind: "referral_fixed", amount: "50" }, false);
      const arch = await program({ kind: "referral_fixed", amount: "50" }); await rw.archiveProgram(admin, arch);
      const { referrer, referee } = await referPair();
      await paid(await paidOrder(referee));
      assert.equal(await bal(referrer.org), "0.00"); assert.equal((await grants(referrer.org)).length, 0);
      await isolate(); await program({ kind: "referral_fixed", amount: "50" });
      const p = await referPair();
      await paid(await paidOrder(p.referee, { status: "refunded" }));
      await paid(await paidOrder(p.referee, { status: "cancelled" }));
      await paid(randomUUID());
      assert.equal(await bal(p.referrer.org), "0.00");
      assert.equal((await referral(p.referee.org)).status, "pending");
    });
    it("attacker: a referral that became a same-owner link after applying is not rewarded", async () => {
      await isolate(); await program({ kind: "referral_fixed", amount: "50" });
      const { referrer, referee } = await referPair();
      await ds.query(`UPDATE organisations SET owner_user_id = $2 WHERE id = $1`, [referee.org, referrer.u.id]);
      await paid(await paidOrder(referee));
      assert.equal(await bal(referrer.org), "0.00");
      assert.equal((await ds.query(`SELECT 1 FROM audit_log WHERE action = 'referral.blocked' AND org_id = $1`, [referee.org])).length, 1);
    });
  });

  describe("refund", () => {
    it("reverses the grant once (append-only), marks the referral reversed, and a replay does nothing", async () => {
      await isolate(); await program({ kind: "referral_fixed", amount: "50" });
      const { referrer, referee } = await referPair();
      const o = await paidOrder(referee); await paid(o);
      assert.equal(await bal(referrer.org), "50.00");
      await refund(o); await refund(o);
      assert.equal(await bal(referrer.org), "0.00");
      assert.deepEqual((await ledger(referrer.org)).map((r: any) => `${r.entry_type}:${r.amount}`), ["referral:50.00", "reward_reversal:-50.00"]);
      assert.equal((await grants(referrer.org))[0].status, "reversed");
      assert.equal((await referral(referee.org)).status, "reversed");
      await paid(o); // a late replay of the paid hook on a refunded order
      assert.equal(await bal(referrer.org), "0.00"); assert.equal((await ledger(referrer.org)).length, 2);
      await paid(await paidOrder(referee)); assert.equal(await bal(referrer.org), "0.00"); // a reversed referral earns nothing later
    });
    it("reward already spent: reverses only what is left, never below zero", async () => {
      await isolate(); await program({ kind: "referral_fixed", amount: "50" });
      const { referrer, referee } = await referPair();
      const o = await paidOrder(referee); await paid(o);
      await ds.query(`INSERT INTO wallet_ledger (org_id, entry_type, amount, idempotency_key) VALUES ($1,'spend',-30.00,$2)`, [referrer.org, `t:${randomUUID()}`]);
      await refund(o);
      assert.equal(await bal(referrer.org), "0.00");
      const rev = (await ledger(referrer.org)).find((r: any) => r.entry_type === "reward_reversal");
      assert.equal(rev.amount, "-20.00");
      const au = await ds.query(`SELECT metadata FROM audit_log WHERE action = 'reward.reversed' AND org_id = $1`, [referrer.org]);
      assert.equal(au[0].metadata.shortfall, "30.00");
    });
    it("cashback reversed on the paying organisation; credit held for an open order is not taken", async () => {
      await isolate(); await program({ kind: "cashback_percent", percent: "10", trigger: "every_invoice" });
      const c = await ctx(); const o = await paidOrder(c); await paid(o);
      assert.equal(await bal(c.org), "10.00");
      const [open] = await ds.query(`INSERT INTO orders (public_ref, org_id, user_id, payment_method, status, vat_rate, subtotal, discount_total, vat_total, total, wallet_applied, due_now, idempotency_key) VALUES ($1,$2,$3,'card','pending_payment',0.05,10,0,0,10,10,0,$4) RETURNING id`, [`R${rand()}${rand()}`, c.org, c.u.id, `k-${randomUUID()}-xxxxxxxx`]);
      await ds.query(`INSERT INTO wallet_reservations (org_id, order_id, amount) VALUES ($1,$2,10.00)`, [c.org, open.id]);
      await refund(o);
      assert.equal(await bal(c.org), "10.00");
      const au = await ds.query(`SELECT metadata FROM audit_log WHERE action = 'reward.reversed' AND org_id = $1`, [c.org]);
      assert.equal(au[0].metadata.reversed, "0.00");
    });
    it("works through FulfilmentService.applyRefund once registered", async () => {
      await isolate(); await program({ kind: "referral_fixed", amount: "25" });
      const kit = buildKit(ds); const svc = new RewardsService(ds, kit.access, kit.wallet); svc.register(kit.fulfilment);
      const { referrer, referee } = await referPair();
      const o = await paidOrder(referee);
      await ds.transaction((m) => svc.onOrderPaid(m, o));
      assert.equal(await bal(referrer.org), "25.00");
      await ds.transaction((m) => kit.fulfilment.applyRefund(m, o, { actor: "staff", reason: "test refund", creditNoteNumber: async () => `CN-${rand()}${rand()}` }));
      assert.equal(await bal(referrer.org), "0.00");
    });
  });
});
