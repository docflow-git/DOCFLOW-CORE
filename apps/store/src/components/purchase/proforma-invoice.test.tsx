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
    expect(within(invoice).getByText("IBAN")).toBeTruthy();
    expect(within(invoice).getByText("AE070331234567890123456")).toBeTruthy();
    expect(within(invoice).getByText("DFP-JA8BGCCP56")).toBeTruthy();
  });

  it("keeps IBAN as the label", () => {
    expect(humaniseKey("IBAN")).toBe("IBAN");
    expect(humaniseKey("iban")).toBe("IBAN");
    expect(humaniseKey("accountName")).toBe("Account name");
  });
});
