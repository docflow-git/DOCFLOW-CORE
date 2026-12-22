"use client";

import { useSyncExternalStore } from "react";
import type { CartItem, CatalogueProduct, Catalogue } from "./billing-api";
import { findProduct, familyOf, planIdFor, type Interval } from "./catalogue";

/*
 * The cart is IDENTIFIERS ONLY: which product, plan family, billing period, modules, add-on quantities and fees. It is kept in
 * localStorage so it survives a refresh, but it holds no price, no discount, no VAT and no payment data. Core prices every
 * cart (POST /v1/billing/quotes) and the Store shows what Core returns.
 */

export interface CartEntry {
  productCode: string;
  familyCode: string;
  interval: Interval;
  modules: string[];
  addons: { extraId: string; quantity: number }[];
  fees: string[];
}

export interface Cart {
  /** The organisation selected in the header: the cart, billing and invoices follow it. Its name, for display. */
  org: string;
  /** Its id (the switcher selects by id). */
  orgId?: string;
  entries: CartEntry[];
}

const CART_KEY = "df-store-cart-v4";
/** Carts and orders written by the old UI-only flow (they held prices): removed on first read. */
const LEGACY_KEYS = ["df-store-cart-v3", "df-store-order-v3"];
const EMPTY: Cart = { org: "", entries: [] };

/* ---------- Pure helpers (tested) ---------- */

export const sameEntryProduct = (a: CartEntry, b: CartEntry) => a.productCode === b.productCode;

/** One plan per product: adding an entry for a product replaces the earlier one. */
export function upsertEntry(entries: CartEntry[], entry: CartEntry): CartEntry[] {
  const i = entries.findIndex((e) => sameEntryProduct(e, entry));
  return i < 0 ? [...entries, entry] : entries.map((e, j) => (j === i ? entry : e));
}
export const removeEntry = (entries: CartEntry[], productCode: string) => entries.filter((e) => e.productCode !== productCode);
export const cartEntryFor = (cart: Cart, productCode: string) => cart.entries.find((e) => e.productCode === productCode);
export const cartCount = (cart: Cart) => cart.entries.length;
export const productInCart = (cart: Cart, productCode: string) => cart.entries.some((e) => e.productCode === productCode);

/**
 * Turn the saved cart into the identifiers the quote API takes, using the live catalogue. An entry whose plan, billing period,
 * module or fee is no longer published is dropped and reported, so the customer is told instead of paying for something else.
 */
export function toQuoteRequest(entries: CartEntry[], catalogue: Catalogue): { items: CartItem[]; dropped: { entry: CartEntry; reason: string }[] } {
  const items: CartItem[] = [];
  const dropped: { entry: CartEntry; reason: string }[] = [];
  for (const entry of entries) {
    const product: CatalogueProduct | null = findProduct(catalogue, entry.productCode);
    const family = familyOf(product, entry.familyCode);
    if (!product || !product.onSale || !family) { dropped.push({ entry, reason: "This product or plan is no longer on sale." }); continue; }
    const planId = planIdFor(family, entry.interval);
    if (!planId) { dropped.push({ entry, reason: `${family.name} is not sold ${entry.interval === "year" ? "annually" : "monthly"} any more.` }); continue; }
    const modules = entry.modules.filter((id) => family.extras.some((x) => x.extraId === id && x.kind === "module" && x.availability === "paid"));
    const addons = entry.addons.filter((a) => a.quantity > 0 && family.extras.some((x) => x.extraId === a.extraId && x.kind === "addon" && x.availability === "paid"));
    const fees = entry.fees.filter((id) => product.oneTimeFees.some((f) => f.extraId === id));
    items.push({ productCode: product.code, planId, modules, addons, fees });
  }
  return { items, dropped };
}

/* ---------- Store (localStorage + useSyncExternalStore) ---------- */

let cache: Cart | null = null;
const listeners = new Set<() => void>();

function sanitise(raw: unknown): Cart {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Cart>;
  const entries = Array.isArray(r.entries) ? r.entries.filter((e): e is CartEntry => !!e && typeof e.productCode === "string" && typeof e.familyCode === "string" && (e.interval === "month" || e.interval === "year")) : [];
  return {
    org: typeof r.org === "string" ? r.org : "",
    orgId: typeof r.orgId === "string" ? r.orgId : undefined,
    entries: entries.map((e) => ({
      productCode: e.productCode, familyCode: e.familyCode, interval: e.interval,
      modules: Array.isArray(e.modules) ? e.modules.filter((x) => typeof x === "string") : [],
      addons: Array.isArray(e.addons) ? e.addons.filter((a) => a && typeof a.extraId === "string" && Number.isInteger(a.quantity) && a.quantity > 0) : [],
      fees: Array.isArray(e.fees) ? e.fees.filter((x) => typeof x === "string") : [],
    })),
  };
}

function read(): Cart {
  if (cache) return cache;
  try {
    for (const k of LEGACY_KEYS) localStorage.removeItem(k);
    cache = sanitise(JSON.parse(localStorage.getItem(CART_KEY) ?? "null"));
  } catch {
    cache = EMPTY;
  }
  return cache!;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== CART_KEY) return;
    cache = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useCart(): Cart {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function updateCart(change: (cart: Cart) => Cart) {
  cache = change(read());
  try { localStorage.setItem(CART_KEY, JSON.stringify(cache)); } catch { /* storage full or blocked: the cart still works for this page */ }
  listeners.forEach((l) => l());
}

export const addToCart = (entry: CartEntry) => updateCart((c) => ({ ...c, entries: upsertEntry(c.entries, entry) }));
export const removeFromCart = (productCode: string) => updateCart((c) => ({ ...c, entries: removeEntry(c.entries, productCode) }));
export const clearCart = () => updateCart((c) => ({ ...c, entries: [] }));

/** Test helper. */
export function resetCartCache() { cache = null; }
