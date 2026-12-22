import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toFils } from "../pricing/money";
import { allocate, itemRows, type StoredLine } from "./proforma-rows";

const L = (type: StoredLine["type"], name: string, amount: string, quantity = 1): StoredLine => ({ type, name, quantity, unit: toFils(amount) / quantity, amount: toFils(amount) });

describe("proforma rows", () => {
  it("allocate keeps the parts adding up to the total", () => {
    assert.deepEqual(allocate(100, [1, 1, 1]), [33, 33, 34]);
    assert.deepEqual(allocate(0, [5, 5]), [0, 0]);
    assert.deepEqual(allocate(10, [0, 5, 0]), [0, 10, 0]);
  });

  it("no discount: one row per line, VAT on each, totals match the item", () => {
    const rows = itemRows({ lines: [L("fee", "Onboarding Fee", "500.00")], interval: "month", productName: "Workspace", discount: 0, vat: toFils("25.00"), vatPercent: "5", discounted: () => true });
    assert.deepEqual(rows.map((r) => [r.description, r.quantity, r.uom, r.unitPrice, r.discountPercent, r.subtotal, r.vat, r.total]),
      [["Onboarding Fee", 1, "Service", "500.00", "0", "500.00", "25.00", "525.00"]]);
  });

  it("a plan-only coupon discounts the plan and module, never the fee; rows add up to the stored item", () => {
    const lines = [L("plan", "Standard", "100.00"), L("module", "Tasks", "66.00"), L("fee", "Setup", "50.00")];
    // 20% on plan + module = 33.20; net 182.80; VAT 5% = 9.14
    const rows = itemRows({ lines, interval: "month", productName: "Workspace", discount: toFils("33.20"), vat: toFils("9.14"), vatPercent: "5", discounted: (t) => t === "plan" || t === "module" });
    assert.deepEqual(rows.map((r) => r.discountPercent), ["20", "20", "0"]);
    assert.equal(rows[0].description, "Workspace · Standard");
    const sum = (k: "subtotal" | "vat" | "total") => rows.reduce((s, r) => s + toFils(r[k]), 0);
    assert.deepEqual([sum("subtotal"), sum("vat"), sum("total")], [toFils("182.80"), toFils("9.14"), toFils("191.94")]);
  });

  it("add-ons show quantity and unit price", () => {
    const [r] = itemRows({ lines: [L("addon", "Extra seats", "30.00", 3)], interval: "year", productName: "KYB", discount: 0, vat: toFils("1.50"), vatPercent: "5", discounted: () => true });
    assert.deepEqual([r.quantity, r.uom, r.unitPrice, r.gross], [3, "Unit", "10.00", "30.00"]);
  });
});
