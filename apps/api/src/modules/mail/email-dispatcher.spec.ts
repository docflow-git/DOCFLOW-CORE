import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DataSource } from "typeorm";
import { EmailDispatcher, retryDelaySeconds } from "./email-dispatcher.service";
import type { MailMessage, MailService } from "./mail.service";
import type { PaymentSuccessData } from "./templates/payment-success";

const payload: PaymentSuccessData = {
  customerName: "Dev", productName: "DocFlow KYB", planName: "Starter", amount: "99.00", currency: "AED", billingInterval: "month",
  invoiceNumber: "INV-0001", paidAt: "2026-12-01T10:00:00.000Z", renewsAt: null, hostedInvoiceUrl: "https://invoice.stripe.com/i/x", invoicePdfUrl: "https://pay.stripe.com/pdf",
};
const due = (over = {}) => ({ id: "e1", kind: "payment_success", to_email: "dev@docflow.ae", payload, attempts: 0, max_attempts: 3, ...over });

function setup(rows: object[], opts: { sendFails?: boolean; pdf?: "ok" | "http500" | "throws" } = {}) {
  const updates: { sql: string; params: unknown[] }[] = [];
  const sent: MailMessage[] = [];
  const ds = {
    query: async (sql: string, params: unknown[] = []) => {
      if (/WITH due AS/.test(sql)) return rows;
      updates.push({ sql, params });
      return [];
    },
  } as unknown as DataSource;
  const mail = {
    send: async (m: MailMessage) => {
      if (opts.sendFails) throw new Error("Azure down");
      sent.push(m);
      return "<id@docflow>";
    },
  } as unknown as MailService;
  const fetchPdf = async () => {
    if (opts.pdf === "throws") throw new Error("network");
    return new Response(opts.pdf === "http500" ? "no" : "%PDF-1.4", { status: opts.pdf === "http500" ? 500 : 200 });
  };
  const dispatcher = new EmailDispatcher(ds, mail);
  dispatcher.fetchPdf = fetchPdf;
  return { dispatcher, updates, sent };
}

describe("EmailDispatcher", () => {
  it("sends the email with the invoice PDF attached and marks it sent", async () => {
    const { dispatcher, updates, sent } = setup([due()]);
    assert.equal(await dispatcher.runOnce(), 1);
    assert.equal(sent.length, 1);
    assert.equal(sent[0]!.to, "dev@docflow.ae");
    assert.equal(sent[0]!.attachments?.[0]?.filename, "Invoice-INV-0001.pdf");
    assert.match(updates[0]!.sql, /status='sent'/);
    assert.equal(updates[0]!.params[1], "<id@docflow>");
  });

  it("still sends the email (with the link) when the PDF cannot be fetched", async () => {
    for (const pdf of ["http500", "throws"] as const) {
      const { dispatcher, sent } = setup([due()], { pdf });
      await dispatcher.runOnce();
      assert.equal(sent.length, 1, `not sent for pdf=${pdf}`);
      assert.equal(sent[0]!.attachments, undefined);
      assert.ok(sent[0]!.html.includes("View invoice"));
    }
  });

  it("keeps the row pending with a backoff when sending fails, and records the error", async () => {
    const { dispatcher, updates } = setup([due()], { sendFails: true });
    await dispatcher.runOnce();
    assert.match(updates[0]!.sql, /status = CASE WHEN \$2 >= max_attempts THEN 'dead' ELSE 'pending' END/);
    assert.deepEqual([updates[0]!.params[1], updates[0]!.params[2], updates[0]!.params[3]], [1, "Azure down", "30"]);
  });

  it("counts the attempt so the last allowed failure makes the row dead", async () => {
    const { dispatcher, updates } = setup([due({ attempts: 2, max_attempts: 3 })], { sendFails: true });
    await dispatcher.runOnce();
    assert.equal(updates[0]!.params[1], 3); // 3 >= max_attempts(3) -> 'dead' in SQL
  });

  it("does nothing when no email is due", async () => {
    const { dispatcher, sent } = setup([]);
    assert.equal(await dispatcher.runOnce(), 0);
    assert.equal(sent.length, 0);
  });

  it("backs off exponentially", () => {
    assert.deepEqual([1, 2, 3, 4].map(retryDelaySeconds), [30, 60, 120, 240]);
  });
});
