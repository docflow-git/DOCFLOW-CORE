import { describe, expect, it } from "vitest";
import type { SubscriptionRow } from "./billing-api";
import { invoicePill, isLive, nextRenewal, safeUrl, subscriptionPill } from "./billing-data";

const sub = (o: Partial<SubscriptionRow>): SubscriptionRow => ({
  id: "1", productCode: "kyb", productName: "KYB", productUrl: null, planId: "p", planName: "Core", maxUsers: null, status: "active", trialEnd: null,
  currentPeriodEnd: "2030-01-10T00:00:00Z", cancelAtPeriodEnd: false, priceAmount: "42.00", currency: "AED", billingInterval: "month", intervalCount: 1,
  createdAt: "2026-01-01T00:00:00Z", accessStatus: "active", endsAt: null, ...o,
});

describe("billing-data helpers", () => {
  it("maps statuses to pills", () => {
    expect(subscriptionPill(sub({}))).toEqual({ label: "Active", tone: "success" });
    expect(subscriptionPill(sub({ accessStatus: "pending", status: "incomplete" })).label).toBe("Payment needed");
    expect(subscriptionPill(sub({ status: "past_due", accessStatus: "none" })).tone).toBe("muted");
    expect(subscriptionPill(sub({ cancelAtPeriodEnd: true })).label).toBe("Cancels at period end");
  });
  it("finds the soonest upcoming renewal, ignoring cancelling and past ones", () => {
    const now = new Date("2029-12-01T00:00:00Z");
    const rows = [
      sub({ id: "a", currentPeriodEnd: "2030-03-01T00:00:00Z" }),
      sub({ id: "b", currentPeriodEnd: "2030-01-05T00:00:00Z" }),
      sub({ id: "c", currentPeriodEnd: "2030-01-02T00:00:00Z", cancelAtPeriodEnd: true }),
      sub({ id: "d", currentPeriodEnd: "2029-01-01T00:00:00Z" }),
    ];
    expect(nextRenewal(rows, now)?.id).toBe("b");
    expect(nextRenewal([], now)).toBeNull();
  });
  it("tells live subscriptions from ended ones", () => {
    expect(isLive({ status: "active" })).toBe(true);
    expect(isLive({ status: "canceled" })).toBe(false);
  });
  it("only allows http(s) links", () => {
    expect(safeUrl("https://invoice.stripe.com/i/1")).toContain("https://");
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl(null)).toBeNull();
  });
  it("labels invoice states", () => {
    expect(invoicePill("paid").label).toBe("Paid");
    expect(invoicePill("weird_state").label).toBe("weird state");
  });
});
