import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fromFils, mulDiv, rateToBp, toFils } from "./money";
import { priceCart, renewalAmounts, type CartItem, type DiscountRule } from "./pricing";

const L = (type: any, name: string, amount: string, q = 1) => ({ type, refId: name, name, quantity: q, unit: toFils(amount) / q, amount: toFils(amount) });
// Worked example (brief section 4): test fixtures, not the price list.
const CART: CartItem[] = [
  { productCode: "suite", planId: "p-suite", interval: "month", lines: [L("plan", "Advanced", "129.00"), L("module", "HR", "30.00")] },
  { productCode: "kyb", planId: "p-kyb", interval: "month", lines: [L("plan", "KYB Core", "42.00"), L("addon", "Extra", "20.00", 2)] },
  { productCode: "workspace", planId: "p-ws", interval: "year", lines: [L("plan", "Business", "1500.00")] },
];
const VAT = rateToBp("0.05");
const WALLET = toFils("200.00");
const pct = (p: number, extra: Partial<DiscountRule> = {}): DiscountRule => ({ type: "percent", percentHundredths: p * 100, amountOff: 0, productCodes: [], planIds: [], interval: null, appliesTo: "order", ...extra });
const fixed = (a: string, extra: Partial<DiscountRule> = {}): DiscountRule => ({ type: "fixed", percentHundredths: 0, amountOff: toFils(a), productCodes: [], planIds: [], interval: null, appliesTo: "order", ...extra });
const run = (rule: DiscountRule | null) => priceCart({ items: CART, rule, vatBp: VAT, walletFils: WALLET });
const s = (c: ReturnType<typeof run>) => [c.discount, c.subtotal - c.discount, c.vat, c.total, c.due].map(fromFils);

describe("money", () => {
  it("parses and formats without floats", () => {
    assert.equal(toFils("159.00"), 15900); assert.equal(toFils("0.1"), 10); assert.equal(fromFils(5), "0.05"); assert.equal(fromFils(-250), "-2.50");
    assert.equal(toFils("0.07") + toFils("0.01"), 8);
  });
  it("rejects junk", () => { for (const bad of ["1.234", "abc", "", "1e3", "--1"]) assert.throws(() => toFils(bad)); });
  it("rounds half up with integers", () => { assert.equal(mulDiv(1, 1, 2), 1); assert.equal(mulDiv(10, 1, 3), 3); assert.equal(rateToBp("0.0500"), 500); });
});

describe("worked example (brief section 4)", () => {
  it("subtotal is 1,721.00 and no code gives 1,807.05 / due 1,607.05", () => {
    const c = run(null);
    assert.equal(fromFils(c.subtotal), "1721.00");
    assert.deepEqual(s(c), ["0.00", "1721.00", "86.05", "1807.05", "1607.05"]);
  });
  it("ALL20", () => assert.deepEqual(s(run(pct(20))), ["344.20", "1376.80", "68.84", "1445.64", "1245.64"]));
  it("WORK30 (Workspace only)", () => assert.deepEqual(s(run(pct(30, { productCodes: ["workspace"] }))), ["450.00", "1271.00", "63.55", "1334.55", "1134.55"]));
  it("KYB10 (KYB only)", () => assert.deepEqual(s(run(pct(10, { productCodes: ["kyb"] }))), ["6.20", "1714.80", "85.74", "1800.54", "1600.54"]));
  it("SAVE100 whole order", () => assert.deepEqual(s(run(fixed("100.00"))), ["100.00", "1621.00", "81.05", "1702.05", "1502.05"]));
  it("SAVE100 split 9.24 / 3.60 / 87.16", () => {
    const c = run(fixed("100.00"));
    assert.deepEqual(c.items.map((i) => fromFils(i.discount)), ["9.24", "3.60", "87.16"]);
    assert.equal(c.discount, 10000);
  });
  it("KYB10 wallet allocation: Suite 166.95 from wallet, KYB 33.05 / 25.54 charged, Workspace 1,575.00 charged", () => {
    const c = run(pct(10, { productCodes: ["kyb"] }));
    assert.deepEqual(c.items.map((i) => fromFils(i.total)), ["166.95", "58.59", "1575.00"]);
    assert.deepEqual(c.items.map((i) => fromFils(i.walletApplied)), ["166.95", "33.05", "0.00"]);
    assert.deepEqual(c.items.map((i) => fromFils(i.charge)), ["0.00", "25.54", "1575.00"]);
  });
  it("renewal: first-invoice KYB discount gone -> Suite 166.95 + KYB 65.10 = 232.05", () => {
    const suite = renewalAmounts({ recurring: CART[0].lines, vatBp: VAT, discountLeft: 0 });
    const kyb = renewalAmounts({ recurring: CART[1].lines, vatBp: VAT, discountLeft: 0, discount: { type: "percent", percentHundredths: 1000, amountOff: 0, appliesTo: "order" } });
    assert.deepEqual([fromFils(suite.total), fromFils(kyb.total), fromFils(suite.total + kyb.total)], ["166.95", "65.10", "232.05"]);
  });
});

