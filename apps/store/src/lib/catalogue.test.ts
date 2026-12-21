import { describe, expect, it } from "vitest";
import type { Catalogue, CatalogueFamily, CatalogueProduct } from "./billing-api";
import { annualToggleLabel, familyOf, findProduct, fromPrice, planIdFor, priceFor, productHasYearly, yearlyBadge } from "./catalogue";

const fam = (over: Partial<CatalogueFamily> = {}): CatalogueFamily => ({
  familyCode: "kyb_core", name: "Core", description: null, sortOrder: 1, features: {}, maxUsers: null, trialDays: null,
  monthly: { planId: "m1", price: "42.00" }, yearly: { planId: "y1", price: "420.00" }, yearlySaving: "84.00", yearlyMonthsFree: 2, extras: [], ...over,
});
const product = (plans: CatalogueFamily[], over: Partial<CatalogueProduct> = {}): CatalogueProduct => ({ code: "kyb", name: "KYB", onSale: plans.length > 0, plans, oneTimeFees: [], ...over });

describe("catalogue helpers", () => {
  it("picks the plan id for the billing period, or null when there is no such price", () => {
    expect(planIdFor(fam(), "month")).toBe("m1");
    expect(planIdFor(fam(), "year")).toBe("y1");
    expect(planIdFor(fam({ yearly: null }), "year")).toBeNull();
    expect(priceFor(fam({ yearly: null }), "year")).toBeNull();
  });
  it("hides the Annually option when no plan has a yearly price", () => {
    expect(productHasYearly(product([fam({ yearly: null })]))).toBe(false);
    expect(productHasYearly(product([fam({ yearly: null }), fam({ familyCode: "b" })]))).toBe(true);
  });
  it("labels come from Core's derived saving, not a hardcoded rule", () => {
    expect(yearlyBadge(fam())).toEqual({ saving: "Save AED 84", monthsFree: "2 months free" });
    // yearly 450: saving 54, not a whole number of months -> no "N months free"
    expect(yearlyBadge(fam({ yearlySaving: "54.00", yearlyMonthsFree: null }))).toEqual({ saving: "Save AED 54", monthsFree: null });
    expect(yearlyBadge(fam({ yearlySaving: null, yearlyMonthsFree: null }))).toEqual({ saving: null, monthsFree: null });
    expect(yearlyBadge(fam({ yearlyMonthsFree: 1 })).monthsFree).toBe("1 month free");
  });
  it("only claims 'N months free' on the toggle when every yearly plan agrees", () => {
    expect(annualToggleLabel(product([fam()]))).toBe("Annually, 2 months free");
    expect(annualToggleLabel(product([fam(), fam({ familyCode: "b", yearlyMonthsFree: 1 })]))).toBe("Annually");
    expect(annualToggleLabel(product([fam({ yearlyMonthsFree: null })]))).toBe("Annually");
  });
  it("derives the 'From' price from the cheapest published plan, and never invents one", () => {
    expect(fromPrice(product([fam(), fam({ familyCode: "b", monthly: { planId: "m2", price: "30.00" } })]))).toBe("From AED 30 / month");
    expect(fromPrice(product([fam({ monthly: null })]))).toBe("From AED 420 / year");
    expect(fromPrice(product([]))).toBeNull();
    expect(fromPrice(null)).toBeNull();
  });
  it("finds a product by its exact Core code (no aliases)", () => {
    const cat: Catalogue = { currency: "AED", vatRate: "0.05", products: [product([fam()], { code: "suite", name: "Suite" })] };
    expect(findProduct(cat, "suite")?.name).toBe("Suite");
    expect(findProduct({ ...cat, products: [product([fam()], { code: "erp", name: "Other" })] }, "suite")).toBeNull();
    expect(findProduct(cat, "kyb")).toBeNull();
    expect(familyOf(cat.products[0], "kyb_core")?.name).toBe("Core");
  });
});
