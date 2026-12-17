"use client";

import { useSyncExternalStore } from "react";

/*
 * My DocFlow purchase flow (design v3): catalogue, cart and the last order. UI only for now: everything lives in
 * localStorage and the prices are the design's (AED, excluding VAT). Swap for the API when checkout is wired up.
 */

export type Billing = "monthly" | "annually";
export type ProductId = "suite" | "einvoicing" | "kyb" | "workspace";
export type Period = "month" | "year" | "one-time" | "activation";

export interface Product {
  id: ProductId;
  name: string;
  letter: string;
  from: string;
  description: string;
  features: string[];
  /** Status shown on My Products when the organization has no subscription. */
  idleStatus: "Not subscribed" | "Pre-order available";
  /** Where Open product goes, and the hint under the button. */
  href: string;
  hint: string;
}

export const PRODUCTS: Product[] = [
  {
    id: "suite",
    name: "DocFlow Suite",
    letter: "S",
    from: "From AED 79 / month · prices exclude VAT",
    description: "ERP, accounting, HR and inventory in one platform.",
    features: ["Invoicing, banking, financial reports and UAE VAT", "HR and Inventory modules", "100 e-invoicing credits included"],
    idleStatus: "Not subscribed",
    href: "/products/suite",
    hint: "Opens the product overview",
  },
  {
    id: "einvoicing",
    name: "DocFlow E-invoicing",
    letter: "E",
    from: "From AED 1,470 / year · prices exclude VAT",
    description: "Send and receive e-invoices in the UAE PINT AE format.",
    features: ["Through DocFlow’s Peppol Access Point", "Accredited by the UAE Ministry of Finance", "Plans by the number of e-invoices a year"],
    idleStatus: "Not subscribed",
    href: "/products/e-invoicing",
    hint: "Opens plans and prices",
  },
  {
    id: "kyb",
    name: "DocFlow KYB",
    letter: "K",
    from: "From AED 42 / month · prices exclude VAT",
    description: "KYC and KYS in one subscription.",
    features: ["Know your customers and suppliers", "Add capacity for records, storage and users", "AML screening credits coming soon"],
    idleStatus: "Not subscribed",
    href: "/products/kyb",
    hint: "Opens plans and prices",
  },
  {
    id: "workspace",
    name: "DocFlow Workspace",
    letter: "W",
    from: "AED 600 / month · prices exclude VAT",
    description: "CRM and sales software for UAE businesses.",
    features: ["Leads, opportunities and campaigns", "Estimates and online payments", "Contact center, rules and triggers"],
    idleStatus: "Pre-order available",
    href: "/products/workspace",
    hint: "Opens the pre-order. Expected January 2027",
  },
];

export const productById = (id: ProductId) => PRODUCTS.find((p) => p.id === id)!;

/** Annual billing: pay for 10 months, get 12. */
export const ANNUAL_MONTHS = 10;
export const priceFor = (monthly: number, billing: Billing) => (billing === "annually" ? monthly * ANNUAL_MONTHS : monthly);
export const perLabel = (billing: Billing) => (billing === "annually" ? "year" : "month");
export const billingWord = (b: Billing) => (b === "annually" ? "Annual" : "Monthly");

/* ---------- DocFlow Suite ---------- */

export type SuitePlanId = "core" | "advanced" | "prime" | "apex";
export interface SuitePlan {
  id: SuitePlanId;
  name: string;
  monthly: number;
  users: number;
  storage: string;
  available: boolean;
  kybCore: boolean;
}
export const SUITE_PLANS: SuitePlan[] = [
  { id: "core", name: "Core", monthly: 79, users: 2, storage: "15 GB", available: true, kybCore: false },
  { id: "advanced", name: "Advanced", monthly: 129, users: 3, storage: "20 GB", available: true, kybCore: false },
  { id: "prime", name: "Prime", monthly: 179, users: 5, storage: "30 GB", available: false, kybCore: false },
  { id: "apex", name: "Apex", monthly: 249, users: 8, storage: "50 GB", available: false, kybCore: true },
];
export const suitePlan = (id: SuitePlanId) => SUITE_PLANS.find((p) => p.id === id)!;

/** HR and Inventory are billed monthly with the Suite (annual module prices are not approved yet). */
export type ModulePlanId = "core" | "advanced" | "prime";
export const HR_PLANS: { id: ModulePlanId; name: string; monthly: number; employees: string; storage: string; available: boolean }[] = [
  { id: "core", name: "Core", monthly: 55, employees: "Up to 50", storage: "5 GB", available: true },
  { id: "advanced", name: "Advanced", monthly: 110, employees: "Up to 100", storage: "10 GB", available: true },
  { id: "prime", name: "Prime", monthly: 210, employees: "Up to 300", storage: "25 GB", available: true },
];
export const INVENTORY_PLANS: { id: ModulePlanId; name: string; monthly: number; available: boolean }[] = [
  { id: "core", name: "Core", monthly: 60, available: true },
  { id: "advanced", name: "Advanced", monthly: 120, available: false },
  { id: "prime", name: "Prime", monthly: 165, available: false },
];
export const hrPlan = (id: ModulePlanId) => HR_PLANS.find((p) => p.id === id)!;
export const inventoryPlan = (id: ModulePlanId) => INVENTORY_PLANS.find((p) => p.id === id)!;

