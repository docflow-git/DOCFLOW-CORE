import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Catalogue, Proforma } from "@/lib/billing-api";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), useSearchParams: () => new URLSearchParams(), usePathname: () => "/" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));
vi.mock("../dashboard-shell", () => ({ DashboardShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/lib/orgs", () => ({ useSelectedOrg: () => "Acme", useCurrentOrg: () => ({ id: "org-1", name: "Acme", products: [] }) }));

const fetchCatalogue = vi.fn();
const uploadReceipt = vi.fn();
vi.mock("@/lib/billing-api", async (orig) => ({ ...(await orig<typeof import("@/lib/billing-api")>()), fetchCatalogue: (...a: unknown[]) => fetchCatalogue(...a), uploadReceipt: (...a: unknown[]) => uploadReceipt(...a) }));

import { ReceiptForm } from "./bank-flow";
import { orderOutcome, itemPill } from "./order-complete";
import { ProductPage } from "./product-page";
import { resetCatalogueCache } from "@/lib/catalogue";
import { resetCartCache } from "@/lib/cart";

const catalogue = (over: Partial<Catalogue["products"][number]> = {}): Catalogue => ({
  currency: "AED", vatRate: "0.05",
  products: [{
    code: "kyb", name: "DocFlow KYB", onSale: true, oneTimeFees: [],
    plans: [{ familyCode: "kyb_core", name: "KYB Core", description: null, sortOrder: 1, features: {}, maxUsers: 3, trialDays: null,
      monthly: { planId: "m1", price: "42.00" }, yearly: { planId: "y1", price: "420.00" }, yearlySaving: "84.00", yearlyMonthsFree: 2,
      extras: [{ extraId: "addon1", code: "cap", name: "Capacity pack", kind: "addon", description: null, unlocks: null, unit: null, maxQuantity: 5, availability: "paid", priceMonthly: "10.00", priceYearly: null }] }],
    ...over,
  }],
});

beforeEach(() => { vi.clearAllMocks(); resetCatalogueCache(); resetCartCache(); localStorage.clear(); });

describe("product page reads the live catalogue", () => {
  it("shows Core's prices and the saving derived by Core", async () => {
    fetchCatalogue.mockResolvedValue(catalogue());
    render(<ProductPage code="kyb" fallbackName="DocFlow KYB" />);
    expect(await screen.findByText("KYB Core")).toBeTruthy();
    expect(screen.getByText("42")).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: /Annually, 2 months free/ }));
    expect(screen.getByText("420")).toBeTruthy();
    expect(screen.getByText(/Save AED 84 · 2 months free/)).toBeTruthy();
  });
  it("hides the Annually option when no plan has a yearly price", async () => {
    const c = catalogue(); c.products[0]!.plans[0]!.yearly = null; c.products[0]!.plans[0]!.yearlySaving = null; c.products[0]!.plans[0]!.yearlyMonthsFree = null;
    fetchCatalogue.mockResolvedValue(c);
    render(<ProductPage code="kyb" fallbackName="DocFlow KYB" />);
    await screen.findByText("KYB Core");
    expect(screen.queryByRole("radiogroup", { name: "Billing period" })).toBeNull();
  });
  it("says a product with no public plan is not on sale, with no price", async () => {
    fetchCatalogue.mockResolvedValue(catalogue({ code: "workspace", name: "DocFlow Workspace", onSale: false, plans: [] }));
    render(<ProductPage code="workspace" fallbackName="DocFlow Workspace" />);
    expect(await screen.findByText("Not on sale")).toBeTruthy();
    expect(screen.queryByText(/AED/)).toBeNull();
    expect(screen.queryByRole("button", { name: /pre-order|add to cart/i })).toBeNull();
  });
  it("tells customers Suite plans and HR and Inventory modules will be updated", async () => {
    fetchCatalogue.mockResolvedValue(catalogue({ code: "suite", name: "DocFlow Suite", onSale: false, plans: [] }));
    render(<ProductPage code="suite" fallbackName="DocFlow Suite" />);
    expect(await screen.findByText("Suite plans, including HR and Inventory modules, will be updated.")).toBeTruthy();
    expect(screen.queryByText(/AED/)).toBeNull();
  });
  it("shows an error with retry when the catalogue cannot be loaded", async () => {
    fetchCatalogue.mockRejectedValueOnce(new Error("boom")).mockResolvedValue(catalogue());
    render(<ProductPage code="kyb" fallbackName="DocFlow KYB" />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("KYB Core")).toBeTruthy();
  });
  it("adds identifiers to the cart, never a price", async () => {
    fetchCatalogue.mockResolvedValue(catalogue());
    render(<ProductPage code="kyb" fallbackName="DocFlow KYB" />);
    await screen.findByText("KYB Core");
    await userEvent.click(screen.getByRole("button", { name: "Select" }));
    await userEvent.click(screen.getByRole("button", { name: "One more Capacity pack" }));
    await userEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    const saved = JSON.parse(localStorage.getItem("df-store-cart-v4")!);
    expect(saved.entries).toEqual([{ productCode: "kyb", familyCode: "kyb_core", interval: "month", modules: [], addons: [{ extraId: "addon1", quantity: 1 }], fees: [] }]);
    expect(push).toHaveBeenCalledWith("/products/cart");
  });
});

