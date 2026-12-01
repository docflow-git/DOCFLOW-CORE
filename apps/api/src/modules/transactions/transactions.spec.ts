import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NotFoundException } from "@nestjs/common";
import type { EntityManager } from "typeorm";
import { isRecordable, mapInvoice, STATUS_BY_EVENT, subscriptionIdOf, TransactionRecorderService } from "./transaction-recorder.service";
import { ListTransactionsQueryDto } from "./transactions.dto";
import { buildWhere, TransactionsRepository, type TransactionInput, type TransactionRow } from "./transactions.repository";
import { receiptPdfUrl, TransactionsService, toView } from "./transactions.service";

const invoice = (over: Record<string, unknown> = {}) =>
  ({
    id: "in_1", number: "INV-0001", status: "paid", currency: "aed", amount_due: 9900, amount_paid: 9900, attempt_count: 1, billing_reason: "subscription_create",
    created: 1_800_000_000, status_transitions: { paid_at: 1_800_000_100 }, total_taxes: [{ amount: 450 }, { amount: 50 }],
    hosted_invoice_url: "https://invoice.stripe.com/i/x", invoice_pdf: "https://pay.stripe.com/pdf",
    lines: { data: [{ period: { start: 1_800_000_000, end: 1_802_592_000 } }] }, parent: { subscription_details: { subscription: "sub_1" } }, ...over,
  }) as never;

describe("mapInvoice", () => {
  it("maps a paid invoice: money as decimal strings, tax summed, period, paid date and both links", () => {
    const m = mapInvoice(invoice(), "paid");
    assert.deepEqual([m.amountDue, m.amountPaid, m.taxAmount, m.currency, m.status, m.attemptCount], ["99.00", "99.00", "5.00", "AED", "paid", 1]);
    assert.deepEqual([m.hostedInvoiceUrl, m.invoicePdfUrl, m.invoiceNumber, m.billingReason], ["https://invoice.stripe.com/i/x", "https://pay.stripe.com/pdf", "INV-0001", "subscription_create"]);
    assert.equal(m.paidAt?.toISOString(), new Date(1_800_000_100 * 1000).toISOString());
    assert.equal(m.periodEnd?.toISOString(), new Date(1_802_592_000 * 1000).toISOString());
  });

  it("has a paid date only when the status is paid (the table requires it)", () => {
    for (const status of ["open", "failed", "void"] as const) assert.equal(mapInvoice(invoice(), status).paidAt, null, status);
  });

  it("handles an invoice with no tax, no number and no links yet", () => {
    const m = mapInvoice(invoice({ total_taxes: [], number: null, hosted_invoice_url: null, invoice_pdf: null, amount_paid: 0 }), "open");
    assert.deepEqual([m.taxAmount, m.invoiceNumber, m.hostedInvoiceUrl, m.invoicePdfUrl, m.amountPaid], ["0.00", null, null, null, "0.00"]);
  });
});

describe("event mapping", () => {
  it("covers exactly paid, failed, open and void, and nothing about refunds", () => {
    assert.deepEqual(STATUS_BY_EVENT, { "invoice.finalized": "open", "invoice.paid": "paid", "invoice.payment_failed": "failed", "invoice.voided": "void" });
    assert.ok(!Object.keys(STATUS_BY_EVENT).some((k) => /refund|charge/.test(k)));
    assert.equal(isRecordable("charge.refunded"), false);
    assert.equal(isRecordable("invoice.paid"), true);
  });
  it("finds the subscription an invoice belongs to", () => {
    assert.equal(subscriptionIdOf(invoice()), "sub_1");
    assert.equal(subscriptionIdOf(invoice({ parent: null })), null);
  });
});

describe("TransactionRecorderService", () => {
  function setup(sub: object | undefined, upsertResult = true) {
    const written: TransactionInput[] = [];
    const repo = { upsert: async (_m: unknown, t: TransactionInput) => (written.push(t), upsertResult) } as unknown as TransactionsRepository;
    const m = { query: async () => (sub ? [sub] : []) } as unknown as EntityManager;
    return { rec: new TransactionRecorderService(repo), m, written };
  }
  const SUB = { id: "sub-uuid", org_id: "org-uuid", product_code: "kyb", plan_name: "Starter" };

  it("writes the transaction under the subscription's organisation, product and plan", async () => {
    const { rec, m, written } = setup(SUB);
    assert.equal(await rec.record(m, invoice(), "invoice.paid", 1_800_000_100), true);
    assert.deepEqual([written[0]!.orgId, written[0]!.subscriptionId, written[0]!.productCode, written[0]!.planName, written[0]!.status, written[0]!.eventCreated],
      ["org-uuid", "sub-uuid", "kyb", "Starter", "paid", 1_800_000_100]);
  });

  it("stores the receipt link for a paid invoice only", async () => {
    const { rec, m, written } = setup(SUB);
    await rec.record(m, invoice(), "invoice.paid", 1, "https://pay.stripe.com/receipts/invoices/ABC?s=ap");
    await rec.record(m, invoice(), "invoice.payment_failed", 2, "https://pay.stripe.com/receipts/invoices/ABC?s=ap");
    await rec.record(m, invoice(), "invoice.finalized", 3);
    assert.deepEqual(written.map((w) => w.receiptUrl), ["https://pay.stripe.com/receipts/invoices/ABC?s=ap", null, null]);
  });

  it("ignores an invoice that is not for a subscription", async () => {
    const { rec, m, written } = setup(SUB);
    assert.equal(await rec.record(m, invoice({ parent: null }), "invoice.paid", 1), false);
    assert.equal(written.length, 0);
  });

  it("throws when our subscription row is not there yet, so the Stripe event is retried", async () => {
    await assert.rejects(setup(undefined).rec.record(setup(undefined).m, invoice(), "invoice.finalized", 1), /not in the database yet/);
  });

  it("passes on whether the row was written (false = an older event was skipped)", async () => {
    const { rec, m } = setup(SUB, false);
    assert.equal(await rec.record(m, invoice(), "invoice.finalized", 1), false);
  });
});

