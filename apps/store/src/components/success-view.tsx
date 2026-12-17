"use client";

import { CheckCircle2 } from "lucide-react";
import { CheckoutShell, useProductApp } from "./checkout-shell";

/** After paying: confirmation, and a button into the product that was bought (its app address from Core). */
export function SuccessView({ service }: { service: string }) {
  const app = useProductApp(service);
  return (
    <CheckoutShell service={service} current={2}>
      <div className="mx-auto max-w-md rounded-3xl border border-border bg-card p-10 text-center shadow-card">
        <CheckCircle2 className="mx-auto size-14 text-success" aria-hidden />
        <h1 className="mt-5 text-2xl font-semibold">Payment received</h1>
        <p className="mt-2 text-sm text-muted-foreground">Thank you! Your subscription is being set up and will be active in a moment.</p>
        {app && (
          <a href={app.appUrl} className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-brand-gradient px-6 text-sm font-medium text-white hover:brightness-110">
            Go to {app.name}
          </a>
        )}
      </div>
    </CheckoutShell>
  );
}
