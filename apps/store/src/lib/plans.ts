export type Plan = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  /** Decimal string, e.g. "200.00". Never parsed into a float for anything but display. */
  priceAmount: string;
  currency: string;
  billingInterval: "month" | "year";
  intervalCount: number;
  vatInclusive: boolean;
  trialDays: number | null;
  features: Record<string, number | boolean>;
  /** Seat limit; null = unlimited. */
  maxUsers: number | null;
};

/** Active public plans of one service (the service name is the product code, e.g. "kyb"). */
export async function fetchPlans(service: string, signal?: AbortSignal): Promise<Plan[]> {
  const res = await fetch(`/api/v1/products/${encodeURIComponent(service)}/plans`, { signal });
  if (!res.ok) throw new Error(`Plans request failed (${res.status})`);
  return (await res.json()).data as Plan[];
}
