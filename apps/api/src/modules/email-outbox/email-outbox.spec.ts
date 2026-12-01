import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ListEmailOutboxQueryDto } from "./email-outbox.dto";
import { buildWhere, toDbStatus, type EmailOutboxRow } from "./email-outbox.repository";
import { safeTemplateData, toView } from "./email-outbox.service";

describe("query DTO", () => {
  const parse = (q: object) => ListEmailOutboxQueryDto.schema.parse(q);
  it("treats empty boxes as unset", () => {
    assert.deepEqual(parse({ status: "", kind: "", q: "", orgId: "", from: "", to: "" }), { status: undefined, kind: undefined, q: undefined, orgId: undefined, from: undefined, to: undefined });
  });
  it("accepts the three admin statuses and rejects the table's own 'dead'", () => {
    for (const s of ["pending", "sent", "failed"]) assert.equal(parse({ status: s }).status, s);
    assert.throws(() => parse({ status: "dead" }));
  });
  it("rejects bad types, dates and uuids", () => {
    assert.throws(() => parse({ kind: "Payment Success" }));
    assert.throws(() => parse({ from: "01/12/2026" }));
    assert.throws(() => parse({ orgId: "nope" }));
  });
});

describe("buildWhere", () => {
  it("is empty without filters", () => assert.deepEqual(buildWhere({}), { sql: "", params: [] }));
  it("maps 'failed' to the table's 'dead'", () => {
    assert.equal(toDbStatus("failed"), "dead");
    assert.deepEqual(buildWhere({ status: "failed" }).params, ["dead"]);
  });
  it("binds every value and escapes search text so it is never a pattern", () => {
    const { sql, params } = buildWhere({ status: "sent", kind: "payment_success", q: "50%_off\\", orgId: "11111111-1111-1111-1111-111111111111" });
    assert.ok(!sql.includes("payment_success") && !sql.includes("50%"));
    assert.ok(params.includes("%50\\%\\_off\\\\%"));
  });
  it("searches the recipient and the organisation", () => {
    const { sql } = buildWhere({ q: "acme" });
    assert.match(sql, /e\.to_email ILIKE/);
    assert.match(sql, /o\.name ILIKE/);
  });
});

describe("safeTemplateData", () => {
  it("drops links and anything that looks like a secret, keeps the rest", () => {
    const out = safeTemplateData({
      customerName: "Sara", amount: 499, currency: "AED", invoiceNumber: "INV-1",
      hostedInvoiceUrl: "https://invoice.stripe.com/i/acct_1/live_abc?token=secret",
      invoicePdfUrl: "https://pay.stripe.com/invoice/x/pdf", apiKey: "sk_live_1", resetToken: "t", note: "see https://x.example/a?token=1",
      renewsAt: null, nested: { name: "ok", signature: "s", link: "https://a.b/c" },
    });
    assert.deepEqual(out, { customerName: "Sara", amount: 499, currency: "AED", invoiceNumber: "INV-1", note: "see https://x.example/a?token=1", renewsAt: null, nested: { name: "ok" } });
  });
});

describe("toView", () => {
  const base = { id: "e1", kind: "payment_success", toEmail: "a@b.ae", orgId: null, orgName: null, orgCode: null, subscriptionId: null, attempts: 8, maxAttempts: 8,
    nextAttemptAt: new Date(), lastError: "boom", messageId: null, createdAt: new Date(), sentAt: null, payload: {} } as unknown as EmailOutboxRow;
  it("shows a dead row as failed, with no organisation when there is none", () => {
    const v = toView({ ...base, status: "dead" });
    assert.equal(v.status, "failed");
    assert.equal(v.organisation, null);
    assert.equal(v.to, "a@b.ae");
    assert.ok(!("payload" in v));
  });
  it("keeps pending and sent as they are", () => {
    assert.equal(toView({ ...base, status: "pending" }).status, "pending");
    assert.equal(toView({ ...base, status: "sent" }).status, "sent");
  });
});
