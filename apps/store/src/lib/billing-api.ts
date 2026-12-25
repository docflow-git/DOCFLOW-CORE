import { call, json } from "./account";
import { authFetch } from "./keycloak";

/*
 * Customer billing API (Core). The browser sends identifiers only; every amount comes back from Core. Nothing here stores or
 * logs a Stripe client secret: secrets live in component state for the life of one payment screen and nowhere else.
 */

/* ---------- Public catalogue ---------- */

export interface CatalogueExtra {
  extraId: string;
  code: string;
  name: string;
  kind: "module" | "addon";
  description: string | null;
  unlocks: Record<string, unknown> | null;
  unit: string | null;
  maxQuantity: number | null;
  availability: "included" | "paid" | "unavailable";
  priceMonthly: string | null;
  priceYearly: string | null;
}
export interface CatalogueFamily {
  familyCode: string;
  name: string;
  description: string | null;
  sortOrder: number;
  features: Record<string, unknown>;
  maxUsers: number | null;
  trialDays: number | null;
  monthly: { planId: string; price: string } | null;
  yearly: { planId: string; price: string } | null;
  yearlySaving: string | null;
  yearlyMonthsFree: number | null;
  extras: CatalogueExtra[];
}
export interface CatalogueProduct {
  code: string;
  name: string;
  onSale: boolean;
  plans: CatalogueFamily[];
  oneTimeFees: { extraId: string; code: string; name: string; price: string }[];
}
export interface Catalogue {
  currency: string;
  vatRate: string;
  products: CatalogueProduct[];
}

/** GET /v1/catalogue (public, no sign-in). */
export async function fetchCatalogue(signal?: AbortSignal): Promise<Catalogue> {
  const res = await fetch("/api/v1/catalogue", { signal, cache: "no-store" });
  if (!res.ok) throw new Error(`The catalogue could not be loaded (${res.status})`);
  return (await res.json()).data as Catalogue;
}

/* ---------- Cart request, quote ---------- */

/** One cart line, as the API takes it: ids only. `planId` is the monthly OR the yearly plan row of a family. */
export interface CartItem {
  productCode: string;
  planId: string;
  modules: string[];
  addons: { extraId: string; quantity: number }[];
  fees: string[];
}
export type QuoteItemInput = Pick<CartItem, "planId" | "modules" | "addons" | "fees">;

export interface QuoteLine { type: string; name: string; quantity: number; unitPrice: string; amount: string }
export interface QuoteItem {
  productCode: string;
  planId: string;
  planName: string;
  interval: "month" | "year";
  lines: QuoteLine[];
  subtotal: string; discount: string; net: string; vat: string; total: string; walletApplied: string; dueNow: string;
}
export interface Quote {
  quoteId: string;
  expiresAt: string;
  currency: string;
  vatRate: string;
  coupon: { name: string; discountType: string; duration: string; durationMonths: number | null } | null;
  items: QuoteItem[];
  subtotal: string; discount: string; vat: string; total: string; walletApplied: string; dueNow: string;
}

export const createQuote = (customerId: string, items: QuoteItemInput[], opts: { couponCode?: string; useWallet?: boolean } = {}) =>
  call<Quote>("/billing/quotes", json("POST", {
    customerId,
    items: items.map(({ planId, modules, addons, fees }) => ({ planId, modules, addons, fees })),
    ...(opts.couponCode?.trim() ? { couponCode: opts.couponCode.trim() } : {}),
    useWallet: opts.useWallet ?? true,
  }));

/* ---------- Orders ---------- */

export type OrderStatus = string;
export interface OrderItemView {
  id: string; productCode: string; productName: string; planName: string; interval: "month" | "year";
  total: string; walletApplied: string; dueNow: string;
  status: string; failureReason: string | null; fulfilledAt: string | null;
}
export interface OrderView {
  id: string; reference: string; status: OrderStatus; paymentMethod: "card" | "bank_transfer" | "none"; currency: string;
  subtotal: string; discount: string; vat: string; total: string; walletApplied: string; dueNow: string;
  createdAt: string; paidAt: string | null; expiresAt: string | null; proformaId: string | null;
  items: OrderItemView[];
}
/** POST /billing/orders answers the order view plus, for a card order, the SetupIntent client secret (used once, never stored). */
export type PlacedOrderResult = OrderView & { clientSecret?: string };
export type ConfirmResult = OrderView & { actions: { itemId: string; status: string; clientSecret?: string; error?: string }[] };

export const placeOrder = (quoteId: string, paymentMethod: "card" | "bank_transfer", idempotencyKey: string) =>
  call<PlacedOrderResult>("/billing/orders", json("POST", { quoteId, paymentMethod }, { "Idempotency-Key": idempotencyKey }));
