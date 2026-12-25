import { call } from "./account";
import { safeUrl } from "./billing-data";

/* Transaction History: paid and refunded transactions plus bank transfers not paid yet (Core merges, filters and pages them). */

export type HistoryStatus = "paid" | "refunded" | "awaiting_payment" | "under_review" | "rejected" | "expired";
export type HistoryTone = "success" | "warning" | "danger" | "muted";

export interface HistoryRow {
  kind: "transaction" | "proforma";
  id: string;
  number: string | null;
  status: HistoryStatus;
  /** Catalogue display name, e.g. "DocFlow KYB · Starter". */
  product: string;
  date: string;
  amount: string;
  currency: string;
  paymentMethod: string;
  proformaId: string | null;
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
  receiptUrl: string | null;
  rejectionReason: string | null;
}

export interface HistoryPage { items: HistoryRow[]; total: number; page: number; pageSize: number }
export interface HistoryQuery { status?: HistoryStatus; q?: string; page?: number; pageSize?: number }

export function listTransactions(orgId: string, query: HistoryQuery = {}): Promise<HistoryPage> {
  const qs = new URLSearchParams();
  if (query.status) qs.set("status", query.status);
  if (query.q?.trim()) qs.set("q", query.q.trim());
  qs.set("page", String(query.page ?? 1));
  qs.set("pageSize", String(query.pageSize ?? 20));
  return call<HistoryPage>(`/organisations/${encodeURIComponent(orgId)}/transactions?${qs}`);
}

export const HISTORY_STATUS: Record<HistoryStatus, { label: string; tone: HistoryTone }> = {
  awaiting_payment: { label: "Awaiting payment", tone: "warning" },
  under_review: { label: "Under review", tone: "warning" },
  paid: { label: "Paid", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  expired: { label: "Expired", tone: "muted" },
  refunded: { label: "Refunded", tone: "muted" },
};

/** Filter options, in the order a customer meets them. */
export const HISTORY_FILTERS: HistoryStatus[] = ["awaiting_payment", "under_review", "paid", "rejected", "expired", "refunded"];

export const historyStatus = (s: string) => HISTORY_STATUS[s as HistoryStatus] ?? { label: s.replace(/_/g, " "), tone: "muted" as const };

/** What the Documents column offers. "link" opens a URL (external ones in a new tab), "popup" shows a document, "download" fetches a file. */
export type HistoryDoc =
  | { type: "link"; label: string; href: string; external?: boolean }
  | { type: "popup"; label: string; doc: "proforma" | "invoice"; proformaId: string }
  | { type: "download"; label: string; proformaId: string };

export interface HistoryDocs { docs: HistoryDoc[]; note: string | null }

export const SUPPORT_HREF = "mailto:support@docflow.ae?subject=Bank%20transfer";
const uploadHref = (id: string) => `/products/checkout/bank-transfer?proforma=${encodeURIComponent(id)}`;

/** The documents and actions of one row, by status. */
export function historyDocs(r: HistoryRow): HistoryDocs {
  const pid = r.proformaId;
  const pdf = safeUrl(r.invoicePdfUrl);
  const hosted = safeUrl(r.hostedInvoiceUrl);
  const receipt = safeUrl(r.receiptUrl);
  const external = (label: string, href: string | null): HistoryDoc[] => (href ? [{ type: "link", label, href, external: true }] : []);

  switch (r.status) {
    case "awaiting_payment":
      return pid ? { docs: [{ type: "popup", label: "Proforma", doc: "proforma", proformaId: pid }, { type: "link", label: "Upload receipt", href: uploadHref(pid) }], note: null } : { docs: [], note: null };
    case "under_review":
      return { docs: pid ? [{ type: "popup", label: "Proforma", doc: "proforma", proformaId: pid }] : [], note: null };
    case "rejected":
      return { docs: pid ? [{ type: "link", label: "Upload again", href: uploadHref(pid) }] : [], note: r.rejectionReason?.trim() || "Finance could not confirm this transfer." };
    case "expired":
      return { docs: [{ type: "link", label: "Contact support", href: SUPPORT_HREF }], note: "Already paid?" };
    case "paid":
      if (r.paymentMethod === "bank_transfer" && pid) {
        return { docs: [{ type: "popup", label: "Invoice", doc: "invoice", proformaId: pid }, { type: "download", label: "Receipt", proformaId: pid }], note: null };
      }
      return { docs: [...external("Invoice", pdf ?? hosted), ...external("Receipt", receipt)], note: null };
    case "refunded":
    default:
      return { docs: [...external("PDF", pdf), ...external("View", hosted), ...external("Receipt", receipt)], note: null };
  }
}
