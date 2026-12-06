"use client";

import { CheckoutShell } from "./checkout-shell";
import { PlansList } from "./plans-list";

export function SubscriptionView({ service, customerId }: { service: string; customerId: string }) {
  return (
    <CheckoutShell service={service} current={0}>
      <header className="mx-auto mb-10 max-w-2xl text-center">
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Choose the plan that fits you</h1>
        <p className="mt-3 text-muted-foreground">Simple pricing, no hidden fees. Upgrade or cancel whenever you need.</p>
      </header>
      <PlansList service={service} customerId={customerId} />
    </CheckoutShell>
  );
}