export const getOrder = (orderId: string) => call<OrderView>(`/billing/orders/${encodeURIComponent(orderId)}`);
export const newSetupIntent = (orderId: string) => call<{ clientSecret: string }>(`/billing/orders/${encodeURIComponent(orderId)}/setup-intent`, { method: "POST" });
export const confirmCardOrder = (orderId: string) => call<ConfirmResult>(`/billing/orders/${encodeURIComponent(orderId)}/confirm`, { method: "POST" });
export const itemActionSecret = (orderId: string, itemId: string) =>
  call<{ clientSecret: string }>(`/billing/orders/${encodeURIComponent(orderId)}/items/${encodeURIComponent(itemId)}/action`, { method: "POST" });

export interface OrderListRow { id: string; reference: string; status: string; paymentMethod: string; total: string; dueNow: string; createdAt: string; paidAt: string | null }
export const listOrders = (orgId: string) => call<OrderListRow[]>(`/billing/organisations/${encodeURIComponent(orgId)}/orders`);

export interface WalletSummary {
  currency: string; balance: string; reserved: string; available: string;
  entries: { id: string; type: string; amount: string; reason: string | null; orderId: string | null; createdAt: string }[];
}
export const getWallet = (orgId: string) => call<WalletSummary>(`/billing/organisations/${encodeURIComponent(orgId)}/wallet`);

/* ---------- Bank transfer ---------- */

/** One line of the proforma table, priced by Core. */
export interface ProformaRow {
  description: string; detail: string | null; quantity: number; uom: string;
  unitPrice: string; gross: string; discountPercent: string; discount: string; subtotal: string; vatPercent: string; vat: string; total: string;
}
export interface Proforma {
  id: string; number: string; reference: string; kind: "order" | "renewal"; status: string; currency: string;
  amountDue: string; vat: string; net: string; validUntil: string;
  bankDetails: Record<string, string>;
  orderId: string | null;
  lines: { productCode: string; description: string; net: string; vat: string; total: string }[];
  /** When the proforma was issued (the invoice date). */
  issuedAt?: string;
  billTo?: { name: string; addressLines: string[]; trn: string | null } | null;
  rows?: ProformaRow[];
  totals?: { gross: string; discount: string; net: string; vat: string; total: string; walletApplied: string; amountDue: string };
  receipt: { id: string; originalName: string; claimedAmount: string; scanStatus: string; uploadedAt: string } | null;
  rejection: { comment: string; at: string } | null;
  /** The tax invoice issued when the transfer was approved. */
  invoice?: { number: string; paidAt: string } | null;
}
export const getProforma = (id: string) => call<Proforma>(`/billing/proformas/${encodeURIComponent(id)}`);

export interface ReceiptFields { claimedAmount: string; claimedReference?: string; payerName?: string }
export function uploadReceipt(proformaId: string, file: File, fields: ReceiptFields) {
  const form = new FormData();
  form.append("file", file);
  form.append("claimedAmount", fields.claimedAmount);
  if (fields.claimedReference?.trim()) form.append("claimedReference", fields.claimedReference.trim());
  if (fields.payerName?.trim()) form.append("payerName", fields.payerName.trim());
  return call<{ receiptId: string; status: string; scanStatus: string }>(`/billing/proformas/${encodeURIComponent(proformaId)}/receipt`, { method: "POST", body: form });
}

/* ---------- Organisation subscriptions and invoices ---------- */

export interface SubscriptionRow {
  id: string; productCode: string; productName: string; productUrl: string | null; planId: string; planName: string; maxUsers: number | null;
  status: string; trialEnd: string | null; currentPeriodEnd: string | null; cancelAtPeriodEnd: boolean;
  priceAmount: string; currency: string; billingInterval: "month" | "year"; intervalCount: number; createdAt: string;
  accessStatus: string; endsAt: string | null;
  /** The unpaid bank transfer for this subscription (open, receipt_submitted, awaiting_second_approval, rejected), or null. */
  bankTransferStatus?: string | null;
}
export const listSubscriptions = (orgId: string) => call<SubscriptionRow[]>(`/organisations/${encodeURIComponent(orgId)}/subscriptions`);

/* ---------- Manage subscriptions (owner only) ---------- */