/* ---------- DocFlow KYB ---------- */

export const KYB_CORE = { monthly: 42, records: 1000, storageGb: 5, users: 3 };
/** Add-ons are monthly (annual add-on billing is not approved yet). */
export const KYB_ADDON = { monthly: 10, records: 1500, storageGb: 5, users: 2 };
export const AML_TEXT = "Name screening credits: Core 100 credits AED 750, Advanced 250 credits AED 1,350, Prime 500 credits AED 2,250.";

/* ---------- DocFlow Workspace ---------- */

export const WORKSPACE = { name: "CRM workspace", monthly: 600, activation: "January 2027" };

/* ---------- DocFlow E-invoicing (yearly) ---------- */

export interface EinvoicingPlan {
  id: string;
  name: string;
  yearly: number;
  credits: number;
}
export const EINVOICING_ONBOARDING_FEE = 500;
export const EINVOICING_PLANS: EinvoicingPlan[] = [
  { id: "free", name: "Free", yearly: 0, credits: 100 },
  { id: "startup", name: "Startup", yearly: 1470, credits: 500 },
  { id: "essential", name: "Essential", yearly: 2205, credits: 1200 },
  { id: "business", name: "Business", yearly: 4410, credits: 3000 },
  { id: "business-pro", name: "Business Pro", yearly: 11025, credits: 12000 },
  { id: "enterprise", name: "Enterprise", yearly: 17640, credits: 24000 },
  { id: "enterprise-pro", name: "Enterprise Pro", yearly: 26460, credits: 60000 },
  { id: "corporate", name: "Corporate", yearly: 39690, credits: 120000 },
];
export const einvoicingPlan = (id: string | undefined) => EINVOICING_PLANS.find((p) => p.id === id);
export const isPaidEinvoicing = (id: string | undefined) => (einvoicingPlan(id)?.yearly ?? 0) > 0;
export const EINVOICING_FEES = [
  { name: "Onboarding fee", price: "AED 500", tag: "Required", tone: "violet", note: "One-time, with every paid plan" },
  { name: "Integration fee", price: "AED 1,000", tag: "Optional, paid", tone: "info", note: "One-time, API connection to your ERP" },
  { name: "Additional web portal user", price: "AED 50", tag: "Optional, paid", tone: "info", note: "For each extra portal user" },
  { name: "Top-ups", price: "AED 100 to 1,000", tag: "After you subscribe", tone: "muted", note: "Top Up 100, 500 or 1000" },
] as const;

/* ---------- DocFlow bank details (proforma, bank transfer) ---------- */

export const DOCFLOW_COMPANY = {
  name: "Cloud Consulting L.L.C-FZ",
  address: "Meydan Grandstand 6th Floor, Meydan Road, Nad Al Sheba, Dubai, UAE",
  trn: "104637950700003",
  bank: "WIO Bank PJSC",
  iban: "AE830860000009596510246",
  swift: "WIOBAEADXXX",
};

/* ---------- Cart ---------- */

export interface SuiteCart {
  billing: Billing;
  plan?: SuitePlanId;
  hr?: ModulePlanId;
  inventory?: ModulePlanId;
  /** False while the customer is still configuring; Add to cart sets it. */
  inCart: boolean;
}
export interface KybCart {
  billing: Billing;
  addons: number;
  inCart: boolean;
}

export interface Cart {
  /** The organization selected in the header: the cart, billing and invoices follow it. Its name, for display. */
  org: string;
  /** Its id (the switcher selects by id). */
  orgId?: string;
  suite?: SuiteCart;
  kyb?: KybCart;
  einvoicing?: { plan: string };
  workspace?: { preordered: boolean };
}

export interface CartLine {
  key: string;
  product: ProductId;
  name: string;
  detail: string;
  billing: string;
  amount: number;
  period: Period;
  /** Required lines (included modules, onboarding fee) come with another line and cannot be removed on their own. */
  removable: boolean;
  /** KYB Core line that also carries this many add-ons (listed separately on the proforma invoice). */
  addons?: number;
}

