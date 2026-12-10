"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowRight, Minus, Plus, ShoppingCart } from "lucide-react";
import { cn } from "@docflow/ui";
import {
  AML_TEXT, EINVOICING_FEES, EINVOICING_ONBOARDING_FEE, EINVOICING_PLANS, einvoicingPlan, KYB_ADDON, KYB_CORE, kybCapacity,
  num, perLabel, priceFor, updateCart, updateKyb, useCart, WORKSPACE, type KybCart,
} from "@/lib/cart";
import { useSelectedOrg } from "@/lib/orgs";
import {
  BillingToggle, btnOutline, btnPrimary, CheckList, Panel, Pill, PurchaseFrame, Split, SummaryLine, Tile, TotalRow,
} from "./ui";

const MY_PRODUCTS = { label: "My Products", href: "/products" };

/* ---------------- DocFlow KYB ---------------- */

const KYB_STEPS = ["Plan", "Add-ons", "Cart", "Review and pay"];
const KYB = { label: "DocFlow KYB", href: "/products/kyb" };
const DEFAULT_KYB: KybCart = { billing: "monthly", addons: 0, inCart: false };

/** KYB plan: one plan (KYB Core), monthly or annually. */
export function KybPlan() {
  const router = useRouter();
  const org = useSelectedOrg();
  const kyb = useCart().kyb ?? DEFAULT_KYB;
  const annual = kyb.billing === "annually";
  const price = priceFor(KYB_CORE.monthly, kyb.billing);
  const per = perLabel(kyb.billing);

  const rows: [string, ReactNode][] = [
    ["Plan", "KYB Core (KYC + KYS)"],
    ["Price", `AED ${price} / ${per}`],
    ["Records", num(KYB_CORE.records)],
    ["Storage", `${KYB_CORE.storageGb} GB`],
    ["Users", KYB_CORE.users],
    ["KYC and KYS", <span key="i" className="text-success">Included</span>],
    ["AML screening", "Coming soon"],
  ];

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, KYB, { label: "Plan" }]} title="DocFlow KYB" subtitle={`${annual ? "Annual" : "Monthly"} plan. KYC and KYS in one subscription. AML screening coming soon.`} steps={KYB_STEPS} current={0}>
      <Split
        main={
          <Panel title="Plan" action={<BillingToggle value={kyb.billing} onChange={(b) => updateKyb((k) => ({ ...k, billing: b }))} />}>
            <div className="overflow-hidden rounded-2xl border-2 border-primary">
              <div className="flex items-center justify-between gap-3 bg-info-soft px-4 py-3">
                <p className="m-0 flex items-center gap-2 font-medium">KYB Core <Pill tone="violet">One plan</Pill></p>
                {annual && <p className="m-0 text-xs font-medium text-success">Save AED {KYB_CORE.monthly * 2} a year</p>}
              </div>
              <dl className="m-0 divide-y divide-border">
                {rows.map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] px-4 py-3 text-sm">
                    <dt className="text-muted-foreground">{k}</dt>
                    <dd className="m-0 font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <p className="m-0 mt-4 text-xs text-muted-foreground">KYC and KYS in one subscription. AML screening is coming soon and cannot be paid for yet.</p>
          </Panel>
        }
        aside={
          <Panel title="Your DocFlow KYB" subtitle={`For ${org}`}>
            <SummaryLine name="KYB Core (KYC + KYS)" detail={annual ? "Annual" : "Monthly"} amount={`AED ${price}`} />
            <div className="mt-5"><TotalRow label={`Total per ${per}`} amount={`AED ${price}`} /></div>
            {annual && <p className="m-0 mt-4 rounded-lg bg-success-soft px-3 py-2 text-xs text-success">Annual billing: pay for 10 months, get 12.</p>}
            <button type="button" className={cn(btnPrimary, "mt-4 h-11 w-full")} onClick={() => { updateKyb((k) => k); router.push("/products/kyb/add-ons"); }}>
              Continue to add-ons <ArrowRight className="size-4" aria-hidden />
            </button>
            <p className="m-0 mt-3 text-center text-xs text-muted-foreground">Prices exclude 5% VAT. Add capacity next, or later from My DocFlow.</p>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

/** KYB add-ons: extra capacity (monthly units), AML screening coming soon. */
export function KybAddOns() {
  const router = useRouter();
  const org = useSelectedOrg();
  const kyb = useCart().kyb ?? DEFAULT_KYB;
  const [qty, setQty] = useState(kyb.addons);
  const annual = kyb.billing === "annually";
  const corePrice = priceFor(KYB_CORE.monthly, kyb.billing);
  const addonsPrice = KYB_ADDON.monthly * qty;
  const cap = kybCapacity(qty);

  const addToCart = () => {
    updateKyb((k) => ({ ...k, addons: qty, inCart: true }));
    router.push("/products/cart");
  };

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, KYB, { label: "Add-ons" }]} title="KYB add-ons" subtitle="Additional capacity, managed centrally in My DocFlow." steps={KYB_STEPS} current={1}>
      <Split
        main={
          <Panel title="Add-ons" subtitle={`KYB Core, ${annual ? "annual" : "monthly"}, is in your selection.`}>
            <section className="rounded-2xl border border-border p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <h3 className="m-0 flex items-center gap-2 text-lg font-medium">KYB Core add-on <Pill tone="info">Optional, paid</Pill></h3>
                  <p className="m-0 mt-1 text-xs text-muted-foreground">AED {KYB_ADDON.monthly} / month per unit. Each unit: +{num(KYB_ADDON.records)} records, +{KYB_ADDON.storageGb} GB storage, +{KYB_ADDON.users} users.</p>
                </div>
                <Stepper value={qty} onChange={setQty} />
              </div>
              <p className="m-0 mt-4 text-sm font-medium">Your capacity with KYB Core</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Tile label="Records" value={<span className="text-lg">{num(cap.records)}</span>} />
                <Tile label="Storage" value={<span className="text-lg">{cap.storageGb} GB</span>} />
                <Tile label="Users" value={<span className="text-lg">{cap.users}</span>} />
              </div>
            </section>
            <section className="mt-4 rounded-2xl border border-dashed border-input bg-muted/60 p-5">
              <h3 className="m-0 flex items-center gap-2 text-base font-medium text-muted-foreground">AML screening <Pill>Coming soon</Pill></h3>
              <p className="m-0 mt-1 text-xs text-muted-foreground">Not available for payment yet. {AML_TEXT}</p>
            </section>
          </Panel>
        }
        aside={
          <Panel title="Your DocFlow KYB" subtitle={`For ${org}`}>
            <div className="space-y-4">
              <SummaryLine name="KYB Core (KYC + KYS)" detail={annual ? "Annual" : "Monthly"} amount={`AED ${corePrice}`} />
              {qty > 0 && <SummaryLine name={`KYB Core add-on × ${qty}`} detail={`AED ${KYB_ADDON.monthly} each, monthly`} amount={`AED ${addonsPrice}`} />}
            </div>
            <div className="mt-5 space-y-3">
              {annual ? (
                <>
                  <TotalRow label="Total per year" amount={`AED ${corePrice}`} />
                  {qty > 0 && <TotalRow label="Total per month" amount={`AED ${addonsPrice}`} />}
                </>
              ) : (
                <TotalRow label="Total per month" amount={`AED ${corePrice + addonsPrice}`} />
              )}
            </div>
            <button type="button" className={cn(btnPrimary, "mt-5 h-11 w-full")} onClick={addToCart}>
              <ShoppingCart className="size-4" aria-hidden /> {kyb.inCart ? "Update cart" : "Add to cart"}
            </button>
            <p className="m-0 mt-3 text-center text-xs text-muted-foreground">Prices exclude 5% VAT. Add more capacity later from My DocFlow.</p>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

/** − n + quantity control. */
export function Stepper({ value, onChange, min = 0, max = 50 }: { value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  const btn = "grid size-10 place-items-center rounded-xl border border-border bg-white hover:bg-accent disabled:opacity-40";
  return (
    <div className="flex items-center gap-3">
      <button type="button" aria-label="One fewer" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus className="size-4" aria-hidden /></button>
      <output aria-live="polite" className="w-6 text-center text-lg font-medium">{value}</output>
      <button type="button" aria-label="One more" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus className="size-4" aria-hidden /></button>
    </div>
  );
}

/* ---------------- DocFlow Workspace (pre-order) ---------------- */

export function WorkspacePreorder() {
  const router = useRouter();
  const org = useSelectedOrg();
  const preordered = !!useCart().workspace?.preordered;
  const [agreed, setAgreed] = useState(preordered);

  const preorder = () => {
    updateCart((c) => ({ ...c, workspace: { preordered: true } }));
    router.push("/products/cart");
  };

  const terms: [string, string][] = [
    ["Payment timing:", `nothing to pay today. We save your card and charge AED ${WORKSPACE.monthly} + VAT on the activation date, then every month.`],
    ["Activation date:", `expected ${WORKSPACE.activation}. We email you the exact date before we charge you.`],
    ["Cancellation:", "cancel any time before activation from Subscriptions, at no cost."],
    ["Status:", "shown as Pre-ordered in My DocFlow. It becomes Active only after the official launch."],
    ["Bank transfer:", "we send a proforma invoice on the activation date instead of charging a card."],
  ];

  return (
    <PurchaseFrame
      crumbs={[MY_PRODUCTS, { label: "DocFlow Workspace" }]}
      title="DocFlow Workspace"
      subtitle={`Pre-order. Expected availability: ${WORKSPACE.activation}.`}
      aside={preordered ? <Pill tone="success">In cart</Pill> : <Pill tone="violet">Pre-order available</Pill>}
    >
      <Split
        main={
          <>
            <Panel title="Plan">
              <div className="rounded-2xl border-2 border-primary p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="m-0 flex items-center gap-2 text-lg font-medium">{WORKSPACE.name} <Pill tone="violet">One plan</Pill></h3>
                    <p className="m-0 mt-1 text-sm text-muted-foreground">Leads, opportunities, campaigns, estimates and online payments.</p>
                  </div>
                  <p className="m-0 text-xs text-muted-foreground">AED <span className="text-3xl font-medium text-foreground">{WORKSPACE.monthly}</span> / month</p>
                </div>
                <CheckList items={["Leads, opportunities and campaigns", "Estimates and online payments", "Contact center, rules and triggers"]} className="mt-4" />
              </div>
            </Panel>
            <Panel title="Pre-order terms" subtitle="Shown before you confirm">
              <CheckList items={terms.map(([k, v]) => <><strong className="font-medium">{k}</strong> {v}</>)} />
            </Panel>
          </>
        }
        aside={
          <Panel title="Pre-order" subtitle={`For ${org}`}>
            <div className="grid grid-cols-2 gap-3">
              <Tile label="Expected activation" value={WORKSPACE.activation} />
              <Tile label="Pay today" value="AED 0" />
              <Tile label="First charge" value="On the activation date" />
              <Tile label="Status until launch" value="Pre-ordered" />
            </div>
            <label className="mt-4 flex items-start gap-2 text-sm">
              <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 size-4 shrink-0 accent-primary" />
              I have read the pre-order terms, including payment timing, cancellation and the expected activation date.
            </label>
            {preordered ? (
              <Link href="/products/cart" className={cn(btnPrimary, "mt-4 h-11 w-full")}><ShoppingCart className="size-4" aria-hidden /> Go to cart</Link>
            ) : (
              <button type="button" className={cn(btnPrimary, "mt-4 h-11 w-full")} disabled={!agreed} onClick={preorder}>
                <ShoppingCart className="size-4" aria-hidden /> Pre-order
              </button>
            )}
            <p className="m-0 mt-3 text-center text-xs text-muted-foreground">Prices exclude 5% VAT.</p>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

/* ---------------- DocFlow E-invoicing ---------------- */

export function EinvoicingPlans() {
  const org = useSelectedOrg();
  const cart = useCart();
  const selected = einvoicingPlan(cart.einvoicing?.plan);
  const pick = (id: string) => updateCart((c) => ({ ...c, einvoicing: c.einvoicing?.plan === id ? undefined : { plan: id } }));
  const fee = selected && selected.yearly > 0 ? EINVOICING_ONBOARDING_FEE : 0;

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: "DocFlow E-invoicing", href: "/products/e-invoicing" }, { label: "Choose a plan" }]} title="DocFlow E-invoicing: choose a plan" subtitle="Yearly plans by e-invoice credits. Existing plans and prices." steps={["Plan", "Cart", "Review and pay"]} current={0}>
      <Split
        main={
          <>
            <Panel title="Plans">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {EINVOICING_PLANS.map((p) => {
                  const on = selected?.id === p.id;
                  const free = p.yearly === 0;
                  return (
                    <article key={p.id} className={cn("flex flex-col rounded-2xl p-4", on ? "border-2 border-primary bg-info-soft" : "border border-border")}>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="m-0 text-base font-medium">{p.name}</h3>
                        {on && <Pill tone="success">In cart</Pill>}
                      </div>
                      <p className="m-0 mt-2 text-xs text-muted-foreground">AED <span className="text-2xl font-medium text-foreground">{num(p.yearly)}</span> / year</p>
                      <p className="m-0 mt-2 text-sm font-medium">{num(p.credits)} credits</p>
                      <p className="m-0 text-xs text-muted-foreground">{free ? "Start for free" : "+ 100 free credits"}</p>
                      <button type="button" aria-pressed={on} onClick={() => pick(p.id)} className={cn(on ? btnPrimary : btnOutline, "mt-4 w-full px-3")}>
                        {on ? (free ? "Redeemed" : "Added to cart") : free ? "Redeem" : "Add to cart"}
                      </button>
                    </article>
                  );
                })}
                <article className="flex flex-col rounded-2xl border border-border p-4">
                  <h3 className="m-0 text-base font-medium">Custom</h3>
                  <p className="m-0 mt-2 text-2xl font-medium leading-tight">Custom pricing</p>
                  <p className="m-0 mt-2 text-sm font-medium">Custom credits</p>
                  <p className="m-0 text-xs text-muted-foreground">Multi-entity, success team, API</p>
                  <a href="mailto:support@docflow.ae?subject=Custom%20DocFlow%20E-invoicing%20plan" className={cn(btnOutline, "mt-auto w-full px-3")}>Talk to us</a>
                </article>
              </div>
              <p className="m-0 mt-4 text-xs text-muted-foreground">All plans: send and receive via Peppol, 5 years storage, 12-month plan cycle. One credit for each e-invoice. Paid plans include 100 free credits.</p>
            </Panel>
            <Panel title="Fees and options">
              <div className="grid gap-3 sm:grid-cols-2">
                {EINVOICING_FEES.map((f) => (
                  <div key={f.name} className="rounded-xl border border-border p-4">
                    <div className="flex justify-between gap-3 text-sm">
                      <p className="m-0 font-medium">{f.name}</p>
                      <p className="m-0 font-medium">{f.price}</p>
                    </div>
                    <p className="m-0 mt-2 flex items-center gap-2 text-xs text-muted-foreground"><Pill tone={f.tone}>{f.tag}</Pill> {f.note}</p>
                  </div>
                ))}
              </div>
            </Panel>
          </>
        }
        aside={
          <Panel title="Your DocFlow E-invoicing" subtitle={`For ${org}`}>
            {selected ? (
              <div className="space-y-4">
                <SummaryLine name={`${selected.name} plan`} detail={`Yearly · ${num(selected.credits)} credits`} amount={`AED ${num(selected.yearly)}`} />
                {fee > 0 && <SummaryLine name="Onboarding fee" detail="One-time" amount={`AED ${fee}`} />}
              </div>
            ) : (
              <p className="m-0 text-sm text-muted-foreground">Add a plan to your cart.</p>
            )}
            <div className="mt-5"><TotalRow label="Total today" amount={`AED ${num((selected?.yearly ?? 0) + fee)}`} /></div>
            {selected ? (
              <Link href="/products/cart" className={cn(btnPrimary, "mt-5 h-11 w-full")}><ShoppingCart className="size-4" aria-hidden /> Go to cart</Link>
            ) : (
              <button type="button" disabled className={cn(btnPrimary, "mt-5 h-11 w-full")}><ShoppingCart className="size-4" aria-hidden /> Go to cart</button>
            )}
            <p className="m-0 mt-3 text-center text-xs text-muted-foreground">Prices exclude 5% VAT. After payment, complete onboarding before sending e-invoices.</p>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}
