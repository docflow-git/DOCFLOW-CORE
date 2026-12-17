import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProductChip, ProductChips } from "./product-chip";

vi.mock("@/lib/keycloak", () => ({ authFetch: vi.fn(), getKeycloak: vi.fn() }));
const { seatCell } = await import("../purchase/after-purchase");

describe("product chips (Members page, Products column)", () => {
  it("shows the product name; with a label (the role in that product, later) it reads 'KYB · Maker'", () => {
    const { container, rerender } = render(<ProductChip name="KYB" />);
    expect(container.textContent).toBe("KYB");
    rerender(<ProductChip name="KYB" label="Maker" />);
    expect(container.textContent).toBe("KYB·Maker");
    expect(screen.getByText("Maker")).toBeTruthy();
  });

  it("one chip per product, named by code; labels per product code; '—' when there are none", () => {
    const names: Record<string, string> = { kyb: "KYB", workspace: "Workspace" };
    const { container, rerender } = render(<ProductChips codes={["kyb", "workspace"]} name={(c) => names[c] ?? c} labels={{ kyb: "Checker" }} />);
    expect([...container.querySelectorAll("span.rounded-full")].map((e) => e.textContent)).toEqual(["KYB·Checker", "Workspace"]);
    rerender(<ProductChips codes={[]} name={(c) => c} />);
    expect(container.textContent).toBe("—");
  });
});

describe("Subscriptions page: used / included seats per subscription", () => {
  it("formats the seat use", () => {
    expect(seatCell({ product: "kyb", live: true, limit: 5, used: 4 })).toBe("4 / 5 seats");
    expect(seatCell({ product: "kyb", live: true, limit: null, used: 7 })).toBe("7 seats · unlimited");
    expect(seatCell({ product: "kyb", live: true, limit: null, used: 1 })).toBe("1 seat · unlimited");
    expect(seatCell({ product: "kyb", live: false, limit: null, used: 2 })).toBe("—");
    expect(seatCell(undefined)).toBe("—");
  });
});
