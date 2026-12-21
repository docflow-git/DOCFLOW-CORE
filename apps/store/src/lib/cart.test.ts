import { beforeEach, describe, expect, it } from "vitest";
import type { Catalogue, CatalogueExtra, CatalogueFamily } from "./billing-api";
import { addToCart, cartCount, cartEntryFor, removeEntry, resetCartCache, toQuoteRequest, upsertEntry, updateCart, type CartEntry } from "./cart";

const extra = (over: Partial<CatalogueExtra>): CatalogueExtra => ({ extraId: "x", code: "x", name: "X", kind: "module", description: null, unlocks: null, unit: null, maxQuantity: null, availability: "paid", priceMonthly: "10.00", priceYearly: null, ...over });
const family = (over: Partial<CatalogueFamily> = {}): CatalogueFamily => ({
  familyCode: "adv", name: "Advanced", description: null, sortOrder: 1, features: {}, maxUsers: 3, trialDays: null,
  monthly: { planId: "pm", price: "129.00" }, yearly: { planId: "py", price: "1290.00" }, yearlySaving: "258.00", yearlyMonthsFree: 2,
  extras: [extra({ extraId: "hr", kind: "module" }), extra({ extraId: "inv", kind: "module", availability: "included" }), extra({ extraId: "seat", kind: "addon" })], ...over,
});
const catalogue = (fams: CatalogueFamily[], onSale = true): Catalogue => ({ currency: "AED", vatRate: "0.05", products: [{ code: "suite", name: "Suite", onSale, plans: fams, oneTimeFees: [{ extraId: "fee1", code: "f", name: "Fee", price: "500.00" }] }] });
const entry = (over: Partial<CartEntry> = {}): CartEntry => ({ productCode: "suite", familyCode: "adv", interval: "month", modules: [], addons: [], fees: [], ...over });

describe("cart entries", () => {
  it("keeps one entry per product", () => {
    const a = entry();
    const b = entry({ familyCode: "core" });
    expect(upsertEntry([a], b)).toEqual([b]);
    expect(upsertEntry([a], entry({ productCode: "kyb" }))).toHaveLength(2);
    expect(removeEntry([a], "suite")).toEqual([]);
  });
});

describe("toQuoteRequest: identifiers only, rechecked against the live catalogue", () => {
  it("sends plan ids, never an amount", () => {
    const { items, dropped } = toQuoteRequest([entry({ interval: "year", modules: ["hr"], addons: [{ extraId: "seat", quantity: 2 }], fees: ["fee1"] })], catalogue([family()]));
    expect(dropped).toEqual([]);
    expect(items).toEqual([{ productCode: "suite", planId: "py", modules: ["hr"], addons: [{ extraId: "seat", quantity: 2 }], fees: ["fee1"] }]);
    expect(JSON.stringify(items)).not.toMatch(/price|amount|vat|discount|total/i);
  });
  it("drops an entry whose plan was unpublished, with a reason", () => {
    const r = toQuoteRequest([entry()], catalogue([]));
    expect(r.items).toEqual([]);
    expect(r.dropped[0]?.reason).toMatch(/no longer on sale/);
  });
  it("drops an entry for a product that is not on sale", () => {
    expect(toQuoteRequest([entry()], catalogue([family()], false)).items).toEqual([]);
  });
  it("drops a yearly entry when the yearly price was removed", () => {
    const r = toQuoteRequest([entry({ interval: "year" })], catalogue([family({ yearly: null })]));
    expect(r.items).toEqual([]);
    expect(r.dropped[0]?.reason).toMatch(/annually/);
  });
  it("removes modules that became included or unavailable, and unknown fees", () => {
    const { items } = toQuoteRequest([entry({ modules: ["hr", "inv", "gone"], fees: ["fee1", "nope"], addons: [{ extraId: "seat", quantity: 0 }] })], catalogue([family()]));
    expect(items[0]).toMatchObject({ modules: ["hr"], fees: ["fee1"], addons: [] });
  });
});

describe("cart storage", () => {
  beforeEach(() => { localStorage.clear(); resetCartCache(); });
  it("persists identifiers only and drops the old price-bearing cart", () => {
    localStorage.setItem("df-store-cart-v3", JSON.stringify({ kyb: { billing: "monthly", addons: 1 } }));
    localStorage.setItem("df-store-order-v3", "{}");
    addToCart(entry({ modules: ["hr"] }));
    expect(localStorage.getItem("df-store-cart-v3")).toBeNull();
    expect(localStorage.getItem("df-store-order-v3")).toBeNull();
    const saved = JSON.parse(localStorage.getItem("df-store-cart-v4")!);
    expect(saved.entries).toHaveLength(1);
    expect(JSON.stringify(saved)).not.toMatch(/secret|price|amount|card/i);
  });
  it("ignores a corrupt saved cart", () => {
    localStorage.setItem("df-store-cart-v4", "{not json");
    let count = -1;
    updateCart((c) => { count = cartCount(c); return c; });
    expect(count).toBe(0);
    expect(cartEntryFor({ org: "", entries: [] }, "suite")).toBeUndefined();
  });
});
