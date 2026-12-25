"use client";

import { useCallback, useEffect, useState } from "react";
import { getWallet, listInvoices, listSubscriptions, type InvoiceRow, type SubscriptionRow, type WalletSummary } from "./billing-api";
import { useCurrentOrg } from "./orgs";

/* Live billing data of the selected organisation, with explicit loading / error / ready states. Nothing is cached in storage. */

export type LoadState<T> =
  | { status: "loading" }
  | { status: "error"; error: string }
  | { status: "ready"; data: T };

export type Loaded<T> = LoadState<T> & { reload: () => void; orgId: string | null };

/** Loads `loader(orgId)` for the selected organisation; reloads when the organisation changes or `reload()` is called. */
export function useOrgData<T>(loader: (orgId: string) => Promise<T>): Loaded<T> {
  const org = useCurrentOrg();
  const orgId = org?.id ?? null;
  const [state, setState] = useState<LoadState<T>>({ status: "loading" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!orgId) return;
    let alive = true;
    setState({ status: "loading" });
    loader(orgId).then(
      (data) => alive && setState({ status: "ready", data }),
      (e: unknown) => alive && setState({ status: "error", error: e instanceof Error ? e.message : "Could not load this information" }),
    );
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload, orgId };
}

export const useSubscriptions = () => useOrgData<SubscriptionRow[]>(listSubscriptions);
export const useInvoices = () => useOrgData<InvoiceRow[]>(listInvoices);
export const useWallet = () => useOrgData<WalletSummary>(getWallet);

/* ---------- Pure helpers ---------- */

export type Tone = "muted" | "success" | "info" | "violet" | "warning" | "danger";

const STATUS: Record<string, { label: string; tone: Tone }> = {
  active: { label: "Active", tone: "success" },
  trialing: { label: "Trial", tone: "info" },
  pending: { label: "Payment needed", tone: "warning" },
  incomplete: { label: "Payment needed", tone: "warning" },
  past_due: { label: "Payment failed", tone: "danger" },
  unpaid: { label: "Payment failed", tone: "danger" },
  expired: { label: "Expired", tone: "muted" },
  canceled: { label: "Cancelled", tone: "muted" },
  incomplete_expired: { label: "Expired", tone: "muted" },
  none: { label: "Not started", tone: "muted" },
};

/** The status pill of a subscription row. The access status wins; a cancel at period end is called out. */
const BANK: Record<string, { label: string; tone: Tone }> = {
  open: { label: "Bank transfer · awaiting payment", tone: "warning" },
  receipt_submitted: { label: "Bank transfer · under review", tone: "info" },
  awaiting_second_approval: { label: "Bank transfer · under review", tone: "info" },
  rejected: { label: "Bank transfer · rejected", tone: "danger" },
};

/** True when the subscription opens its product (paid or in trial). A bank transfer still under review does not. */
export const hasAccess = (s: Pick<SubscriptionRow, "accessStatus">) => s.accessStatus === "active" || s.accessStatus === "trialing";

export function subscriptionPill(s: Pick<SubscriptionRow, "status" | "accessStatus" | "cancelAtPeriodEnd" | "bankTransferStatus">): { label: string; tone: Tone } {
  if (s.bankTransferStatus && !hasAccess(s) && BANK[s.bankTransferStatus]) return BANK[s.bankTransferStatus];
  if (s.cancelAtPeriodEnd && (s.status === "active" || s.status === "trialing")) return { label: "Cancels at period end", tone: "warning" };
  return STATUS[s.accessStatus] ?? STATUS[s.status] ?? { label: s.status.replace(/_/g, " "), tone: "muted" };
}

export const intervalLabel = (i: "month" | "year") => (i === "year" ? "Annual" : "Monthly");
export const perLabel = (i: "month" | "year") => (i === "year" ? "year" : "month");

/** Subscriptions that currently give access or are being paid for. */
export const isLive = (s: Pick<SubscriptionRow, "status">) => !["canceled", "incomplete_expired", "expired"].includes(s.status);

/** The soonest upcoming period end among live active subscriptions that are not cancelling, or null. */
export function nextRenewal(rows: SubscriptionRow[], now = new Date()): SubscriptionRow | null {
  let best: SubscriptionRow | null = null;
  for (const s of rows) {
    if (s.status !== "active" || s.cancelAtPeriodEnd || !s.currentPeriodEnd) continue;
    const t = new Date(s.currentPeriodEnd).getTime();
    if (Number.isNaN(t) || t < now.getTime()) continue;
    if (!best || t < new Date(best.currentPeriodEnd!).getTime()) best = s;
  }
  return best;
}

const INVOICE: Record<string, { label: string; tone: Tone }> = {
  paid: { label: "Paid", tone: "success" },
  open: { label: "Open", tone: "warning" },
  draft: { label: "Draft", tone: "muted" },
  uncollectible: { label: "Uncollectible", tone: "danger" },
  void: { label: "Void", tone: "muted" },
  refunded: { label: "Refunded", tone: "muted" },
};
export const invoicePill = (status: string) => INVOICE[status] ?? { label: status.replace(/_/g, " "), tone: "muted" as Tone };

/** The first valid https URL, so a link from the API can never be a javascript: URL. */
export function safeUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}
