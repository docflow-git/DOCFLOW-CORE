"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { aed, formatDecimal } from "./format";
import { fetchCatalogue, type Catalogue, type CatalogueFamily, type CatalogueProduct } from "./billing-api";

/*
 * The live catalogue from Core (GET /v1/catalogue). There is no price, plan or "months free" rule anywhere in the Store:
 * what is shown here is what Core publishes, and a product without a public plan is shown as not on sale.
 */

export type Interval = "month" | "year";

type State = { status: "loading" | "ready" | "error"; catalogue: Catalogue | null; error?: string };
let state: State = { status: "loading", catalogue: null };
let pending: Promise<void> | undefined;
const listeners = new Set<() => void>();
const set = (next: State) => {
  state = next;
  listeners.forEach((l) => l());
};

export function loadCatalogue(refresh = false): Promise<void> {
  if (refresh || !pending) {
    if (refresh || state.status === "error") set({ status: "loading", catalogue: state.catalogue });
    pending = fetchCatalogue()
      .then((catalogue) => set({ status: "ready", catalogue }))
      .catch((e) => {
        pending = undefined;
        set({ status: "error", catalogue: state.catalogue, error: e instanceof Error ? e.message : "The catalogue could not be loaded" });
      });
  }
  return pending;
}

/** { status, catalogue, error, reload }. Starts loading on first use. */
export function useCatalogue() {
  const s = useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => state, () => state);
  useEffect(() => {
    void loadCatalogue();
  }, []);
  const reload = useCallback(() => void loadCatalogue(true), []);
  return { ...s, reload };
}

/** Test helper: forget the cached catalogue. */
export function resetCatalogueCache() {
  state = { status: "loading", catalogue: null };
  pending = undefined;
}

/** Core's product codes are used exactly as published (suite, kyb, einvoice, workspace); there are no aliases. */
const ALIASES: Record<string, string[]> = {};

export function findProduct(catalogue: Catalogue | null | undefined, code: string): CatalogueProduct | null {
  if (!catalogue) return null;
  const wanted = ALIASES[code] ?? [code];
  for (const c of wanted) {
    const p = catalogue.products.find((x) => x.code === c);
    if (p) return p;
  }
  return null;
}

export const familyOf = (product: CatalogueProduct | null | undefined, familyCode: string) => product?.plans.find((f) => f.familyCode === familyCode) ?? null;

/** The plan row id for a family at one billing period, or null when the family has no such price (hide that option). */
export const planIdFor = (family: CatalogueFamily, interval: Interval): string | null => (interval === "year" ? family.yearly?.planId : family.monthly?.planId) ?? null;
export const priceFor = (family: CatalogueFamily, interval: Interval): string | null => (interval === "year" ? family.yearly?.price : family.monthly?.price) ?? null;
export const hasYearly = (family: CatalogueFamily) => !!family.yearly;
export const productHasYearly = (product: CatalogueProduct) => product.plans.some(hasYearly);
export const perLabel = (interval: Interval) => (interval === "year" ? "year" : "month");

/** "Save AED 84" / "2 months free" for a family's yearly price, straight from Core's derived fields. Null when there is no saving. */
export function yearlyBadge(family: CatalogueFamily): { saving: string | null; monthsFree: string | null } {
  return {
    saving: family.yearlySaving ? `Save ${aed(family.yearlySaving)}` : null,
    monthsFree: family.yearlyMonthsFree ? `${family.yearlyMonthsFree} month${family.yearlyMonthsFree === 1 ? "" : "s"} free` : null,
  };
}

/** The label for the Annually toggle: only claims "N months free" when every yearly plan has the same whole-number result. */
export function annualToggleLabel(product: CatalogueProduct): string {
  const yearly = product.plans.filter(hasYearly);
  const months = new Set(yearly.map((f) => f.yearlyMonthsFree));
  const [only] = [...months];
  return months.size === 1 && only ? `Annually, ${only} month${only === 1 ? "" : "s"} free` : "Annually";
}

/** "From AED 42 / month" from the cheapest published plan, or null when nothing is on sale. */
export function fromPrice(product: CatalogueProduct | null | undefined): string | null {
  if (!product?.onSale) return null;
  let best: { amount: string; interval: Interval } | null = null;
  const cmp = (a: string, b: string) => Number(a) - Number(b); // display ordering only
  for (const f of product.plans) {
    for (const interval of ["month", "year"] as const) {
      const p = priceFor(f, interval);
      if (p && (!best || (interval === best.interval ? cmp(p, best.amount) < 0 : interval === "month"))) best = { amount: p, interval };
    }
  }
  return best ? `From ${aed(best.amount)} / ${perLabel(best.interval)}` : null;
}

export { formatDecimal };
