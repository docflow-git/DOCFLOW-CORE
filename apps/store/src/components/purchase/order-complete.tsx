"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Check, Clock, Download } from "lucide-react";
import { cn } from "@docflow/ui";
import { confirmCardOrder, getOrder, itemActionSecret, newSetupIntent, type OrderItemView, type OrderView } from "@/lib/billing-api";
import { aed, dateLabel } from "@/lib/format";
import { getStripe } from "@/lib/stripe";
import { quoteErrorMessage } from "@/lib/use-quote";
import { CardForm } from "./card-form";
import { ErrorBlock, LoadingBlock, MY_PRODUCTS, STEPS } from "./checkout-parts";
import { btnOutline, btnPrimary, InfoStrip, Panel, Pill, PurchaseFrame, type PillTone } from "./ui";

export type Outcome = "paid" | "pending" | "needs_action" | "failed" | "not_confirmed" | "awaiting_transfer" | "closed";

/** What the success page should say, from Core's order. The browser redirect proves nothing: only Core's order status counts. */
export function orderOutcome(o: Pick<OrderView, "status" | "paymentMethod" | "items">): Outcome {
  if (o.status === "paid") return "paid";
  if (["expired", "cancelled", "refunded"].includes(o.status)) return "closed";
  if (o.status === "awaiting_transfer") return "awaiting_transfer";
  const s = o.items.map((i) => i.status);
  if (s.includes("requires_action")) return "needs_action";
  if (s.includes("processing")) return "pending";
  if (s.includes("failed")) return "failed";
  return "not_confirmed";
}

export const itemPill = (status: string): { label: string; tone: PillTone } => {
  switch (status) {
    case "paid": return { label: "Active", tone: "success" };
    case "processing": return { label: "Confirming payment", tone: "info" };
    case "requires_action": return { label: "Needs your bank’s confirmation", tone: "warning" };
    case "failed": return { label: "Payment failed", tone: "danger" };
    case "cancelled": return { label: "Cancelled", tone: "muted" };
    case "refunded": return { label: "Refunded", tone: "muted" };
    default: return { label: "Awaiting payment", tone: "warning" };
  }
};

/** Poll while Core is still waiting for Stripe: every 3 s for up to 2 minutes. */
const POLL_MS = 3000;
const POLL_MAX = 40;