/** The cart as order lines, in the order the design lists them. */
export function cartLines(cart: Cart): CartLine[] {
  const lines: CartLine[] = [];
  const { suite, kyb, einvoicing, workspace } = cart;

  if (suite?.inCart && suite.plan) {
    const p = suitePlan(suite.plan);
    lines.push({ key: "suite.plan", product: "suite", name: `ERP ${p.name}`, detail: `${p.users} users, ${p.storage}`, billing: billingWord(suite.billing), amount: priceFor(p.monthly, suite.billing), period: perLabel(suite.billing), removable: true });
    lines.push({ key: "suite.included", product: "suite", name: "Included in your plan", detail: "E-invoicing 100 credits, delivery notes", billing: "With ERP", amount: 0, period: perLabel(suite.billing), removable: false });
    if (suite.hr) {
      const h = hrPlan(suite.hr);
      lines.push({ key: "suite.hr", product: "suite", name: `HR ${h.name}`, detail: `${h.employees} employees`, billing: "Monthly", amount: h.monthly, period: "month", removable: true });
    }
    if (suite.inventory) {
      const i = inventoryPlan(suite.inventory);
      lines.push({ key: "suite.inventory", product: "suite", name: `Inventory ${i.name}`, detail: "Optional module", billing: "Monthly", amount: i.monthly, period: "month", removable: true });
    }
  }

  if (kyb?.inCart) {
    const capacity = kybCapacity(kyb.addons);
    const capText = `${capacity.records.toLocaleString("en-US")} records, ${capacity.storageGb} GB, ${capacity.users} users`;
    if (kyb.billing === "monthly") {
      const name = kyb.addons > 0 ? `KYB Core + ${kyb.addons} add-on${kyb.addons > 1 ? "s" : ""}` : "KYB Core (KYC + KYS)";
      lines.push({ key: "kyb.core", product: "kyb", name, detail: capText, billing: "Monthly", amount: KYB_CORE.monthly + KYB_ADDON.monthly * kyb.addons, period: "month", removable: true, addons: kyb.addons });
    } else {
      lines.push({ key: "kyb.core", product: "kyb", name: "KYB Core (KYC + KYS)", detail: capText, billing: "Annual", amount: priceFor(KYB_CORE.monthly, "annually"), period: "year", removable: true });
      if (kyb.addons > 0) lines.push({ key: "kyb.addons", product: "kyb", name: `KYB Core add-on × ${kyb.addons}`, detail: `AED ${KYB_ADDON.monthly} each, monthly`, billing: "Monthly", amount: KYB_ADDON.monthly * kyb.addons, period: "month", removable: true });
    }
  }

  const ep = einvoicingPlan(einvoicing?.plan);
  if (ep) {
    lines.push({ key: "einvoicing.plan", product: "einvoicing", name: `${ep.name} plan`, detail: `${ep.credits.toLocaleString("en-US")} credits${ep.yearly > 0 ? " + 100 free" : ""}`, billing: "Annual", amount: ep.yearly, period: "year", removable: true });
    if (ep.yearly > 0) lines.push({ key: "einvoicing.fee", product: "einvoicing", name: "Onboarding fee", detail: "Required with paid plans", billing: "One-time", amount: EINVOICING_ONBOARDING_FEE, period: "one-time", removable: false });
  }

  if (workspace?.preordered) {
    lines.push({ key: "workspace.preorder", product: "workspace", name: "Pre-order", detail: `Expected ${WORKSPACE.activation}`, billing: "On activation", amount: WORKSPACE.monthly, period: "activation", removable: true });
  }

  return lines;
}

export const kybCapacity = (addons: number) => ({
  records: KYB_CORE.records + KYB_ADDON.records * addons,
  storageGb: KYB_CORE.storageGb + KYB_ADDON.storageGb * addons,
  users: KYB_CORE.users + KYB_ADDON.users * addons,
});

/** Cart badge: every line except the AED 0 "Included in your plan" row. */
export const cartCount = (cart: Cart) => cartLines(cart).filter((l) => l.key !== "suite.included").length;
export const productInCart = (cart: Cart, id: ProductId) => cartLines(cart).some((l) => l.product === id);

export interface CartTotals {
  monthly: number;
  annual: number;
  oneTime: number;
  preorder: number;
  subtotal: number;
  vat: number;
  dueToday: number;
}

export const VAT_RATE = 0.05;
const round2 = (n: number) => Math.round(n * 100) / 100;

export function cartTotals(lines: CartLine[]): CartTotals {
  const sum = (period: Period) => lines.filter((l) => l.period === period).reduce((s, l) => s + l.amount, 0);
  const monthly = sum("month");
  const annual = sum("year");
  const oneTime = sum("one-time");
  const subtotal = monthly + annual + oneTime;
  const vat = round2(subtotal * VAT_RATE);
  return { monthly, annual, oneTime, preorder: sum("activation"), subtotal, vat, dueToday: round2(subtotal + vat) };
}

