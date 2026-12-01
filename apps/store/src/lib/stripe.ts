import { loadStripe, type Stripe } from "@stripe/stripe-js";

let promise: Promise<Stripe | null> | undefined;

/** Loads Stripe.js once. Uses only the publishable key (safe for the browser). */
export function getStripe() {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!key) return null;
  promise ??= loadStripe(key);
  return promise;
}

export type CheckoutIntent = { clientSecret: string; intent: "payment" | "setup" };

/** Asks the API to start the subscription. Only ids are sent: the API takes the price from the plan. */
export async function createCheckoutSession(planId: string, customerId: string): Promise<CheckoutIntent> {
  const { authFetch } = await import("./keycloak");
  const res = await authFetch("/api/v1/checkout/sessions", {
    method: "POST",
    // One key per payment attempt: if the request is repeated, the API returns the first answer instead of billing twice.
    headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    body: JSON.stringify({ planId, customerId })
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message ?? `Checkout failed (${res.status})`);
  return body.data as CheckoutIntent;
}
