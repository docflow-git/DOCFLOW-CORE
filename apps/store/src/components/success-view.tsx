"use client";

import { CheckCircle2 } from "lucide-react";
import { CheckoutShell } from "./checkout-shell";

export function SuccessView({ service }: { service: string }) {
  return (
    <CheckoutShell service={service} current={2}>
      <div className="mx-auto max-w-md rounded-3xl border border-border bg-card p-10 text-center shadow-card">
        <CheckCircle2 className="mx-auto size-14 text-success" aria-hidden />
        <h1 className="mt-5 text-2xl font-semibold">Payment received</h1>
        <p className="mt-2 text-sm text-muted-foreground">Thank you! Your subscription is being set up and will be active in a moment.</p>
      </div>
    </CheckoutShell>
  );
}
