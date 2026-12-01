import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { StripeReceiptService } from "./stripe-receipt.service";
import type { StripeService } from "./stripe.service";

const service = (list: () => Promise<unknown>) => new StripeReceiptService({ client: { invoicePayments: { list } } } as unknown as StripeService);
const charge = (receipt_url: string | null) => ({ data: [{ payment: { payment_intent: { latest_charge: { receipt_url } } } }] });

describe("StripeReceiptService", () => {
  it("returns the receipt page of the invoice's card charge", async () => {
    assert.equal(await service(async () => charge("https://pay.stripe.com/receipts/invoices/ABC?s=ap")).urlFor("in_1"), "https://pay.stripe.com/receipts/invoices/ABC?s=ap");
  });
  it("is null when there is no charge, no payment, or no invoice id", async () => {
    assert.equal(await service(async () => charge(null)).urlFor("in_1"), null);
    assert.equal(await service(async () => ({ data: [] })).urlFor("in_1"), null);
    assert.equal(await service(async () => ({ data: [{ payment: { payment_intent: { latest_charge: "ch_unexpanded" } } }] })).urlFor("in_1"), null);
    assert.equal(await service(async () => charge("x")).urlFor(undefined), null);
  });
  it("never throws: a Stripe error must not fail the webhook event", async () => {
    assert.equal(await service(async () => { throw new Error("Stripe is down"); }).urlFor("in_1"), null);
  });
});
