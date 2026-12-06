"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Elements } from "@stripe/react-stripe-js";
import type { Appearance } from "@stripe/stripe-js";
import { Lock, ShieldCheck } from "lucide-react";
import { Button } from "@docflow/ui";
import { fetchPlans, type Plan } from "@/lib/plans";
import { checkoutBase } from "@/lib/routes";
import { createCheckoutSession, getStripe, type CheckoutIntent } from "@/lib/stripe";
import { CheckoutShell } from "./checkout-shell";
import { PaymentForm } from "./payment-form";

/** Matches the DocFlow tokens (violet primary, plum text, rounded fields). */
const appearance: Appearance = {
  theme: "stripe",
  variables: {
    colorPrimary: "#6a45c9",
    colorText: "#271f36",
    colorTextSecondary: "#6b6a78",
    colorDanger: "#b42318",
    colorBackground: "#ffffff",
    fontFamily: "Poppins, ui-sans-serif, system-ui, sans-serif",
    borderRadius: "12px",
    spacingUnit: "4px"
  },
  rules: {
    ".Input": { border: "1px solid #cfc9de", boxShadow: "none", padding: "12px" },
    ".Input:focus": { border: "1px solid #6a45c9", boxShadow: "0 0 0 3px rgba(115,80,255,0.2)" },
    ".Label": { fontWeight: "500", marginBottom: "6px" },
    ".Tab": { border: "1px solid #e8e3f3", boxShadow: "none" },
    ".Tab--selected": { border: "1px solid #6a45c9", boxShadow: "0 0 0 1px #6a45c9" }
  }
};

function money(p: Plan) {
  return Number(p.priceAmount) === 0 ? "Free" : `${p.currency} ${Number(p.priceAmount).toLocaleString("en", { minimumFractionDigits: 2 })}`;
}

function Summary({ plan }: { plan: Plan }) {
  const every = plan.intervalCount === 1 ? plan.billingInterval : `${plan.intervalCount} ${plan.billingInterval}s`;
  return (
    <aside className="h-fit rounded-3xl border border-border bg-card p-6 shadow-card lg:sticky lg:top-36">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">Order summary</p>
      <h2 className="mt-1 text-xl font-semibold">{plan.name}</h2>
      {plan.description && <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>}
      <dl className="mt-5 grid gap-3 border-t border-border pt-5 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Billed</dt>
          <dd>Every {every}</dd>
        </div>
        {plan.trialDays ? (
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Free trial</dt>
            <dd>{plan.trialDays} days</dd>
          </div>
        ) : null}
        <div className="flex justify-between">
          <dt className="text-muted-foreground">VAT</dt>
          <dd>{plan.vatInclusive ? "Included" : "Added at checkout"}</dd>
        </div>
        <div className="flex items-baseline justify-between border-t border-border pt-3 text-base font-semibold">
          <dt>{plan.trialDays ? "Due after trial" : "Total"}</dt>
          <dd className="text-xl">{money(plan)}</dd>
        </div>
      </dl>
      <p className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 text-success" aria-hidden /> Secure, encrypted payment
      </p>
    </aside>
  );
}

export function PaymentView({ service, customerId, planId }: { service: string; customerId: string; planId: string }) {
  const [plan, setPlan] = useState<Plan | null | undefined>(undefined); // undefined = loading, null = not found
  const [error, setError] = useState<string | null>(null);
  const [intent, setIntent] = useState<CheckoutIntent | null>(null);
  const base = checkoutBase(service, customerId);
  const stripe = getStripe();

  useEffect(() => {
    const ctrl = new AbortController();
    fetchPlans(service, ctrl.signal)
      .then((list) => setPlan(list.find((p) => p.id === planId) ?? null))
      .catch((e) => e.name !== "AbortError" && setPlan(null));
    return () => ctrl.abort();
  }, [service, planId]);

  // Start the subscription once the plan is known and is not free. The ref stops React StrictMode (dev) from
  // creating two subscriptions.
  const started = useRef<string | null>(null);
  useEffect(() => {
    if (!plan || Number(plan.priceAmount) === 0) return;
    const key = `${planId}:${customerId}`;
    if (started.current === key) return;
    started.current = key;
    createCheckoutSession(planId, customerId)
      .then(setIntent)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not start payment"));
  }, [plan, planId, customerId]);

  return (
    <CheckoutShell service={service} current={1}>
      <header className="mx-auto mb-10 max-w-2xl text-center">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Payment</h1>
        <p className="mt-3 text-muted-foreground">Review your plan and complete your purchase.</p>
      </header>

      {plan === undefined && <div className="mx-auto h-96 max-w-5xl animate-pulse rounded-3xl border border-border bg-card" aria-hidden />}

      {plan === null && (
        <div className="mx-auto max-w-md rounded-3xl border border-border bg-card p-8 text-center">
          <p className="text-sm text-muted-foreground">We could not find that plan.</p>
          <Button asChild className="mt-4">
            <Link href={base}>Choose a plan</Link>
          </Button>
        </div>
      )}

      {plan && (
        <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[1fr_360px]">
          <section className="order-2 min-h-96 rounded-3xl border border-border bg-card p-6 shadow-card sm:p-8 lg:order-1">
            {!stripe ? (
              <p className="text-sm text-destructive">Payments are not set up: NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is missing.</p>
            ) : Number(plan.priceAmount) === 0 ? (
              <p className="text-sm text-muted-foreground">This plan is free, so no payment is needed.</p>
            ) : error ? (
              <div className="text-sm">
                <p className="text-destructive">{error}</p>
                <Button variant="outline" className="mt-4" onClick={() => window.location.reload()}>
                  Try again
                </Button>
              </div>
            ) : !intent ? (
              <div className="grid gap-4" aria-hidden>
                <div className="h-6 w-40 animate-pulse rounded bg-muted" />
                <div className="h-40 animate-pulse rounded-2xl bg-muted" />
                <div className="h-12 animate-pulse rounded-full bg-muted" />
              </div>
            ) : (
              <Elements stripe={stripe} options={{ clientSecret: intent.clientSecret, appearance }}>
                <PaymentForm
                  intent={intent.intent}
                  returnUrl={`${window.location.origin}${base}/success`}
                  payLabel={intent.intent === "setup" ? `Start ${plan.trialDays}-day free trial` : `Pay ${money(plan)}`}
                />
              </Elements>
            )}
          </section>

          <div className="order-1 lg:order-2">
            <Summary plan={plan} />
            <Button asChild variant="ghost" className="mt-3 w-full">
              <Link href={base}>Change plan</Link>
            </Button>
          </div>
        </div>
      )}
    </CheckoutShell>
  );
}