/** "AED 1,290", or with fils: "AED 6,106.80". */
export const aed = (n: number, fils = false) =>
  `AED ${n.toLocaleString("en-US", fils ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 2 })}`;
export const num = (n: number, fils = false) => n.toLocaleString("en-US", fils ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 2 });

export const dateLabel = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
export const addMonths = (d: Date, n: number) => {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
};

/* ---------- Store (localStorage + useSyncExternalStore) ---------- */

const CART_KEY = "df-store-cart-v3";
const ORDER_KEY = "df-store-order-v3";
const EMPTY: Cart = { org: "" };

let cache: Cart | null = null;
const listeners = new Set<() => void>();

function read(): Cart {
  if (cache) return cache;
  try {
    cache = { ...EMPTY, ...(JSON.parse(localStorage.getItem(CART_KEY) ?? "null") ?? {}) };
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
  localStorage.setItem(CART_KEY, JSON.stringify(cache));
  listeners.forEach((l) => l());
}

export const updateSuite = (change: (s: SuiteCart) => SuiteCart) =>
  updateCart((c) => ({ ...c, suite: change(c.suite ?? { billing: "monthly", inCart: false }) }));
export const updateKyb = (change: (k: KybCart) => KybCart) =>
  updateCart((c) => ({ ...c, kyb: change(c.kyb ?? { billing: "monthly", addons: 0, inCart: false }) }));

export function removeLine(key: string) {
  updateCart((c) => {
    switch (key) {
      case "suite.plan":
        return { ...c, suite: undefined };
      case "suite.hr":
        return { ...c, suite: c.suite && { ...c.suite, hr: undefined } };
      case "suite.inventory":
        return { ...c, suite: c.suite && { ...c.suite, inventory: undefined } };
      case "kyb.core":
        return { ...c, kyb: undefined };
      case "kyb.addons":
        return { ...c, kyb: c.kyb && { ...c.kyb, addons: 0 } };
      case "einvoicing.plan":
        return { ...c, einvoicing: undefined };
      case "workspace.preorder":
        return { ...c, workspace: undefined };
      default:
        return c;
    }
  });
}

export const clearCart = () => updateCart((c) => ({ org: c.org }));

/* ---------- Placed order (payment status, proforma, confirmation) ---------- */

export interface BillTo {
  name: string;
  trn: string;
  email: string;
  phone: string;
  emirate: string;
  address: string;
}

export interface PlacedOrder {
  number: string;
  proforma: string;
  invoice: string;
  placedAt: string;
  method: "card" | "bank";
  org: string;
  billTo: BillTo;
  lines: CartLine[];
  totals: CartTotals;
}

export function saveOrder(order: PlacedOrder) {
  localStorage.setItem(ORDER_KEY, JSON.stringify(order));
}

export function readOrder(): PlacedOrder | null {
  try {
    return JSON.parse(localStorage.getItem(ORDER_KEY) ?? "null");
  } catch {
    return null;
  }
}

/** Products in an order, with a one-line summary each ("ERP Advanced, HR Core, Inventory Core"). */
export function orderProducts(lines: CartLine[]) {
  return PRODUCTS.map((p) => ({ product: p, lines: lines.filter((l) => l.product === p.id) }))
    .filter((g) => g.lines.length > 0)
    .map((g) => ({ ...g, summary: g.lines.filter((l) => l.removable).map((l) => l.name).join(", ") }));
}

/** Proforma / tax invoice rows: the order lines that are charged today, with KYB add-ons on their own row. */
export function invoiceItems(lines: CartLine[]) {
  const items: { description: string; qty: number; uom: string; unit: number }[] = [];
  for (const l of lines) {
    if (l.period === "activation" || l.amount === 0) continue;
    const product = productById(l.product).name;
    const when = l.period === "one-time" ? "" : ` (${l.billing === "Annual" ? (l.product === "einvoicing" ? "yearly" : "annual") : "monthly"})`;
    if (l.addons) {
      items.push({ description: `${product}, KYB Core (KYC + KYS)${when}`, qty: 1, uom: "Subscription", unit: KYB_CORE.monthly });
      items.push({ description: `${product}, KYB Core add-on${when}`, qty: l.addons, uom: "Add-on", unit: KYB_ADDON.monthly });
    } else if (l.key === "kyb.addons") {
      items.push({ description: `${product}, KYB Core add-on${when}`, qty: Number(l.name.split("× ")[1] ?? 1), uom: "Add-on", unit: KYB_ADDON.monthly });
    } else if (l.period === "one-time") {
      items.push({ description: l.name, qty: 1, uom: "Service", unit: l.amount });
    } else {
      items.push({ description: `${product}, ${l.name}${when}`, qty: 1, uom: "Subscription", unit: l.amount });
    }
  }
  return items;
}
