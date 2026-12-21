import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Catalogue, Quote } from "@/lib/billing-api";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), useSearchParams: () => new URLSearchParams(), usePathname: () => "/" }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));
vi.mock("../dashboard-shell", () => ({ DashboardShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("@/lib/orgs", () => ({ useSelectedOrg: () => "Acme", useCurrentOrg: () => ({ id: "org-1", name: "Acme", products: [] }) }));
vi.mock("./card-form", () => ({ CardForm: ({ clientSecret, orderId }: { clientSecret: string; orderId: string }) => <div data-testid="card-form" data-order={orderId} data-has-secret={clientSecret ? "yes" : "no"} /> }));

const api = { fetchCatalogue: vi.fn(), createQuote: vi.fn(), getWallet: vi.fn(), placeOrder: vi.fn() };
vi.mock("@/lib/billing-api", async (orig) => ({ ...(await orig<typeof import("@/lib/billing-api")>()), fetchCatalogue: (...a: unknown[]) => api.fetchCatalogue(...a), createQuote: (...a: unknown[]) => api.createQuote(...a), getWallet: (...a: unknown[]) => api.getWallet(...a), placeOrder: (...a: unknown[]) => api.placeOrder(...a) }));

import { ApiError } from "@/lib/account";
import { resetCartCache, addToCart } from "@/lib/cart";
import { resetCatalogueCache } from "@/lib/catalogue";
import { CartPage, ReviewAndPay } from "./checkout-flow";

const catalogue: Catalogue = { currency: "AED", vatRate: "0.05", products: [{ code: "kyb", name: "KYB", onSale: true, oneTimeFees: [], plans: [{ familyCode: "core", name: "Core", description: null, sortOrder: 1, features: {}, maxUsers: null, trialDays: null, monthly: { planId: "m1", price: "42.00" }, yearly: null, yearlySaving: null, yearlyMonthsFree: null, extras: [] }] }] };
const quote: Quote = {
  quoteId: "q1", expiresAt: new Date(Date.now() + 600000).toISOString(), currency: "AED", vatRate: "0.05", coupon: null,
  items: [{ productCode: "kyb", planId: "m1", planName: "Core", interval: "month", lines: [{ type: "plan", name: "Core", quantity: 1, unitPrice: "42.00", amount: "42.00" }], subtotal: "42.00", discount: "0.00", net: "42.00", vat: "2.10", total: "44.10", walletApplied: "0.00", dueNow: "44.10" }],
  subtotal: "42.00", discount: "0.00", vat: "2.10", total: "44.10", walletApplied: "0.00", dueNow: "44.10",
};

beforeEach(() => {
  vi.clearAllMocks(); resetCatalogueCache(); resetCartCache(); localStorage.clear();
  api.fetchCatalogue.mockResolvedValue(catalogue);
  api.createQuote.mockResolvedValue(quote);
  api.getWallet.mockResolvedValue({ currency: "AED", balance: "0.00", reserved: "0.00", available: "0.00", entries: [] });
  addToCart({ productCode: "kyb", familyCode: "core", interval: "month", modules: [], addons: [], fees: [] });
});

describe("cart page", () => {
  it("shows Core's quote, including VAT at Core's configured rate", async () => {
    render(<CartPage />);
    expect((await screen.findAllByText("AED 44.10")).length).toBeGreaterThan(0);
    expect(screen.getByText("VAT (5%)")).toBeTruthy();
    expect(api.createQuote.mock.calls[0]![0]).toBe("org-1");
  });
  it("shows Core's refusal when the organisation already has the product", async () => {
    api.createQuote.mockRejectedValue(new ApiError("Your organisation already has this product.", 409, "ALREADY_SUBSCRIBED"));
    render(<CartPage />);
    expect(await screen.findByText("You already have this product")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Manage subscriptions" })).toBeTruthy();
  });
  it("shows an error with retry when pricing fails", async () => {
    api.createQuote.mockRejectedValueOnce(new Error("Service unavailable")).mockResolvedValue(quote);
    render(<CartPage />);
    await screen.findByRole("alert");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect((await screen.findAllByText("AED 44.10")).length).toBeGreaterThan(0);
  });
  it("shows the empty state", async () => {
    localStorage.clear(); resetCartCache();
    render(<CartPage />);
    expect(await screen.findByText("Your cart is empty")).toBeTruthy();
  });
});

describe("review and pay", () => {
  it("has the promo field only once Core has priced the cart, and no raw card fields", async () => {
    let release!: (q: Quote) => void;
    api.createQuote.mockReturnValue(new Promise<Quote>((r) => { release = r; }));
    render(<ReviewAndPay />);
    expect(screen.queryByLabelText(/Promotional code/)).toBeNull();
    release(quote);
    expect(await screen.findByLabelText(/Promotional code/)).toBeTruthy();
    expect(document.querySelector("input[autocomplete^='cc-']")).toBeNull();
    expect(screen.queryByLabelText(/card number|expiry|cvc/i)).toBeNull();
  });
  it("places the order with ids only and hands the client secret to the card form, never to storage", async () => {
    api.placeOrder.mockResolvedValue({ id: "ord-1", status: "pending_payment", paymentMethod: "card", proformaId: null, clientSecret: "seti_123_secret_abc" });
    render(<ReviewAndPay />);
    await screen.findByLabelText(/Promotional code/);
    await userEvent.click(screen.getByRole("checkbox", { name: /I agree/ }));
    await userEvent.click(screen.getByRole("button", { name: /Continue to card/ }));
    const form = await screen.findByTestId("card-form");
    expect(form.getAttribute("data-order")).toBe("ord-1");
    expect(form.getAttribute("data-has-secret")).toBe("yes");
    expect(api.placeOrder).toHaveBeenCalledWith("q1", "card", expect.stringMatching(/^[0-9a-f-]{36}$/));
    expect(JSON.stringify({ ...localStorage })).not.toContain("secret");
    expect(JSON.stringify({ ...sessionStorage })).not.toContain("secret");
    expect(window.location.href).not.toContain("secret");
  });
  it("sends a bank-transfer order to the proforma Core issued", async () => {
    api.placeOrder.mockResolvedValue({ id: "ord-2", status: "awaiting_transfer", paymentMethod: "bank_transfer", proformaId: "11111111-1111-1111-1111-111111111111" });
    render(<ReviewAndPay />);
    await screen.findByLabelText(/Promotional code/);
    await userEvent.click(screen.getByRole("radio", { name: /Bank transfer/ }));
    await userEvent.click(screen.getByRole("checkbox", { name: /I agree/ }));
    await userEvent.click(screen.getByRole("button", { name: /Get proforma/ }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/products/checkout/bank-transfer?proforma=11111111-1111-1111-1111-111111111111"));
  });
  it("shows a stale quote message and reprices", async () => {
    api.placeOrder.mockRejectedValue(new ApiError("A price changed.", 409, "QUOTE_STALE"));
    render(<ReviewAndPay />);
    await screen.findByLabelText(/Promotional code/);
    await userEvent.click(screen.getByRole("checkbox", { name: /I agree/ }));
    await userEvent.click(screen.getByRole("button", { name: /Continue to card/ }));
    expect((await screen.findByText(/A price changed/))).toBeTruthy();
    await waitFor(() => expect(api.createQuote.mock.calls.length).toBeGreaterThan(1));
  });
});