describe("upsert SQL", () => {
  it("guards against old events and against paid going back to open or failed, and has no refund columns", async () => {
    let sql = "";
    const repo = new TransactionsRepository({} as never);
    await repo.upsert({ query: (async (s: string) => ((sql = s), [])) as unknown as EntityManager["query"] }, { eventCreated: 1 } as TransactionInput);
    assert.match(sql, /ON CONFLICT \(stripe_invoice_id\) DO UPDATE/);
    assert.match(sql, /transactions\.last_event_at <= EXCLUDED\.last_event_at/);
    assert.match(sql, /NOT \(transactions\.status = 'paid' AND EXCLUDED\.status IN \('open', 'failed'\)\)/);
    assert.match(sql, /receipt_url = COALESCE\(EXCLUDED\.receipt_url, transactions\.receipt_url\)/); // a later event without a receipt keeps the one we have
    assert.ok(!/refund/i.test(sql));
  });
});

describe("query DTO and filters", () => {
  const parse = (q: object) => ListTransactionsQueryDto.schema.parse(q);
  it("parses a status list, treats empty boxes as unset, and rejects bad input", () => {
    assert.deepEqual(parse({ status: "paid, failed" }).status, ["paid", "failed"]);
    assert.equal(parse({ status: "", q: "", from: "" }).status, undefined);
    assert.throws(() => parse({ status: "refunded" }));
    assert.throws(() => parse({ status: "paid,bogus" }));
    assert.throws(() => parse({ orgId: "nope" }));
    assert.throws(() => parse({ from: "01/12/2026" }));
  });
  it("binds every value as a parameter and escapes the search text", () => {
    const { sql, params } = buildWhere({ status: ["paid"], orgId: "11111111-1111-4111-8111-111111111111", productCode: "kyb", q: "100%_x", from: "2026-12-01", to: "2026-12-31" });
    assert.equal(params.length, 6);
    assert.ok(!sql.includes("kyb") && !sql.includes("paid'"), "values must not be written into the SQL");
    assert.equal(buildWhere({ q: "100%_x" }).params[0], "%100\\%\\_x%");
    assert.deepEqual(buildWhere({}), { sql: "", params: [] });
  });
});

describe("TransactionsService", () => {
  const row = {
    id: "t1", stripeInvoiceId: "in_1", invoiceNumber: "INV-0001", orgId: "o1", orgName: "Acme", orgCode: "ORG-ABC123", subscriptionId: "s1", productCode: "kyb", planName: "Starter",
    status: "paid", billingReason: "subscription_create", currency: "AED", amountDue: "99.00", amountPaid: "99.00", taxAmount: "0.00", attemptCount: 1, failureReason: null,
    periodStart: new Date("2026-12-01"), periodEnd: new Date("2027-01-01"), issuedAt: new Date("2026-12-01"), paidAt: new Date("2026-12-01"),
    hostedInvoiceUrl: "https://invoice.stripe.com/i/x", invoicePdfUrl: "https://pay.stripe.com/pdf", receiptUrl: "https://pay.stripe.com/receipts/invoices/ABC?s=ap",
  } as unknown as TransactionRow;
  const svc = new TransactionsService({ findPage: async () => ({ rows: [row], total: 41 }), findById: async (id: string) => (id === "t1" ? row : null) } as unknown as TransactionsRepository);

  it("shapes a row for the API: money strings and the invoice links the page downloads", () => {
    const v = toView(row);
    assert.deepEqual(v.amount, { currency: "AED", due: "99.00", paid: "99.00", tax: "0.00" });
    assert.deepEqual(v.invoice, { hostedUrl: "https://invoice.stripe.com/i/x", pdfUrl: "https://pay.stripe.com/pdf" });
    assert.deepEqual([v.organisation.name, v.plan.name, v.product.code], ["Acme", "Starter", "kyb"]);
  });
  it("offers both downloads: the invoice PDF and the receipt (page and PDF)", () => {
    const v = toView(row);
    assert.equal(v.invoice.pdfUrl, "https://pay.stripe.com/pdf");
    assert.deepEqual(v.receipt, { url: "https://pay.stripe.com/receipts/invoices/ABC?s=ap", pdfUrl: "https://pay.stripe.com/receipts/invoices/ABC/pdf?s=ap" });
    assert.deepEqual(toView({ ...row, receiptUrl: null } as TransactionRow).receipt, { url: null, pdfUrl: null });
  });
  it("builds the receipt PDF link with or without a query string", () => {
    assert.equal(receiptPdfUrl("https://pay.stripe.com/receipts/x?s=ap"), "https://pay.stripe.com/receipts/x/pdf?s=ap");
    assert.equal(receiptPdfUrl("https://pay.stripe.com/receipts/x"), "https://pay.stripe.com/receipts/x/pdf");
    assert.equal(receiptPdfUrl("https://pay.stripe.com/receipts/x/?s=ap"), "https://pay.stripe.com/receipts/x/pdf?s=ap");
    assert.equal(receiptPdfUrl(null), null);
  });
  it("pages the list and 404s for an unknown transaction", async () => {
    const page = await svc.list({}, { page: 2, limit: 20, offset: 20 });
    assert.deepEqual([page.page, page.total, page.totalPages], [2, 41, 3]);
    await assert.rejects(svc.get("nope"), NotFoundException);
    assert.equal((await svc.get("t1")).id, "t1");
  });
});