export interface PlanOption { planId: string; name: string }
/** What Core allows on one subscription. Upgrade / downgrade list the other plans of the same product, priced above / below the current one. */
export interface SubscriptionActions { upgrade: PlanOption[]; downgrade: PlanOption[]; cancel: boolean; resume: boolean }
export interface ManagedSubscription {
  id: string; productCode: string; planId: string; planName: string; status: string; paymentMethod: string; renewalDate: string | null;
  cancelAtPeriodEnd: boolean; pendingChange: { planId: string; planName: string; at: string | null } | null; actions: SubscriptionActions;
}
export interface ManageDashboard { subscriptions: ManagedSubscription[] }
export interface UpgradePreview {
  currency: string; subscriptionId: string; periodEnd: string | null; paymentMethod: string; fromPlan: string; toPlan: string; newPrice: string;
  proration: { net: string; vat: string; total: string }; nextInvoice: { net: string; vat: string; total: string };
}
export interface ChangeResult { status: "applied" | "awaiting_transfer"; duplicate: boolean; charge: { net: string; vat: string; total: string }; proformaId?: string | null; orderId?: string }

const subPath = (orgId: string, subId = "") => `/billing/organisations/${encodeURIComponent(orgId)}/subscriptions${subId ? `/${encodeURIComponent(subId)}` : ""}`;
export const getManageDashboard = (orgId: string) => call<ManageDashboard>(subPath(orgId));
export const previewUpgrade = (orgId: string, subId: string, planId: string) => call<UpgradePreview>(`${subPath(orgId, subId)}/upgrade/preview`, json("POST", { planId }));
export const upgradeSubscription = (orgId: string, subId: string, planId: string, expectedTotal?: string) =>
  call<ChangeResult>(`${subPath(orgId, subId)}/upgrade`, json("POST", expectedTotal ? { planId, expectedTotal } : { planId }));
export const scheduleDowngrade = (orgId: string, subId: string, planId: string) =>
  call<{ status: string; planId: string; planName?: string; at: string | null; duplicate: boolean }>(`${subPath(orgId, subId)}/downgrade`, json("POST", { planId }));
export const cancelScheduledDowngrade = (orgId: string, subId: string) => call<{ status: string }>(`${subPath(orgId, subId)}/downgrade`, { method: "DELETE" });
export const cancelSubscription = (orgId: string, subId: string) => call<{ status: string; endsAt: string | null }>(`${subPath(orgId, subId)}/cancel`, { method: "POST" });
export const resumeSubscription = (orgId: string, subId: string) => call<{ status: string }>(`${subPath(orgId, subId)}/resume`, { method: "POST" });

export interface InvoiceRow {
  id: string; invoiceNumber: string | null; productCode: string | null; planName: string | null; status: string; currency: string;
  amountDue: string; amountPaid: string; taxAmount: string | null; periodStart: string | null; periodEnd: string | null;
  issuedAt: string; paidAt: string | null; hostedInvoiceUrl: string | null; invoicePdfUrl: string | null; receiptUrl: string | null;
  /** card | bank_transfer | none */
  paymentMethod?: string | null;
  /** The proforma a bank transfer paid, for its invoice and receipt. */
  proformaId?: string | null;
}
export const listInvoices = (orgId: string) => call<InvoiceRow[]>(`/organisations/${encodeURIComponent(orgId)}/invoices`);

/* ---------- Receipt rules, mirrored from Core (Core stays the authority and checks the file content again) ---------- */

export const RECEIPT_TYPES = ["application/pdf", "image/png", "image/jpeg"] as const;
/** Core's default limit is 5 MB (finance can lower or raise it, up to 20 MB). The real limit is enforced by Core; this only saves a round trip. */
export const RECEIPT_MAX_BYTES = (() => {
  const mb = Number(process.env.NEXT_PUBLIC_RECEIPT_MAX_MB);
  return (Number.isFinite(mb) && mb > 0 && mb <= 20 ? mb : 5) * 1024 * 1024;
})();

/** Returns an error message, or null when the file may be sent. */
export function validateReceipt(file: { name: string; type: string; size: number }, maxBytes = RECEIPT_MAX_BYTES): string | null {
  if (file.size <= 0) return "This file is empty.";
  if (!(RECEIPT_TYPES as readonly string[]).includes(file.type)) return "Only PDF, PNG or JPG receipts are accepted.";
  if (file.size > maxBytes) return `The file is too large. The limit is ${Math.floor(maxBytes / 1048576)} MB.`;
  return null;
}

/** "1250", "1250.5" or "1,250.50" -> "1250.50" (the form Core accepts), or null. */
export function normaliseAmount(input: string): string | null {
  const s = input.replace(/[,\s]/g, "");
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(s);
  return m ? `${m[1]}.${(m[2] ?? "").padEnd(2, "0")}` : null;
}

/** Downloads the bank-transfer receipt the customer uploaded for a proforma (needs the bearer token, so not a plain link). */
export async function downloadReceipt(proformaId: string): Promise<void> {
  const res = await authFetch(`/api/v1/billing/proformas/${encodeURIComponent(proformaId)}/receipt/file`);
  if (!res.ok) throw new Error(`Receipt request failed (${res.status})`);
  const name = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "receipt";
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