describe("order outcome comes from Core's order, not the redirect", () => {
  const item = (status: string) => ({ status }) as never;
  it("maps statuses", () => {
    expect(orderOutcome({ status: "paid", paymentMethod: "card", items: [item("paid")] })).toBe("paid");
    expect(orderOutcome({ status: "pending_payment", paymentMethod: "card", items: [item("processing")] })).toBe("pending");
    expect(orderOutcome({ status: "pending_payment", paymentMethod: "card", items: [item("requires_action")] })).toBe("needs_action");
    expect(orderOutcome({ status: "partially_paid", paymentMethod: "card", items: [item("paid"), item("failed")] })).toBe("failed");
    expect(orderOutcome({ status: "pending_payment", paymentMethod: "card", items: [item("pending")] })).toBe("not_confirmed");
    expect(orderOutcome({ status: "awaiting_transfer", paymentMethod: "bank_transfer", items: [item("pending")] })).toBe("awaiting_transfer");
    expect(orderOutcome({ status: "expired", paymentMethod: "card", items: [] })).toBe("closed");
  });
  it("only a paid item is Active", () => {
    expect(itemPill("paid").label).toBe("Active");
    expect(itemPill("processing").label).not.toBe("Active");
    expect(itemPill("pending").label).not.toBe("Active");
  });
});

describe("bank transfer receipt form", () => {
  const proforma = { id: "pf1", number: "PF-1", reference: "DFP-ABC", amountDue: "105.00" } as Proforma;
  const pdf = (name = "r.pdf", size = 100) => new File([new Uint8Array(size)], name, { type: "application/pdf" });
  const png = new File([new Uint8Array(10)], "r.exe", { type: "application/x-msdownload" });

  it("blocks a wrong file type before any upload", async () => {
    render(<ReceiptForm proforma={proforma} onUploaded={vi.fn()} />);
    await userEvent.upload(screen.getByLabelText("Transfer receipt"), png, { applyAccept: false });
    expect((await screen.findByRole("alert")).textContent).toMatch(/PDF, PNG or JPG/);
    await userEvent.click(screen.getByRole("button", { name: /Submit/ }));
    expect(uploadReceipt).not.toHaveBeenCalled();
  });
  it("blocks an oversize file", async () => {
    render(<ReceiptForm proforma={proforma} onUploaded={vi.fn()} />);
    await userEvent.upload(screen.getByLabelText("Transfer receipt"), pdf("big.pdf", 6 * 1024 * 1024));
    expect((await screen.findByRole("alert")).textContent).toMatch(/too large/);
  });
  it("uploads with the amount normalised and the reference prefilled", async () => {
    uploadReceipt.mockResolvedValue({ receiptId: "r1", status: "receipt_submitted", scanStatus: "clean" });
    const onUploaded = vi.fn();
    render(<ReceiptForm proforma={proforma} onUploaded={onUploaded} />);
    await userEvent.upload(screen.getByLabelText("Transfer receipt"), pdf());
    await userEvent.click(screen.getByRole("button", { name: /Submit/ }));
    await waitFor(() => expect(uploadReceipt).toHaveBeenCalled());
    expect(uploadReceipt.mock.calls[0]![0]).toBe("pf1");
    expect(uploadReceipt.mock.calls[0]![2]).toMatchObject({ claimedAmount: "105.00", claimedReference: "DFP-ABC" });
    expect(await screen.findByText(/Receipt submitted/)).toBeTruthy();
    expect(onUploaded).toHaveBeenCalled();
  });
  it("shows Core's refusal", async () => {
    uploadReceipt.mockRejectedValue(new Error("This proforma has expired."));
    render(<ReceiptForm proforma={proforma} onUploaded={vi.fn()} />);
    await userEvent.upload(screen.getByLabelText("Transfer receipt"), pdf());
    await userEvent.click(screen.getByRole("button", { name: /Submit/ }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/expired/);
  });
});

/** Guards the brief: no raw card fields anywhere, no hardcoded prices/bank details, no secret persistence. */
describe("source guard", () => {
  const files: string[] = [];
  const walk = (dir: string) => { for (const f of readdirSync(dir)) { const p = join(dir, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(tsx?|css)$/.test(f) && !/\.test\./.test(f)) files.push(p); } };
  walk(join(__dirname, "../.."));
  const src = files.map((f) => ({ f, text: readFileSync(f, "utf8") }));
  const find = (re: RegExp) => src.filter(({ text }) => re.test(text)).map(({ f }) => f.replace(/.*\/src\//, ""));

  it("has no raw card number, expiry or CVC inputs", () => {
    expect(find(/autoComplete=["']cc-|id=["']card-(number|exp|cvc)|name=["'](cardnumber|cvc)/i)).toEqual([]);
  });
  it("has no hardcoded bank details or annual rule", () => {
    expect(find(/AE\d{21}|WIOBAEAD|ANNUAL_MONTHS|pay for 10 months/)).toEqual([]);
  });
  it("never writes a client secret to storage or the console", () => {
    expect(find(/(localStorage|sessionStorage)\.setItem\([^)]*[sS]ecret/)).toEqual([]);
    expect(find(/console\.\w+\([^)]*[sS]ecret/)).toEqual([]);
  });
  it("has no KYB Core row in a Suite comparison", () => {
    expect(find(/"KYB Core", "Availability"/)).toEqual([]);
  });
});
