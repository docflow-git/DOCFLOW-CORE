import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const listSubscriptions = vi.fn();
const getWallet = vi.fn();
const getManageDashboard = vi.fn();
const cancelSubscription = vi.fn();

vi.mock("@/lib/billing-api", async (orig) => ({ ...(await orig<typeof import("@/lib/billing-api")>()), listSubscriptions: (...a: unknown[]) => listSubscriptions(...a), getWallet: (...a: unknown[]) => getWallet(...a),
  getManageDashboard: (...a: unknown[]) => getManageDashboard(...a), cancelSubscription: (...a: unknown[]) => cancelSubscription(...a) }));
vi.mock("@/lib/orgs", () => ({ useCurrentOrg: () => ({ id: "org-1", name: "Acme" }), useSelectedOrg: () => "Acme" }));
vi.mock("@/lib/members", () => ({ getMembers: () => Promise.resolve({ seats: [] }) }));
vi.mock("../dashboard-shell", () => ({ DashboardShell: ({ children }: { children: React.ReactNode }) => <div>{children}</div> }));
vi.mock("next/link", () => ({ default: ({ href, children, ...r }: { href: string; children: React.ReactNode }) => <a href={href} {...r}>{children}</a> }));

import { SubscriptionsRenewals } from "./after-purchase";

const row = { id: "s1", productCode: "kyb", productName: "DocFlow KYB", productUrl: null, planId: "p", planName: "KYB Core", maxUsers: null, status: "active", trialEnd: null, currentPeriodEnd: "2099-01-10T00:00:00Z", cancelAtPeriodEnd: false, priceAmount: "42.00", currency: "AED", billingInterval: "month", intervalCount: 1, createdAt: "2026-01-01T00:00:00Z", accessStatus: "active", endsAt: null };

describe("SubscriptionsRenewals", () => {
  beforeEach(() => { listSubscriptions.mockReset(); getWallet.mockReset(); getWallet.mockResolvedValue({ currency: "AED", balance: "0.00", reserved: "0.00", available: "0.00", entries: [] });
    getManageDashboard.mockReset(); getManageDashboard.mockRejectedValue(new Error("not owner")); cancelSubscription.mockReset(); });

  it("shows live rows and no sample card", async () => {
    listSubscriptions.mockResolvedValue([row]);
    render(<SubscriptionsRenewals />);
    expect(await screen.findByText("KYB Core")).toBeTruthy();
    expect(screen.queryByText(/4242/)).toBeNull();
    expect(screen.queryByText(/Examples of other states/)).toBeNull();
    expect(listSubscriptions).toHaveBeenCalledWith("org-1");
  });

  it("shows an empty state", async () => {
    listSubscriptions.mockResolvedValue([]);
    render(<SubscriptionsRenewals />);
    expect(await screen.findByText(/no subscriptions yet/i)).toBeTruthy();
  });

  it("shows an error and retries", async () => {
    listSubscriptions.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce([row]);
    render(<SubscriptionsRenewals />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: /try again/i }));
    await waitFor(() => expect(screen.getByText("KYB Core")).toBeTruthy());
  });

  const managed = (actions: object, extra: object = {}) => ({ id: "s1", productCode: "kyb", planId: "p", planName: "KYB Core", status: "active", paymentMethod: "card", renewalDate: "2099-01-10T00:00:00Z", cancelAtPeriodEnd: false, pendingChange: null, actions: { upgrade: [], downgrade: [], cancel: true, resume: false, ...actions }, ...extra });

  it("one-plan product: only Cancel, no Add capacity", async () => {
    listSubscriptions.mockResolvedValue([row]);
    getManageDashboard.mockResolvedValue({ subscriptions: [managed({})] });
    render(<SubscriptionsRenewals />);
    expect(await screen.findByRole("button", { name: "Cancel" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Upgrade" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Downgrade" })).toBeNull();
    expect(screen.queryByText("Add capacity")).toBeNull();
  });

  it("middle plan: Upgrade and Downgrade; top plan: Downgrade only", async () => {
    listSubscriptions.mockResolvedValue([row]);
    getManageDashboard.mockResolvedValue({ subscriptions: [managed({ upgrade: [{ planId: "u", name: "Ultimate" }], downgrade: [{ planId: "d", name: "Standard" }] })] });
    const { unmount } = render(<SubscriptionsRenewals />);
    expect(await screen.findByRole("button", { name: "Upgrade" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Downgrade" })).toBeTruthy();
    unmount();
    getManageDashboard.mockResolvedValue({ subscriptions: [managed({ downgrade: [{ planId: "d", name: "Pro" }] })] });
    render(<SubscriptionsRenewals />);
    expect(await screen.findByRole("button", { name: "Downgrade" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Upgrade" })).toBeNull();
  });

  it("AML gets Add capacity", async () => {
    listSubscriptions.mockResolvedValue([{ ...row, productCode: "aml", productName: "DocFlow AML" }]);
    getManageDashboard.mockResolvedValue({ subscriptions: [managed({}, { productCode: "aml" })] });
    render(<SubscriptionsRenewals />);
    expect(await screen.findByText("Add capacity")).toBeTruthy();
  });

  it("cancels at period end after confirming", async () => {
    listSubscriptions.mockResolvedValue([row]);
    getManageDashboard.mockResolvedValue({ subscriptions: [managed({})] });
    cancelSubscription.mockResolvedValue({ status: "cancelling", endsAt: "2099-01-10T00:00:00Z" });
    render(<SubscriptionsRenewals />);
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel subscription" }));
    await waitFor(() => expect(cancelSubscription).toHaveBeenCalledWith("org-1", "s1"));
  });

  it("non-owner sees a View link only", async () => {
    listSubscriptions.mockResolvedValue([row]);
    render(<SubscriptionsRenewals />);
    expect(await screen.findByText("View")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });
});
