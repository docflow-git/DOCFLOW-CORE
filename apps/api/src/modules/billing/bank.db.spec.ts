import "reflect-metadata";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { HttpException } from "@nestjs/common";
import { DataSource } from "typeorm";
import { PlaceOrder } from "./orders/orders.service";
import { QuoteRequest } from "./orders/quote.service";
import { transactionHistory } from "../organisations/transaction-history";
import { buildKit, coupon, couponCode, organisation, person, plan, product, RUN, staff, type Kit, type Person } from "./test-kit";

/**
 * Bank transfer and finance against a real Postgres (brief scenarios 29-40) plus the attacker's view of receipts and
 * approvals. Every refused request must leave the stored state unchanged. Skipped without TEST_DATABASE_URL.
 */
const URL = process.env.TEST_DATABASE_URL;
const d = URL ? describe : describe.skip;
const BK = `bk${RUN}`;
let ds: DataSource; let k: Kit; let planId = ""; let n = 0;

async function fails(p: Promise<unknown>, status: number, code?: string) {
  try { await p; } catch (e) {
    assert.ok(e instanceof HttpException, `expected HTTP ${status} ${code ?? ""}, got ${e}`);
    const body = e.getResponse() as Record<string, any>;
    assert.equal(e.getStatus(), status, JSON.stringify(body));
    if (code) assert.equal(body.code, code, JSON.stringify(body));
    return body;
  }
  assert.fail(`expected HTTP ${status} ${code ?? ""} but the call succeeded`);
}
const pdf = (extra = "") => Buffer.from(`%PDF-1.4\n1 0 obj<<>>endobj\n${extra}\n%%EOF`);
const png = () => Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const file = (buffer: Buffer, mimetype = "application/pdf", originalname = "receipt.pdf") => ({ buffer, mimetype, originalname });

/** An organisation with an open bank-transfer order for the one product (42.00 + 5% VAT = 44.10). */
async function bankOrder(opts: { code?: string } = {}) {
  const u = await person(ds, "owner"); const org = await organisation(ds, u);
  const q = await k.quotes.create(u.auth, QuoteRequest.parse({ customerId: org, items: [{ planId, modules: [], addons: [], fees: [] }], couponCode: opts.code, useWallet: false }));
  const o = await k.orders.place(u.auth, PlaceOrder.parse({ quoteId: q.quoteId, paymentMethod: "bank_transfer" }), `bank-key-${RUN}-${++n}-${"x".repeat(8)}`);
  const [p] = await ds.query(`SELECT * FROM proformas WHERE order_id = $1`, [o.id]);
  return { u, org, o, p };
}
const upload = (u: Person, proformaId: string, amount: string, ref?: string, f = file(pdf())) => k.bank.uploadReceipt(u.auth, proformaId, f, { claimedAmount: amount, claimedReference: ref });
const approve = (a: any, id: string, amount = "44.10", extra: Record<string, unknown> = {}) => k.bank.approve(a, id, { amountConfirmed: amount, referenceMatched: true, creditExcess: false, ...extra } as never);
const sub = async (org: string) => (await ds.query(`SELECT * FROM subscriptions WHERE org_id = $1 AND product_code = $2`, [org, BK]))[0];
const proforma = async (id: string) => (await ds.query(`SELECT * FROM proformas WHERE id = $1`, [id]))[0];
const orderStatus = async (id: string) => (await ds.query(`SELECT status FROM orders WHERE id = $1`, [id]))[0].status as string;
const setting = (sql: string, ...p: unknown[]) => ds.query(`UPDATE billing_settings SET ${sql}`, p);
/** Place, upload a matching receipt, return everything ready for finance. */
async function submitted(opts: { code?: string } = {}) { const b = await bankOrder(opts); const dueAmt = b.p.amount_due as string; await upload(b.u, b.p.id, dueAmt, b.p.public_ref); return { ...b, dueAmt }; }

