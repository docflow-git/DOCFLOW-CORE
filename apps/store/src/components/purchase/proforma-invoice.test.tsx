import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Proforma } from "@/lib/billing-api";

const getProforma = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams("proforma=11111111-1111-1111-1111-111111111111"),
  usePathname: () => "/products/checkout/proforma",
}));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));
vi.mock("../dashboard-shell", () => ({ DashboardShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/lib/billing-api", async (orig) => ({
  ...(await orig<typeof import("@/lib/billing-api")>()),
  getProforma: (...a: unknown[]) => getProforma(...a),
}));

import { humaniseKey, ProformaInvoice } from "./bank-flow";

const proforma = (bankDetails: Record<string, string>): Proforma => ({
  id: "11111111-1111-1111-1111-111111111111",
  number: "DF-PF-2026-000002",
  reference: "DFP-JA8BGCCP56",
  kind: "order",
  status: "open",
  currency: "AED",
  amountDue: "44.10",
  vat: "2.10",
  net: "42.00",
  validUntil: "2026-12-28T00:00:00.000Z",
  bankDetails,
  orderId: "ord-1",
  lines: [{ productCode: "kyb", description: "kyb (monthly)", net: "42.00", vat: "2.10", total: "44.10" }],
  receipt: null,
  rejection: null,
});

beforeEach(() => { vi.clearAllMocks(); });

describe("proforma invoice bank account", () => {
  it("prints the saved IBAN on the invoice itself", async () => {
    getProforma.mockResolvedValue(proforma({ IBAN: "AE070331234567890123456" }));
    render(<ProformaInvoice />);
    const invoice = await screen.findByRole("article");
    expect(within(invoice).getByText("IBAN: AE070331234567890123456")).toBeTruthy();
    expect(within(invoice).getByText("Reference: DFP-JA8BGCCP56")).toBeTruthy();
  });

  it("is laid out like the tax invoice: issuer, bill to, detailed rows and totals", async () => {
    getProforma.mockResolvedValue({
      ...proforma({ Company: "Cloud Consulting L.L.C-FZ", Address: "Meydan Grandstand, Dubai, UAE", TRN: "104637950700003", "Account name": "Cloud Consulting L.L.C-FZ", Bank: "WIO Bank PJSC", IBAN: "AE830860000009596510246" }),
      amountDue: "525.00", vat: "25.00", net: "500.00", issuedAt: "2026-12-22T08:00:00.000Z",
      billTo: { name: "TestLLC", addressLines: ["Dubai"], trn: "134780954301003" },
      rows: [{ description: "Onboarding Fee", detail: "One-time fee", quantity: 1, uom: "Service", unitPrice: "500.00", gross: "500.00", discountPercent: "0", discount: "0.00", subtotal: "500.00", vatPercent: "5", vat: "25.00", total: "525.00" }],
      totals: { gross: "500.00", discount: "0.00", net: "500.00", vat: "25.00", total: "525.00", walletApplied: "0.00", amountDue: "525.00" },
    });
    render(<ProformaInvoice />);
    const invoice = await screen.findByRole("article");
    const w = within(invoice);
    expect(w.getByText("Cloud Consulting L.L.C-FZ")).toBeTruthy();
    expect(w.getByText("TRN: 104637950700003")).toBeTruthy();
    expect(w.getByText("Account name: Cloud Consulting L.L.C-FZ")).toBeTruthy();
    expect(w.queryByText(/^Company:/)).toBeNull();
    expect(w.getByText("Invoice date: 2026-12-22")).toBeTruthy();
    expect(w.getByText("TestLLC")).toBeTruthy();
    expect(w.getByText("TRN: 134780954301003")).toBeTruthy();
    const row = w.getByText("Onboarding Fee").closest("tr")!;
    expect([...row.querySelectorAll("td")].map((td) => td.textContent)).toEqual(["1", "Onboarding FeeOne-time fee", "1", "Service", "500.00", "0", "500.00", "5", "25.00", "525.00"]);
    expect(w.getByText("Total Amount")).toBeTruthy();
    expect(w.getByText("Subscription Fee Discount")).toBeTruthy();
  });

  it("keeps IBAN as the label", () => {
    expect(humaniseKey("IBAN")).toBe("IBAN");
    expect(humaniseKey("iban")).toBe("IBAN");
    expect(humaniseKey("accountName")).toBe("Account name");
  });
});