describe("coupon scope and edge cases", () => {
  it("a coupon for a product not in the cart discounts nothing", () => assert.equal(run(pct(50, { productCodes: ["forms"] })).discount, 0));
  it("plan-specific and interval-specific", () => {
    assert.equal(run(pct(15, { planIds: ["p-suite"] })).discount, mulDiv(15900, 1500, 10000));
    assert.equal(run(pct(10, { interval: "year" })).discount, 15000);
    assert.equal(run(pct(10, { interval: "month" })).discount, 1590 + 620);
  });
  it("applies_to addons / plan / fees", () => {
    assert.equal(run(pct(50, { appliesTo: "addons" })).discount, 1000);
    assert.equal(run(pct(10, { appliesTo: "plan", productCodes: ["suite"] })).discount, 1590);
    assert.equal(run(pct(50, { appliesTo: "one_time_fees" })).discount, 0);
  });
  it("100% coupon: total 0, VAT 0", () => {
    const c = run(pct(100));
    assert.equal(c.total, 0); assert.equal(c.vat, 0); assert.equal(c.due, 0);
  });
  it("fixed coupon larger than the order never goes negative", () => {
    const c = run(fixed("99999.00"));
    assert.equal(c.discount, c.subtotal); assert.equal(c.total, 0);
    assert.ok(c.items.every((i) => i.net >= 0));
  });
  it("fixed coupon only splits across eligible products", () => {
    const c = run(fixed("50.00", { productCodes: ["suite", "kyb"] }));
    assert.equal(c.discount, 5000); assert.equal(c.items[2].discount, 0);
  });
  it("wallet bigger than the order is capped at the total; wallet never goes before VAT", () => {
    const c = priceCart({ items: CART, vatBp: VAT, walletFils: toFils("99999") });
    assert.equal(c.due, 0); assert.equal(c.walletApplied, c.total);
    assert.equal(c.vat, 8605); // VAT unchanged by wallet
  });
  it("VAT rate is configuration: 0% and 15% need no code change", () => {
    assert.equal(priceCart({ items: CART, vatBp: 0 }).vat, 0);
    assert.equal(priceCart({ items: CART, vatBp: rateToBp("0.15") }).vat, 7 * 0 + mulDiv(15900, 1500, 10000) + mulDiv(6200, 1500, 10000) + mulDiv(150000, 1500, 10000));
  });
  it("renewal discount: months run out, forever stays", () => {
    const d = { type: "percent" as const, percentHundredths: 2000, amountOff: 0, appliesTo: "order" as const };
    const r = (left: number | null) => renewalAmounts({ recurring: CART[1].lines, vatBp: VAT, discount: d, discountLeft: left }).discount;
    assert.equal(r(2), 1240); assert.equal(r(null), 1240); assert.equal(r(0), 0);
  });
  it("a repeating discount (recurringOnly) never touches a one-time fee", () => {
    const withFee: CartItem[] = [{ productCode: "kyb", planId: "p", interval: "month", lines: [L("plan", "Core", "100.00"), L("fee", "Setup", "50.00")] }];
    const once = priceCart({ items: withFee, rule: pct(10), vatBp: VAT });
    const repeating = priceCart({ items: withFee, rule: pct(10, { recurringOnly: true }), vatBp: VAT });
    assert.equal(once.discount, 1500); assert.equal(repeating.discount, 1000);
  });
  it("sums always add up (no lost fils) over many fixed amounts", () => {
    for (let a = 1; a <= 5000; a += 37) {
      const c = run(fixed((a / 100).toFixed(2)));
      assert.equal(c.discount, Math.min(a, c.subtotal)); assert.equal(c.items.reduce((x, i) => x + i.total, 0), c.total);
    }
  });
});
