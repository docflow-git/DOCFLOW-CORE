import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderPaymentSuccessEmail, type PaymentSuccessData } from "./templates/payment-success";

const data: PaymentSuccessData = {
  customerName: "Dev User", productName: "DocFlow KYB", planName: "Starter", amount: "99.00", currency: "AED", billingInterval: "month",
  invoiceNumber: "INV-0001", paidAt: "2026-12-01T10:00:00.000Z", renewsAt: "2027-01-01T10:00:00.000Z",
  hostedInvoiceUrl: "https://invoice.stripe.com/i/acct_1/test_abc", invoicePdfUrl: "https://pay.stripe.com/invoice/x/pdf",
};

describe("payment success email", () => {
  it("shows what was paid, for which plan, and links the invoice", () => {
    const { subject, html, text } = renderPaymentSuccessEmail(data);
    assert.equal(subject, "Payment received - Invoice INV-0001");
    for (const part of ["AED 99.00", "Starter", "DocFlow KYB", "INV-0001", "Dev User", "https://invoice.stripe.com/i/acct_1/test_abc"]) {
      assert.ok(html.includes(part), `html is missing ${part}`);
      assert.ok(text.includes(part), `text is missing ${part}`);
    }
    assert.match(html, /attached to this email as a PDF/);
  });

  it("escapes names so a customer cannot inject HTML into the email", () => {
    const { html } = renderPaymentSuccessEmail({ ...data, customerName: `<script>alert(1)</script>`, planName: `A&B "x"` });
    assert.ok(!html.includes("<script>"));
    assert.ok(html.includes("&lt;script&gt;"));
    assert.ok(html.includes("A&amp;B &quot;x&quot;"));
  });

  it("leaves out the button for a non-https link and the PDF line when there is no PDF", () => {
    const { html, text } = renderPaymentSuccessEmail({ ...data, hostedInvoiceUrl: "javascript:alert(1)", invoicePdfUrl: null });
    assert.ok(!html.includes("View invoice"));
    assert.ok(!html.includes("javascript:"));
    assert.ok(!/attached to this email/.test(html) && !/attached to this email/.test(text));
  });
});
