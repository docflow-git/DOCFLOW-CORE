import { describe, expect, it } from "vitest";
import { HISTORY_FILTERS, historyDocs, historyStatus, SUPPORT_HREF, type HistoryRow } from "./transaction-history";

const row = (o: Partial<HistoryRow>): HistoryRow => ({
  kind: "transaction", id: "t1", number: "DF-INV-2026-000001", status: "paid", product: "DocFlow KYB · Starter", date: "2026-12-25T10:00:00Z",
  amount: "103.95", currency: "AED", paymentMethod: "card", proformaId: null, hostedInvoiceUrl: null, invoicePdfUrl: null, receiptUrl: null, rejectionReason: null, ...o,
});
const proforma = (o: Partial<HistoryRow>) => row({ kind: "proforma", id: "p1", number: "DF-PF-2026-000001", paymentMethod: "bank_transfer", proformaId: "p1", ...o });
const labels = (r: HistoryRow) => historyDocs(r).docs.map((d) => d.label);

describe("transaction history", () => {
  it("labels and colours every status", () => {
    expect(historyStatus("awaiting_payment")).toEqual({ label: "Awaiting payment", tone: "warning" });
    expect(historyStatus("under_review")).toEqual({ label: "Under review", tone: "warning" });
    expect(historyStatus("paid")).toEqual({ label: "Paid", tone: "success" });
    expect(historyStatus("rejected")).toEqual({ label: "Rejected", tone: "danger" });
    expect(historyStatus("expired")).toEqual({ label: "Expired", tone: "muted" });
    expect(historyStatus("refunded")).toEqual({ label: "Refunded", tone: "muted" });
    expect(HISTORY_FILTERS).toHaveLength(6);
  });

  it("awaiting payment: Proforma and Upload receipt", () => {
    const d = historyDocs(proforma({ status: "awaiting_payment" }));
    expect(labels(proforma({ status: "awaiting_payment" }))).toEqual(["Proforma", "Upload receipt"]);
    expect(d.docs[0]).toMatchObject({ type: "popup", doc: "proforma", proformaId: "p1" });
    expect(d.docs[1]).toMatchObject({ type: "link", href: "/products/checkout/bank-transfer?proforma=p1" });
    expect(d.note).toBeNull();
  });

  it("under review: Proforma only", () => {
    expect(labels(proforma({ status: "under_review" }))).toEqual(["Proforma"]);
  });

  it("rejected: the finance reason and Upload again", () => {
    const d = historyDocs(proforma({ status: "rejected", rejectionReason: "Amount does not match" }));
    expect(d.note).toBe("Amount does not match");
    expect(d.docs.map((x) => x.label)).toEqual(["Upload again"]);
    expect(historyDocs(proforma({ status: "rejected" })).note).toBe("Finance could not confirm this transfer.");
  });

  it("expired: Already paid? Contact support", () => {
    const d = historyDocs(proforma({ status: "expired" }));
    expect(d.note).toBe("Already paid?");
    expect(d.docs).toEqual([{ type: "link", label: "Contact support", href: SUPPORT_HREF }]);
  });

  it("paid by bank transfer: Invoice (popup) and Receipt (download)", () => {
    const d = historyDocs(row({ status: "paid", paymentMethod: "bank_transfer", proformaId: "p1" }));
    expect(d.docs).toEqual([
      { type: "popup", label: "Invoice", doc: "invoice", proformaId: "p1" },
      { type: "download", label: "Receipt", proformaId: "p1" },
    ]);
  });

  it("paid by card: Invoice and Receipt from Stripe, only safe links", () => {
    expect(historyDocs(row({ invoicePdfUrl: "https://pay.stripe.com/inv.pdf", receiptUrl: "https://pay.stripe.com/r" })).docs).toEqual([
      { type: "link", label: "Invoice", href: "https://pay.stripe.com/inv.pdf", external: true },
      { type: "link", label: "Receipt", href: "https://pay.stripe.com/r", external: true },
    ]);
    expect(labels(row({ invoicePdfUrl: "javascript:alert(1)" }))).toEqual([]);
  });

  it("refunded keeps today's documents: PDF, View, Receipt", () => {
    expect(labels(row({ status: "refunded", invoicePdfUrl: "https://a/pdf", hostedInvoiceUrl: "https://a/view", receiptUrl: "https://a/r" }))).toEqual(["PDF", "View", "Receipt"]);
  });
});