d("bank transfer and finance (database)", () => {
  before(async () => {
    ds = await new DataSource({ type: "postgres", url: URL, entities: [], extra: { max: 20 } }).initialize();
    k = buildKit(ds);
    await ds.query(`UPDATE billing_settings SET stripe_tax_rate_id = NULL, stripe_tax_rate_pct = NULL WHERE id`);
    await product(ds, BK);
    planId = await plan(ds, { product: BK, family: `bank${RUN}`, price: "42.00", name: "Bank plan" });
    await setting(`bank_details = '{"bank":"Test Bank","iban":"AE000000000000000000000"}'::jsonb, finance_email = 'finance@docflow.test', vat_rate = 0.05, second_approval_threshold = NULL, proforma_validity_days = 7, workspace_charging_enabled = false`);
  });
  after(async () => { await setting(`second_approval_threshold = NULL`); await ds?.destroy(); });

  describe("the happy path", () => {
    it("an order creates a proforma with a unique reference and NO Stripe subscription; nothing opens before approval", async () => {
      const calls0 = k.fake.calls.length;
      const { org, o, p } = await bankOrder();
      assert.equal(o.status, "awaiting_transfer");
      assert.match(p.public_ref, /^DFP-[A-Z0-9]{10}$/); assert.equal(p.amount_due, "44.10"); assert.equal(p.status, "open");
      assert.equal(k.fake.calls.slice(calls0).filter((c) => /subscription|invoice/i.test(c)).length, 0, "bank transfer must not touch Stripe subscriptions");
      const s = await sub(org); assert.equal(s.status, "incomplete"); assert.equal(s.stripe_subscription_id, null);
    });
    it("receipt matching amount and reference: no exceptions; one approval opens the product, still no Stripe subscription", async () => {
      const calls0 = k.fake.calls.length;
      const { org, o, p } = await submitted();
      assert.equal((await ds.query(`SELECT 1 FROM finance_exceptions WHERE proforma_id = $1`, [p.id])).length, 0);
      const a = await staff("fin1");
      const r = await approve(a, p.id);
      assert.deepEqual([r.status, r.duplicate], ["approved", false]);
      assert.equal(await orderStatus(o.id), "paid");
      const s = await sub(org);
      assert.equal(s.status, "active"); assert.equal(s.payment_method, "bank_transfer"); assert.equal(s.stripe_subscription_id, null);
      assert.ok(s.current_period_end > new Date(), "a billing period is set");
      assert.equal(k.fake.calls.slice(calls0).filter((c) => /subscription/i.test(c)).length, 0);
      assert.equal((await ds.query(`SELECT 1 FROM audit_log WHERE action = 'proforma.approved' AND target_id = $1`, [p.id])).length, 1, "approval is audited");
    });
    it("approving twice is idempotent: nothing changes, no second period, ledger or invoice", async () => {
      const { org, p } = await submitted();
      const a = await staff("fin1");
      await approve(a, p.id);
      const before = JSON.stringify([await sub(org), (await ds.query(`SELECT count(*)::int n FROM transactions WHERE org_id = $1`, [org]))[0], (await ds.query(`SELECT count(*)::int n FROM audit_log WHERE target_id = $1`, [p.id]))[0]]);
      const again = await approve(a, p.id); const other = await approve(await staff("fin2"), p.id);
      assert.equal(again.duplicate, true); assert.equal(other.duplicate, true);
      assert.equal(JSON.stringify([await sub(org), (await ds.query(`SELECT count(*)::int n FROM transactions WHERE org_id = $1`, [org]))[0], (await ds.query(`SELECT count(*)::int n FROM audit_log WHERE target_id = $1`, [p.id]))[0]]), before);
    });
    it("two finance users approving at the same instant open the product exactly once", async () => {
      const { org, p } = await submitted();
      const res = await Promise.allSettled([approve(await staff("a"), p.id), approve(await staff("b"), p.id), approve(await staff("c"), p.id)]);
      assert.ok(res.every((r) => r.status === "fulfilled"), JSON.stringify(res));
      assert.equal((res as PromiseFulfilledResult<any>[]).filter((r) => r.value.duplicate === false).length, 1);
      assert.equal((await ds.query(`SELECT count(*)::int n FROM subscriptions WHERE org_id = $1 AND product_code = $2`, [org, BK]))[0].n, 1);
      assert.equal((await ds.query(`SELECT count(*)::int n FROM finance_decisions WHERE proforma_id = $1 AND decision = 'approve'`, [p.id]))[0].n, 1);
    });
    it("a coupon on a bank order: use is recorded only when finance approves", async () => {
      const id = await coupon(ds, { percent: 10, products: [BK] }); const code = await couponCode(ds, id);
      const { p } = await submitted({ code });
      assert.equal((await ds.query(`SELECT count(*)::int n FROM coupon_redemptions WHERE coupon_id = $1`, [id]))[0].n, 0);
      await approve(await staff("fin1"), p.id, p.amount_due);
      assert.equal((await ds.query(`SELECT count(*)::int n FROM coupon_redemptions WHERE coupon_id = $1`, [id]))[0].n, 1);
    });
  });

  describe("exceptions block approval", () => {
    it("underpayment, overpayment and a missing reference each create an exception, and approval is refused with the state unchanged", async () => {
      for (const [amt, ref, type] of [["40.00", "ref", "underpayment"], ["50.00", "ref", "overpayment"], ["44.10", undefined, "missing_reference"]] as const) {
        const b = await bankOrder(); const r = ref ? b.p.public_ref : undefined;
        await upload(b.u, b.p.id, amt, r);
        const ex = await ds.query(`SELECT type FROM finance_exceptions WHERE proforma_id = $1 AND status = 'open'`, [b.p.id]);
        assert.ok(ex.some((e: any) => e.type === type), `${type}: ${JSON.stringify(ex)}`);
        await fails(approve(await staff("fin1"), b.p.id), 422, "EXCEPTION_OPEN");
        assert.equal((await proforma(b.p.id)).status, "receipt_submitted"); assert.equal(await orderStatus(b.o.id), "awaiting_transfer"); assert.equal((await sub(b.org)).status, "incomplete");
      }
    });
    it("finance cannot confirm less than the invoice, or confirm a reference that does not match", async () => {
      const { org, o, p } = await submitted(); const a = await staff("fin1");
      await fails(approve(a, p.id, "10.00"), 422, "AMOUNT_MISMATCH");
      await fails(k.bank.approve(a, p.id, { amountConfirmed: "44.10", referenceMatched: false, creditExcess: false } as never), 422, "REFERENCE_NOT_MATCHED");
      assert.equal(await orderStatus(o.id), "awaiting_transfer"); assert.equal((await sub(org)).status, "incomplete");
    });
    it("overpayment is approved only with credit-excess, and the excess reaches the wallet exactly once", async () => {
      const b = await bankOrder(); await upload(b.u, b.p.id, "50.00", b.p.public_ref);
      const a = await staff("fin1");
      await ds.query(`UPDATE finance_exceptions SET status = 'resolved', resolved_by = 'test', resolved_at = now(), note = 'customer confirmed the excess' WHERE proforma_id = $1`, [b.p.id]);
      await fails(approve(a, b.p.id, "50.00"), 422, "AMOUNT_MISMATCH");
      await approve(a, b.p.id, "50.00", { creditExcess: true }); await approve(await staff("fin2"), b.p.id, "50.00", { creditExcess: true });
      const w = await ds.query(`SELECT amount FROM wallet_ledger WHERE org_id = $1`, [b.org]);
      assert.deepEqual(w.map((r: any) => r.amount), ["5.90"]);
    });
    it("a receipt that failed the scan can never be approved", async () => {
      const { p } = await submitted();
      await ds.query(`UPDATE bank_receipts SET scan_status = 'failed' WHERE proforma_id = $1`, [p.id]);
      await fails(approve(await staff("fin1"), p.id), 422, "RECEIPT_NOT_CLEAN");
    });
    it("approving a proforma with no receipt is refused", async () => {
      const { p } = await bankOrder();
      await fails(approve(await staff("fin1"), p.id), 409, "PROFORMA_NOT_APPROVABLE");
    });
    it("a customer's typed amount is only a claim: finance's confirmed amount decides", async () => {
      const b = await bankOrder(); await upload(b.u, b.p.id, "44.10", b.p.public_ref);
      await fails(approve(await staff("fin1"), b.p.id, "1.00"), 422, "AMOUNT_MISMATCH");
    });
  });

  describe("second approver above the threshold", () => {
    it("the first approval waits; the same person cannot be the second; a different person completes it", async () => {
      const { org, o, p } = await submitted();
      await setting(`second_approval_threshold = 1.00`);
      try {
        const a = await staff("fin1"); const b = await staff("fin2");
        assert.equal((await approve(a, p.id)).status, "awaiting_second_approval");
        assert.equal((await sub(org)).status, "incomplete", "one approval is not enough");
        assert.equal((await approve(a, p.id)).status, "awaiting_second_approval", "the same person again changes nothing");
        assert.equal(await orderStatus(o.id), "awaiting_transfer");
        assert.equal((await approve(b, p.id)).status, "approved");
        assert.equal((await sub(org)).status, "active");
        assert.equal((await ds.query(`SELECT count(*)::int n FROM finance_decisions WHERE proforma_id = $1`, [p.id]))[0].n, 2);
      } finally { await setting(`second_approval_threshold = NULL`); }
    });
  });

  describe("rejection", () => {
    it("needs a comment; the comment reaches the customer; products stay closed; a new receipt can still win", async () => {
      const { u, org, o, p } = await submitted(); const a = await staff("fin1");
      await fails(k.bank.reject(a, p.id, { comment: "" } as never), 422).catch(async () => { /* zod error is also a refusal */ });
      assert.equal((await proforma(p.id)).status, "receipt_submitted");
      assert.equal((await k.bank.reject(a, p.id, { comment: "Amount on the receipt is not ours" })).status, "rejected");
      const mails = await ds.query(`SELECT payload FROM email_outbox WHERE org_id = $1 AND kind = 'billing_notice'`, [org]);
      assert.ok(JSON.stringify(mails).includes("Amount on the receipt is not ours"));
      assert.equal((await sub(org)).status, "incomplete"); assert.equal(await orderStatus(o.id), "awaiting_transfer");
      await upload(u, p.id, p.amount_due, p.public_ref);
      await approve(a, p.id);
      assert.equal((await sub(org)).status, "active");
    });
    it("an approved proforma cannot be rejected afterwards", async () => {
      const { p } = await submitted(); const a = await staff("fin1");
      await approve(a, p.id);
      await fails(k.bank.reject(a, p.id, { comment: "changed my mind" }), 409, "PROFORMA_NOT_REJECTABLE");
      assert.equal((await proforma(p.id)).status, "approved");
    });
  });

  describe("expiry", () => {
    it("an unpaid proforma expires with its order, releases the coupon use, and opens nothing", async () => {
      const id = await coupon(ds, { percent: 10, products: [BK], max: 1 }); const code = await couponCode(ds, id);
      const { org, o, p } = await bankOrder({ code });
      await ds.query(`UPDATE proformas SET valid_until = now() - interval '1 day' WHERE id = $1`, [p.id]);
      const r = await k.bank.expireDue();
      assert.ok(r.expired >= 1);
      assert.equal((await proforma(p.id)).status, "expired"); assert.equal(await orderStatus(o.id), "expired"); assert.equal((await sub(org)).status, "incomplete_expired");
      assert.equal((await ds.query(`SELECT count(*)::int n FROM coupon_reservations WHERE coupon_id = $1 AND status = 'held'`, [id]))[0].n, 0);
      await fails(approve(await staff("fin1"), p.id), 409);
    });
    it("a proforma whose receipt is waiting for finance is not expired under the customer's feet", async () => {
      const { p } = await submitted();
      await ds.query(`UPDATE proformas SET valid_until = now() - interval '1 day' WHERE id = $1`, [p.id]);
      await k.bank.expireDue();
      assert.equal((await proforma(p.id)).status, "receipt_submitted");
    });
  });

  describe("attacker's view: receipt upload", () => {
    const state = async (p: any) => JSON.stringify([(await ds.query(`SELECT count(*)::int n FROM bank_receipts WHERE proforma_id = $1`, [p.id]))[0].n, (await proforma(p.id)).status, k.files.size]);
    it("a program renamed to .pdf, a wrong content type, and a type that does not match the bytes are all refused", async () => {
      const { u, p } = await bankOrder(); const s0 = await state(p);
      await fails(upload(u, p.id, "44.10", p.public_ref, file(Buffer.from("MZ\x90\x00 not a pdf"), "application/pdf", "receipt.pdf")), 422, "RECEIPT_TYPE");
      await fails(upload(u, p.id, "44.10", p.public_ref, file(pdf(), "text/html", "receipt.pdf")), 422, "RECEIPT_TYPE");
      await fails(upload(u, p.id, "44.10", p.public_ref, file(png(), "application/pdf", "receipt.pdf")), 422, "RECEIPT_TYPE");
      await fails(upload(u, p.id, "44.10", p.public_ref, file(Buffer.from("<html><script>alert(1)</script>"), "image/png", "x.png")), 422, "RECEIPT_TYPE");
      assert.equal(await state(p), s0);
    });
    it("too large, empty and missing files are refused", async () => {
      const { u, p } = await bankOrder(); const s0 = await state(p);
      const [s] = await ds.query(`SELECT receipt_max_bytes FROM billing_settings WHERE id`);
      await fails(upload(u, p.id, "44.10", p.public_ref, file(Buffer.concat([pdf(), Buffer.alloc(Number(s.receipt_max_bytes) + 1)]))), 422, "RECEIPT_TOO_LARGE");
      await fails(upload(u, p.id, "44.10", p.public_ref, file(Buffer.alloc(0))), 422, "RECEIPT_REQUIRED");
      await fails(k.bank.uploadReceipt(u.auth, p.id, undefined, { claimedAmount: "44.10" }), 422, "RECEIPT_REQUIRED");
      assert.equal(await state(p), s0);
    });
    it("the EICAR test virus and a PDF with active content (JavaScript, Launch, OpenAction) are refused and not stored", async () => {
      const { u, p } = await bankOrder(); const s0 = await state(p);
      const eicar = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";
      await fails(upload(u, p.id, "44.10", p.public_ref, file(pdf(eicar))), 422, "RECEIPT_REJECTED");
      for (const a of ["/JavaScript (app.alert(1))", "/Launch << /F (cmd.exe) >>", "/OpenAction 5 0 R"]) await fails(upload(u, p.id, "44.10", p.public_ref, file(pdf(a))), 422, "RECEIPT_REJECTED");
      assert.equal(await state(p), s0);
    });
    it("a hostile file name cannot escape the private folder; the stored key is generated, never the user's name", async () => {
      const { org, u, p } = await bankOrder();
      await upload(u, p.id, "44.10", p.public_ref, file(pdf(), "application/pdf", "../../../etc/passwd<script>.pdf"));
      const [r] = await ds.query(`SELECT storage_key, original_name FROM bank_receipts WHERE proforma_id = $1`, [p.id]);
      assert.match(r.storage_key, new RegExp(`^receipts/${org}/${p.id}/[0-9a-f-]{36}\\.pdf$`));
      assert.ok(!/[\/<>]/.test(r.original_name), r.original_name);
    });
    it("malformed claims are refused: negative, text, three decimals, extra fields", async () => {
      const { u, p } = await bankOrder(); const s0 = await state(p);
      for (const amt of ["-5", "abc", "44.123", "1e9", "", "44.10; DROP TABLE proformas"]) await assert.rejects(upload(u, p.id, amt, p.public_ref));
      await assert.rejects(k.bank.uploadReceipt(u.auth, p.id, file(pdf()), { claimedAmount: "44.10", status: "approved" }));
      assert.equal(await state(p), s0);
    });
    it("nothing can be uploaded to an approved, expired or someone else's proforma", async () => {
      const done = await submitted(); await approve(await staff("fin1"), done.p.id);
      await fails(upload(done.u, done.p.id, "44.10", done.p.public_ref), 409, "PROFORMA_NOT_PAYABLE");
      const a = await bankOrder(); const b = await bankOrder(); const s0 = await state(a.p);
      await fails(upload(b.u, a.p.id, "44.10", a.p.public_ref), 403);
      assert.equal(await state(a.p), s0);
    });
  });

  describe("attacker's view: who can see and do what", () => {
    it("another customer, an unknown id and a malformed id all get the same 403 on reading and uploading", async () => {
      const a = await bankOrder(); const b = await bankOrder();
      const bodies = [] as unknown[];
      for (const id of [a.p.id, crypto.randomUUID(), "not-a-uuid", "' OR 1=1 --"]) bodies.push(await fails(k.bank.proformaFor(b.u.auth, id), 403));
      assert.equal(new Set(bodies.map((x) => JSON.stringify(x))).size, 1, "no way to tell a foreign proforma from a missing one");
      await fails(upload(b.u, a.p.id, "44.10", a.p.public_ref), 403);
    });
    it("a staff token or a non-owner member cannot use the customer proforma routes", async () => {
      const a = await bankOrder(); const member = await person(ds, "member");
      await ds.query(`INSERT INTO org_members (org_id, user_id, status) VALUES ($1,$2,'active') ON CONFLICT DO NOTHING`, [a.org, member.id]).catch(() => undefined);
      await fails(k.bank.proformaFor(member.auth, a.p.id), 403);
      await fails(k.bank.proformaFor(await staff("fin1"), a.p.id), 403);
      await fails(upload(member, a.p.id, "44.10", a.p.public_ref), 403);
    });
    it("the customer view never exposes other customers' data, finance notes or storage keys", async () => {
      const { u, p } = await submitted();
      const v = JSON.stringify(await k.bank.proformaFor(u.auth, p.id));
      assert.ok(!/storage_key|receipts\/|resolved_by|finance_email|org_id/.test(v), v);
    });
    it("finance can download the receipt exactly as stored, and an unknown receipt id is a 404", async () => {
      const { p } = await submitted();
      const [r] = await ds.query(`SELECT id FROM bank_receipts WHERE proforma_id = $1`, [p.id]);
      const f = await k.bank.receiptFile(r.id);
      assert.equal(f.contentType, "application/pdf"); assert.ok(f.body.subarray(0, 5).toString() === "%PDF-");
      await fails(k.bank.receiptFile(crypto.randomUUID()), 404);
    });
    it("resolving an exception needs a note and works once; an unmatched transfer is logged with an audit entry", async () => {
      const a = await staff("fin1");
      const e = await k.bank.logUnmatched(a, { claimedAmount: "10.00", reference: "UNKNOWN", note: "Seen on the statement" });
      await fails(k.bank.resolveException(a, e.id, " "), 422, "NOTE_REQUIRED");
      await k.bank.resolveException(a, e.id, "Matched to a refund");
      await fails(k.bank.resolveException(a, e.id, "again"), 409, "EXCEPTION_NOT_OPEN");
      assert.equal((await ds.query(`SELECT count(*)::int n FROM audit_log WHERE target_id = $1`, [e.id]))[0].n, 2);
    });
  });

  describe("transaction history (My DocFlow)", () => {
    const history = async (org: string, q: Record<string, unknown> = {}) => (await transactionHistory(ds, org, q)).items;
    it("an unpaid bank transfer is listed as a proforma: awaiting payment, then under review, with the catalogue name", async () => {
      const { u, org, p } = await bankOrder();
      let rows = await history(org);
      assert.equal(rows.length, 1);
      assert.deepEqual([rows[0].kind, rows[0].status, rows[0].proformaId, rows[0].paymentMethod], ["proforma", "awaiting_payment", p.id, "bank_transfer"]);
      assert.equal(rows[0].product, `Product ${BK} · Bank plan`, "display name comes from products and plans, not the code");
      await upload(u, p.id, p.amount_due, p.public_ref);
      rows = await history(org);
      assert.equal(rows[0].status, "under_review");
    });
    it("a rejected transfer shows the finance reason", async () => {
      const { org, p } = await submitted();
      await k.bank.reject(await staff("fin-hist"), p.id, { comment: "Amount does not match" });
      const [row] = await history(org);
      assert.deepEqual([row.status, row.rejectionReason], ["rejected", "Amount does not match"]);
    });
    it("an approved bank transfer appears exactly once, as the paid invoice", async () => {
      const { org, p } = await submitted();
      await approve(await staff("fin-hist2"), p.id);
      const rows = await history(org);
      assert.equal(rows.filter((r) => r.proformaId === p.id).length, 1);
      assert.deepEqual([rows[0].kind, rows[0].status, rows[0].paymentMethod], ["transaction", "paid", "bank_transfer"]);
      const page = await transactionHistory(ds, org, { status: "paid" });
      assert.equal(page.total, 1);
      assert.equal((await transactionHistory(ds, org, { status: "awaiting_payment" })).total, 0);
    });
    it("expired proformas are listed as expired; void ones are not listed", async () => {
      const a = await bankOrder(); const b = await bankOrder();
      await ds.query(`UPDATE proformas SET status = 'expired' WHERE id = $1`, [a.p.id]);
      await ds.query(`UPDATE proformas SET status = 'void' WHERE id = $1`, [b.p.id]);
      assert.equal((await history(a.org))[0].status, "expired");
      assert.equal((await history(b.org)).length, 0);
    });
  });
});
