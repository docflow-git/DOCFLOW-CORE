import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { EntityManager } from "typeorm";
import { fromMinorUnits, PaymentEmailService } from "./payment-email.service";

const SUB_ROW = {
  id: "sub-uuid", org_id: "org-uuid", billing_interval: "month", product_code: "kyb", current_period_end: null,
  email: "dev@docflow.ae", first_name: "Dev", last_name: "User", billing_email: "billing@docflow.ae", plan_name: "Starter", product_name: "DocFlow KYB",
};

/** Records every query; answers the subscription lookup with `sub` and the insert with `inserted`. */
function fakeManager(sub: object | undefined, inserted = true) {
  const calls: { sql: string; params: unknown[] }[] = [];
  const m = {
    query: async (sql: string, params: unknown[] = []) => {
      calls.push({ sql, params });
      if (/FROM subscriptions s/.test(sql)) return sub ? [sub] : [];
      if (/INSERT INTO email_outbox/.test(sql)) return inserted ? [{ id: "x" }] : [];
      throw new Error(`unexpected query ${sql}`);
    },
  } as unknown as EntityManager;
  return { m, calls };
}

const invoice = (over: Record<string, unknown> = {}) =>
  ({
    id: "in_123", number: "INV-0001", amount_paid: 9900, currency: "aed", created: 1_800_000_000,
    status_transitions: { paid_at: 1_800_000_100 }, hosted_invoice_url: "https://invoice.stripe.com/i/x", invoice_pdf: "https://pay.stripe.com/pdf",
    parent: { subscription_details: { subscription: "sub_stripe" } }, lines: { data: [{ period: { end: 1_802_592_000 } }] }, ...over,
  }) as never;

describe("fromMinorUnits", () => {
  it("formats cents without floats", () => {
    assert.equal(fromMinorUnits(9900), "99.00");
    assert.equal(fromMinorUnits(5), "0.05");
    assert.equal(fromMinorUnits(123456), "1234.56");
    assert.equal(fromMinorUnits(0), "0.00");
  });
});

describe("PaymentEmailService.queuePaymentSuccess", () => {
  const svc = new PaymentEmailService();

  it("queues one email to the subscribing user, deduplicated by invoice id", async () => {
    const { m, calls } = fakeManager(SUB_ROW);
    assert.equal(await svc.queuePaymentSuccess(m, invoice()), true);
    const insert = calls.find((c) => /INSERT INTO email_outbox/.test(c.sql))!;
    assert.equal(insert.params[0], "payment_success:in_123");
    assert.equal(insert.params[1], "dev@docflow.ae");
    assert.match(insert.sql, /ON CONFLICT \(dedupe_key\) DO NOTHING/);
    const payload = JSON.parse(insert.params[4] as string);
    assert.deepEqual([payload.amount, payload.currency, payload.planName, payload.invoiceNumber, payload.customerName], ["99.00", "AED", "Starter", "INV-0001", "Dev User"]);
    assert.equal(payload.hostedInvoiceUrl, "https://invoice.stripe.com/i/x");
  });

  it("reports false when the same invoice was already queued", async () => {
    assert.equal(await svc.queuePaymentSuccess(fakeManager(SUB_ROW, false).m, invoice()), false);
  });

  it("falls back to the organisation billing email when the user has none", async () => {
    const { m, calls } = fakeManager({ ...SUB_ROW, email: null, first_name: null, last_name: null });
    await svc.queuePaymentSuccess(m, invoice());
    assert.equal(calls.find((c) => /INSERT INTO email_outbox/.test(c.sql))!.params[1], "billing@docflow.ae");
  });

  it("sends nothing for a zero-amount invoice (free trial) or a non-subscription invoice", async () => {
    const { m, calls } = fakeManager(SUB_ROW);
    assert.equal(await svc.queuePaymentSuccess(m, invoice({ amount_paid: 0 })), false);
    assert.equal(await svc.queuePaymentSuccess(m, invoice({ parent: null })), false);
    assert.equal(calls.length, 0);
  });

  it("throws when our subscription row is not there yet, so the Stripe event is retried", async () => {
    await assert.rejects(svc.queuePaymentSuccess(fakeManager(undefined).m, invoice()), /not in the database yet/);
  });
});