function Inner() {
  const params = useSearchParams();
  const orderId = params.get("order") ?? "";
  const returnedFromBank = !!params.get("setup_intent");
  const [order, setOrder] = useState<OrderView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retrySecret, setRetrySecret] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const polls = useRef(0);
  const verified = useRef(false);

  // Stripe adds ?setup_intent_client_secret=... when a bank sends the customer back: drop it from the address bar at once.
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.search.includes("client_secret")) {
      window.history.replaceState(null, "", `${window.location.pathname}?order=${encodeURIComponent(orderId)}`);
    }
  }, [orderId]);

  const load = useCallback(async () => {
    if (!orderId) return;
    try {
      if (returnedFromBank && !verified.current) {
        verified.current = true;
        // Core asks Stripe whether the card was really confirmed; the redirect itself is not trusted.
        const r = await confirmCardOrder(orderId).catch(() => null);
        if (r) { setOrder(r); setError(null); return; }
      }
      setOrder(await getOrder(orderId));
      setError(null);
    } catch (e) {
      setError(quoteErrorMessage(e));
    }
  }, [orderId, returnedFromBank]);

  useEffect(() => { void load(); }, [load]);

  const outcome = order ? orderOutcome(order) : null;
  useEffect(() => {
    if (outcome !== "pending" || polls.current >= POLL_MAX) return;
    const t = window.setTimeout(() => { polls.current += 1; void load(); }, POLL_MS);
    return () => window.clearTimeout(t);
  }, [outcome, order, load]);

  const confirmAction = async (item: OrderItemView) => {
    setBusy(true); setNote(null);
    try {
      const { clientSecret } = await itemActionSecret(orderId, item.id);
      const stripe = await getStripe();
      if (!stripe) throw new Error("Card payments are not available right now.");
      const { error: err } = await stripe.handleNextAction({ clientSecret });
      if (err) setNote(err.message ?? "Your bank could not confirm this payment.");
      polls.current = 0;
      await load();
    } catch (e) {
      setNote(quoteErrorMessage(e));
    } finally { setBusy(false); }
  };

  const tryAnotherCard = async () => {
    setBusy(true); setNote(null);
    try { setRetrySecret((await newSetupIntent(orderId)).clientSecret); } catch (e) { setNote(quoteErrorMessage(e)); } finally { setBusy(false); }
  };

  const crumbs = [MY_PRODUCTS, { label: "Payment" }];
  if (!orderId) {
    return <PurchaseFrame crumbs={crumbs} title="Payment"><Panel title="No order to show"><p className="m-0 mb-4 text-sm text-muted-foreground">We could not find an order to show.</p><Link href="/products" className={btnPrimary}>Go to My Products</Link></Panel></PurchaseFrame>;
  }
  if (!order) {
    return <PurchaseFrame crumbs={crumbs} title="Payment" steps={STEPS} current={3}>{error ? <ErrorBlock title="We could not load your order." message={error} onRetry={() => void load()} /> : <LoadingBlock>Checking your payment…</LoadingBlock>}</PurchaseFrame>;
  }

  const title = outcome === "paid" ? "Payment received" : outcome === "failed" || outcome === "needs_action" || outcome === "not_confirmed" ? "Payment not complete" : outcome === "closed" ? "Order closed" : outcome === "awaiting_transfer" ? "Awaiting bank transfer" : "Confirming your payment";
  const paidAny = order.items.some((i) => i.status === "paid");

  return (
    <PurchaseFrame crumbs={crumbs} title={title} subtitle={`Order ${order.reference}`} steps={STEPS} current={3}>
      <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-border bg-white p-6">
        <span className={cn("grid size-12 shrink-0 place-items-center rounded-full", outcome === "paid" ? "bg-success-soft text-success" : outcome === "pending" ? "bg-info-soft text-info" : "bg-warning-soft text-warning")} aria-hidden>
          {outcome === "paid" ? <Check className="size-6" /> : outcome === "pending" ? <Clock className="size-6" /> : <AlertTriangle className="size-6" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground">Payment status <Pill tone={outcome === "paid" ? "success" : outcome === "pending" ? "info" : outcome === "closed" ? "muted" : "warning"}>{order.status.replace(/_/g, " ")}</Pill></p>
          <p className="m-0 mt-1">
            {aed(order.total, true)} total{order.paidAt ? <> · paid {dateLabel(order.paidAt)}</> : null}
            {order.paymentMethod === "card" ? " · by card" : order.paymentMethod === "bank_transfer" ? " · by bank transfer" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {outcome === "paid" && <Link href="/invoices" className={btnOutline}><Download className="size-4" aria-hidden /> Invoices</Link>}
          <Link href="/subscriptions" className={btnPrimary}>{paidAny ? "Manage subscriptions" : "Subscriptions"} <ArrowRight className="size-4" aria-hidden /></Link>
        </div>
      </section>

      {outcome === "pending" && <InfoStrip icon={<Clock />} tone="violet">We are waiting for the payment provider to confirm your payment. This usually takes a few seconds. Products activate only after Core confirms the payment. This page updates by itself; you can also <button type="button" className="font-medium underline" onClick={() => { polls.current = 0; void load(); }}>check again</button>.</InfoStrip>}
      {outcome === "awaiting_transfer" && order.proformaId && <InfoStrip icon={<Clock />} tone="warning">This order is paid by bank transfer. <Link href={`/products/checkout/bank-transfer?proforma=${order.proformaId}`} className="font-medium underline">See the payment details and upload your receipt</Link>.</InfoStrip>}
      {outcome === "closed" && <InfoStrip icon={<AlertTriangle />} tone="warning">This order is {order.status}. Nothing was charged for it. <Link href="/products/cart" className="font-medium underline">Back to your cart</Link>.</InfoStrip>}
      {note && <p role="alert" className="m-0 rounded-xl border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive">{note}</p>}

      <Panel title="Product activation">
        <div className="overflow-x-auto rounded-2xl border border-border">
          <table className="w-full min-w-[560px] border-collapse text-sm">
            <thead>
              <tr className="bg-muted text-left text-xs text-muted-foreground">
                <th className="px-4 py-3 font-normal">Product</th><th className="px-4 py-3 font-normal">Status</th><th className="px-4 py-3 font-normal">Next action</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((i) => {
                const pill = itemPill(i.status);
                return (
                  <tr key={i.id} className="border-t border-border">
                    <td className="px-4 py-3"><p className="m-0 font-medium">{i.productName}</p><p className="m-0 text-xs text-muted-foreground">{i.planName} · {i.interval === "year" ? "annual" : "monthly"}</p></td>
                    <td className="px-4 py-3"><Pill tone={pill.tone}>{pill.label}</Pill>{i.failureReason && i.status !== "paid" && <p className="m-0 mt-1 text-xs text-muted-foreground">{i.failureReason}</p>}</td>
                    <td className="px-4 py-3">
                      {i.status === "paid" && <Link href="/subscriptions" className={cn(btnPrimary, "h-9 px-4")}>Open product</Link>}
                      {i.status === "requires_action" && <button type="button" disabled={busy} className={cn(btnPrimary, "h-9 px-4")} onClick={() => void confirmAction(i)}>Confirm with your bank</button>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="m-0 mt-4 text-xs text-muted-foreground">Products activate only after DocFlow confirms the payment. Login or a redirect alone is not proof of payment.</p>
      </Panel>

      {(outcome === "failed" || outcome === "not_confirmed") && order.paymentMethod === "card" && (
        <Panel title="Pay with a card" subtitle="Your products are not active until payment succeeds.">
          {retrySecret
            ? <CardForm clientSecret={retrySecret} orderId={orderId} payLabel="Pay now" onDone={() => { setRetrySecret(null); polls.current = 0; void load(); }} />
            : <button type="button" className={btnPrimary} disabled={busy} onClick={() => void tryAnotherCard()}>{busy ? "Preparing…" : "Enter a card"}</button>}
        </Panel>
      )}
    </PurchaseFrame>
  );
}

export const PaymentComplete = () => <Suspense fallback={null}><Inner /></Suspense>;
