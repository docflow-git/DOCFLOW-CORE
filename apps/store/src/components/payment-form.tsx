"use client";

import { useState, type FormEvent } from "react";
import { PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Loader2, Lock } from "lucide-react";
import { Button } from "@docflow/ui";

/** The card form (Stripe's Payment Element, styled to match DocFlow) plus the pay button. */
export function PaymentForm({ intent, returnUrl, payLabel }: { intent: "payment" | "setup"; returnUrl: string; payLabel: string }) {
  const stripe = useStripe();
  const elements = useElements();
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);
    const confirm = intent === "setup" ? stripe.confirmSetup : stripe.confirmPayment;
    // On success Stripe sends the browser to returnUrl; we only get control back on an error.
    const { error: err } = await confirm({ elements, confirmParams: { return_url: returnUrl } });
    if (err) setError(err.message ?? "Payment failed. Please try again.");
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      <div>
        <h2 className="text-lg font-semibold">Payment details</h2>
        <p className="text-sm text-muted-foreground">Pay by card. Your details are encrypted and kept secure.</p>
      </div>

      <div className="min-h-40">
        {!ready && <div className="h-40 animate-pulse rounded-2xl bg-muted" aria-hidden />}
        <PaymentElement onReady={() => setReady(true)} options={{ layout: "tabs", wallets: { link: "never" } }} />
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" disabled={!stripe || !ready || busy} className="w-full">
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Lock className="size-4" aria-hidden />}
        {busy ? "Processing..." : payLabel}
      </Button>
    </form>
  );
}
