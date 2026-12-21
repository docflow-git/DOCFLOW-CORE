"use client";

import { useState, type FormEvent } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Loader2, Lock } from "lucide-react";
import { cn } from "@docflow/ui";
import { confirmCardOrder, type ConfirmResult } from "@/lib/billing-api";
import { getStripe } from "@/lib/stripe";
import { btnPrimary } from "./ui";

/*
 * Card entry is Stripe's Payment Element ONLY. There is no card number, expiry or CVC input in DocFlow: Stripe renders and owns
 * those fields in its own iframe, so card data never reaches our pages or servers. The SetupIntent client secret is passed in as a
 * prop, lives in React state for this one screen, and is never written to storage, the URL or a log.
 */

function Inner({ orderId, payLabel, onDone }: { orderId: string; payLabel: string; onDone: (r: ConfirmResult) => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements || busy) return;
    setBusy(true);
    setError(null);
    // redirect: "if_required" keeps the customer on this page unless the bank forces a redirect (then Stripe returns them to the
    // complete page, which asks Core to verify the SetupIntent).
    const { error: err } = await stripe.confirmSetup({ elements, redirect: "if_required", confirmParams: { return_url: `${window.location.origin}/products/checkout/complete?order=${encodeURIComponent(orderId)}` } });
    if (err) { setError(err.message ?? "Your card could not be confirmed. Please try again."); setBusy(false); return; }
    try {
      // Core asks Stripe for the real SetupIntent, saves the card and starts each product's subscription. The browser is not trusted.
      onDone(await confirmCardOrder(orderId));
    } catch (e2) {
      setError(e2 instanceof Error ? e2.message : "We could not finish your payment. Please check your order.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4" aria-label="Card payment">
      <div className="min-h-40">
        {!ready && <div className="h-40 animate-pulse rounded-2xl bg-muted" aria-hidden />}
        <PaymentElement onReady={() => setReady(true)} options={{ layout: "tabs", wallets: { link: "never" } }} />
      </div>
      {error && <p role="alert" className="m-0 rounded-xl border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive">{error}</p>}
      <button type="submit" className={cn(btnPrimary, "h-12 w-full")} disabled={!stripe || !ready || busy}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Lock className="size-4" aria-hidden />}
        {busy ? "Processing…" : payLabel}
      </button>
      <p className="m-0 flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="size-3.5" aria-hidden /> Card details go straight to Stripe. DocFlow never sees or stores your card number, expiry or CVC.</p>
    </form>
  );
}

export function CardForm({ clientSecret, orderId, payLabel, onDone }: { clientSecret: string; orderId: string; payLabel: string; onDone: (r: ConfirmResult) => void }) {
  const stripe = getStripe();
  if (!stripe) {
    return <p role="alert" className="m-0 rounded-xl border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive">Card payments are not available right now (the payment provider is not configured). Choose bank transfer or contact support.</p>;
  }
  return (
    <Elements stripe={stripe} options={{ clientSecret, appearance: { theme: "stripe" } }}>
      <Inner orderId={orderId} payLabel={payLabel} onDone={onDone} />
    </Elements>
  );
}
