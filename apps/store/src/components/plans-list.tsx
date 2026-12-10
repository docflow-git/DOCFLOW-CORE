"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Check, Sparkles, Users } from "lucide-react";
import { Badge, Button, cn } from "@docflow/ui";
import { fetchPlans, type Plan } from "@/lib/plans";
import { checkoutBase } from "@/lib/routes";

type Interval = Plan["billingInterval"];

function formatPrice(p: Plan) {
  const n = Number(p.priceAmount);
  if (n === 0) return { amount: "Free", per: "" };
  const amount = n.toLocaleString("en", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const every = p.intervalCount === 1 ? p.billingInterval : `${p.intervalCount} ${p.billingInterval}s`;
  return { amount, per: `/ ${every}` };
}

/** "kys_suppliers" -> "Kys suppliers". Keys already written as text ("Team members") are left as they are. */
function featureLabel(key: string) {
  const text = key.replace(/[_-]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function Skeleton() {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4" aria-hidden>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-96 animate-pulse rounded-3xl border border-border bg-card" />
      ))}
    </div>
  );
}

function IntervalToggle({ value, onChange, options }: { value: Interval; onChange: (v: Interval) => void; options: Interval[] }) {
  const label: Record<Interval, string> = { month: "Monthly", year: "Yearly" };
  return (
    <div role="tablist" className="mx-auto mb-10 flex w-fit rounded-full border border-border bg-card p-1 shadow-sm">
      {options.map((o) => (
        <button
          key={o}
          role="tab"
          aria-selected={value === o}
          onClick={() => onChange(o)}
          className={cn("rounded-full px-5 py-1.5 text-sm font-medium transition", value === o ? "bg-brand-gradient text-white shadow" : "text-muted-foreground hover:text-foreground")}
        >
          {label[o]}
        </button>
      ))}
    </div>
  );
}

function PlanCard({ plan, featured, onChoose }: { plan: Plan; featured: boolean; onChoose: () => void }) {
  const { amount, per } = formatPrice(plan);
  const features = Object.entries(plan.features).filter(([, v]) => v !== false);
  return (
    <div
      className={cn(
        "relative flex flex-col rounded-3xl border bg-card p-6 transition duration-200 hover:-translate-y-1 hover:shadow-card",
        featured ? "border-primary shadow-card ring-1 ring-primary/30 xl:scale-[1.02]" : "border-border"
      )}
    >
      {featured && (
        <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 gap-1 border-transparent bg-brand-gradient px-3 py-1 text-white">
          <Sparkles className="size-3" aria-hidden /> Most popular
        </Badge>
      )}
      <h2 className="text-lg font-semibold">{plan.name}</h2>
      {plan.description && <p className="mt-1 min-h-10 text-sm text-muted-foreground">{plan.description}</p>}

      <div className="mt-5 flex items-baseline gap-1.5">
        {amount !== "Free" && <span className="text-sm font-medium text-muted-foreground">{plan.currency}</span>}
        <span className="text-3xl font-semibold tracking-tight">{amount}</span>
        <span className="text-sm text-muted-foreground">{per}</span>
      </div>
      <p className="mt-1 h-4 text-xs text-muted-foreground">{plan.vatInclusive ? "VAT included" : "VAT not included"}</p>

      <Button variant={featured ? "default" : "outline"} className="mt-6 w-full" onClick={onChoose}>
        {plan.trialDays ? `Start ${plan.trialDays}-day free trial` : "Choose plan"}
      </Button>

      <hr className="my-6 border-border" />

      <ul className="grid gap-3 text-sm">
        <li className="flex items-center gap-3">
          <span className="grid size-5 place-items-center rounded-full bg-accent text-accent-foreground">
            <Users className="size-3" aria-hidden />
          </span>
          {plan.maxUsers == null ? "Unlimited users" : `Up to ${plan.maxUsers} ${plan.maxUsers === 1 ? "user" : "users"}`}
        </li>
        {features.map(([k, v]) => (
          <li key={k} className="flex items-center gap-3">
            <span className="grid size-5 place-items-center rounded-full bg-success-soft text-success">
              <Check className="size-3" strokeWidth={3} aria-hidden />
            </span>
            {typeof v === "number" ? (
              <span>
                {featureLabel(k)}: <strong className="font-semibold">{v.toLocaleString("en")}</strong>
              </span>
            ) : (
              featureLabel(k)
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlansList({ service, customerId }: { service: string; customerId: string }) {
  const router = useRouter();
  const [plans, setPlans] = useState<Plan[] | null>(null);
  const [error, setError] = useState(false);
  const [interval, setInterval] = useState<Interval>("month");

  useEffect(() => {
    const ctrl = new AbortController();
    setPlans(null);
    setError(false);
    fetchPlans(service, ctrl.signal)
      .then((list) => {
        setPlans(list);
        // Open on monthly when it exists, otherwise on whatever the plans use.
        if (list.length && !list.some((p) => p.billingInterval === "month")) setInterval(list[0]!.billingInterval);
      })
      .catch((e) => e.name !== "AbortError" && setError(true));
    return () => ctrl.abort();
  }, [service]);

  const intervals = useMemo(() => (["month", "year"] as Interval[]).filter((i) => plans?.some((p) => p.billingInterval === i)), [plans]);
  const visible = useMemo(() => plans?.filter((p) => p.billingInterval === interval) ?? [], [plans, interval]);

  if (error) {
    return <div className="mx-auto max-w-md rounded-2xl border border-destructive-border bg-destructive-soft p-6 text-center text-sm text-destructive">Could not load plans. Please try again later.</div>;
  }
  if (!plans) return <Skeleton />;
  if (!plans.length) {
    return <div className="mx-auto max-w-md rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">No plans are available for this service yet.</div>;
  }

  // With three or more plans, highlight the middle one.
  const featuredIndex = visible.length >= 3 ? 1 : -1;

  return (
    <>
      {intervals.length > 1 && <IntervalToggle value={interval} onChange={setInterval} options={intervals} />}
      <div className="grid items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {visible.map((p, i) => (
          <PlanCard key={p.id} plan={p} featured={i === featuredIndex} onChoose={() => router.push(`${checkoutBase(service, customerId)}/payment?plan=${p.id}`)} />
        ))}
      </div>
    </>
  );
}
