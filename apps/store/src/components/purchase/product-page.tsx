"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowRight, Info, Minus, Plus, ShoppingCart } from "lucide-react";
import { cn } from "@docflow/ui";
import type { CatalogueExtra, CatalogueFamily, CatalogueProduct } from "@/lib/billing-api";
import { addToCart, cartEntryFor, removeFromCart, useCart, type CartEntry } from "@/lib/cart";
import { annualToggleLabel, findProduct, perLabel, planIdFor, priceFor, productHasYearly, useCatalogue, yearlyBadge, type Interval } from "@/lib/catalogue";
import { aed, unlockLabels } from "@/lib/format";
import { metaFor } from "@/lib/products";
import { useSelectedOrg } from "@/lib/orgs";
import { BigPrice, BillingToggle, btnOutline, btnPrimary, CheckList, InfoStrip, Panel, Pill, PurchaseFrame, Split, SummaryLine } from "./ui";

const MY_PRODUCTS = { label: "My Products", href: "/products" };

/** The price of an extra at one billing period, or null when it is not sold for that period. */
export const extraPrice = (e: CatalogueExtra, interval: Interval) => (interval === "year" ? e.priceYearly : e.priceMonthly);

export function QtyStepper({ value, onChange, min = 0, max = 50, label }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label: string }) {
  const btn = "grid size-9 place-items-center rounded-xl border border-border bg-white hover:bg-accent disabled:opacity-40";
  return (
    <div className="flex items-center gap-3">
      <button type="button" aria-label={`One fewer ${label}`} className={btn} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus className="size-4" aria-hidden /></button>
      <output aria-live="polite" className="w-6 text-center text-lg font-medium">{value}</output>
      <button type="button" aria-label={`One more ${label}`} className={btn} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus className="size-4" aria-hidden /></button>
    </div>
  );
}

function ProductState({ code, title, children }: { code: string; title: string; children: ReactNode }) {
  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: title }]} title={title} subtitle={metaFor(code).blurb || undefined}>
      {children}
    </PurchaseFrame>
  );
}

/** One product's plans, modules, add-ons and fees, all read from the Core catalogue. */
export function ProductPage({ code, fallbackName }: { code: string; fallbackName: string }) {
  const { status, catalogue, error, reload } = useCatalogue();
  const product = findProduct(catalogue, code);

  if (status === "loading" && !catalogue) {
    return <ProductState code={code} title={fallbackName}><p role="status" aria-busy="true" className="m-0 rounded-2xl border border-dashed border-border bg-muted/50 px-4 py-10 text-center text-sm text-muted-foreground">Loading plans…</p></ProductState>;
  }
  if (status === "error" && !catalogue) {
    return (
      <ProductState code={code} title={fallbackName}>
        <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive-soft px-4 py-8 text-center text-sm">
          <p className="m-0 font-medium text-destructive">We could not load the plans.</p>
          <p className="m-0 mt-1 text-xs text-muted-foreground">{error}</p>
          <button type="button" onClick={reload} className={cn(btnOutline, "mt-3")}>Try again</button>
        </div>
      </ProductState>
    );
  }
  if (!product || !product.onSale) {
    return (
      <ProductState code={code} title={product?.name ?? fallbackName}>
        <Panel title="Not on sale">
          <p className="m-0 mb-4 text-sm text-muted-foreground">{code === "suite"
            ? "Suite plans, including HR and Inventory modules, will be updated."
            : `${product?.name ?? fallbackName} has no plan on sale at the moment. Check again later, or talk to our team.`}</p>
          <div className="flex gap-3">
            <Link href="/products" className={btnPrimary}>Back to My Products</Link>
            {code === "einvoice"
              ? <a href="https://business.docflow.ae/Account/Login?ReturnUrl=%2F" target="_blank" rel="noopener noreferrer" className={btnOutline}>Talk to our team</a>
              : <a href="mailto:support@docflow.ae?subject=Product%20availability" className={btnOutline}>Talk to our team</a>}
          </div>
        </Panel>
      </ProductState>
    );
  }
  return <Configurator product={product} />;
}

function Configurator({ product }: { product: CatalogueProduct }) {
  const router = useRouter();
  const org = useSelectedOrg();
  const cart = useCart();
  const saved = cartEntryFor(cart, product.code);
  const canYear = productHasYearly(product);

  const [interval, setIntervalState] = useState<Interval>(saved?.interval === "year" && canYear ? "year" : "month");
  const [familyCode, setFamilyCode] = useState<string | null>(saved && product.plans.some((f) => f.familyCode === saved.familyCode) ? saved.familyCode : null);
  const [modules, setModules] = useState<string[]>(saved?.modules ?? []);
  const [addons, setAddons] = useState<Record<string, number>>(Object.fromEntries((saved?.addons ?? []).map((a) => [a.extraId, a.quantity])));
  const [fees, setFees] = useState<string[]>(saved?.fees ?? []);

  const family: CatalogueFamily | null = product.plans.find((f) => f.familyCode === familyCode) ?? null;
  const planId = family ? planIdFor(family, interval) : null;
  const meta = metaFor(product.code);

  const changeInterval = (next: Interval) => {
    setIntervalState(next);
    // A plan with no price for the new period cannot stay selected; paid extras without a price for it are dropped too.
    if (family && !planIdFor(family, next)) { setFamilyCode(null); setModules([]); setAddons({}); }
    else if (family) {
      setModules((m) => m.filter((id) => { const x = family.extras.find((e) => e.extraId === id); return x && extraPrice(x, next) !== null; }));
      setAddons((a) => Object.fromEntries(Object.entries(a).filter(([id]) => { const x = family.extras.find((e) => e.extraId === id); return x && extraPrice(x, next) !== null; })));
    }
  };
  const pick = (f: CatalogueFamily) => {
    if (f.familyCode === familyCode) return;
    setFamilyCode(f.familyCode); setModules([]); setAddons({});
  };

  const paidModules = family?.extras.filter((e) => e.kind === "module" && e.availability === "paid") ?? [];
  const includedModules = family?.extras.filter((e) => e.kind === "module" && e.availability === "included") ?? [];
  const paidAddons = family?.extras.filter((e) => e.kind === "addon" && e.availability === "paid") ?? [];
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  const entry: CartEntry | null = useMemo(() => (family && planId ? {
    productCode: product.code, familyCode: family.familyCode, interval, modules,
    addons: Object.entries(addons).filter(([, q]) => q > 0).map(([extraId, quantity]) => ({ extraId, quantity })), fees,
  } : null), [family, planId, product.code, interval, modules, addons, fees]);

  const submit = () => {
    if (!entry) return;
    addToCart(entry);
    router.push("/products/cart");
  };

  return (
    <PurchaseFrame crumbs={[MY_PRODUCTS, { label: product.name }]} title={product.name} subtitle={meta.blurb || "Choose a plan. Prices exclude VAT."}
      aside={saved ? <Pill tone="success">In cart</Pill> : <Pill>Not subscribed</Pill>}>
      <Split
        main={
          <>
            <Panel title="Plans" subtitle="Published by DocFlow. Prices exclude VAT." action={canYear ? <BillingToggle value={interval} onChange={changeInterval} annualLabel={annualToggleLabel(product)} /> : undefined}>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {product.plans.map((f) => {
                  const price = priceFor(f, interval);
                  const on = f.familyCode === familyCode;
                  const badge = yearlyBadge(f);
                  return (
                    <article key={f.familyCode} className={cn("flex flex-col rounded-2xl p-4", on ? "border-2 border-primary bg-info-soft" : "border border-border")}>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="m-0 text-base font-medium">{f.name}</h3>
                        {on && <Pill tone="success">Selected</Pill>}
                      </div>
                      {f.description && <p className="m-0 mt-1 text-xs text-muted-foreground">{f.description}</p>}
                      {price ? <BigPrice amount={price} per={perLabel(interval)} className="mt-2" /> : <p className="m-0 mt-2 text-xs text-muted-foreground">Not sold {interval === "year" ? "annually" : "monthly"}</p>}
                      {interval === "year" && price && (badge.saving || badge.monthsFree) && (
                        <p className="m-0 mt-1 text-xs font-medium text-success">{[badge.saving, badge.monthsFree].filter(Boolean).join(" · ")}</p>
                      )}
                      {f.maxUsers !== null && <p className="m-0 mt-2 text-xs text-muted-foreground">Up to {f.maxUsers} users</p>}
                      <button type="button" aria-pressed={on} disabled={!price} onClick={() => pick(f)} className={cn(on ? btnPrimary : btnOutline, "mt-4 w-full px-3")}>{on ? "Selected" : "Select"}</button>
                    </article>
                  );
                })}
              </div>
            </Panel>

            {family && includedModules.length > 0 && (
              <Panel title="Included in your plan" subtitle={`${family.name}. Included modules are never charged.`}>
                <CheckList items={includedModules.map((e) => <>{e.name}{e.description ? <span className="text-muted-foreground"> · {e.description}</span> : null}{unlockLabels(e.unlocks).length > 0 && <span className="block text-xs text-muted-foreground">{unlockLabels(e.unlocks).join(" · ")}</span>}</>)} />
              </Panel>
            )}

            {family && paidModules.length > 0 && (
              <Panel title="Modules" subtitle="Optional, paid. Priced for your billing period.">
                <ul className="m-0 list-none space-y-3 p-0">
                  {paidModules.map((e) => {
                    const price = extraPrice(e, interval);
                    return (
                      <li key={e.extraId} className="flex items-start justify-between gap-4 rounded-xl border border-border p-4">
                        <label className="flex min-w-0 flex-1 items-start gap-3 text-sm">
                          <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" disabled={price === null} checked={modules.includes(e.extraId)} onChange={() => setModules((m) => toggle(m, e.extraId))} />
                          <span>
                            <span className="block font-medium">{e.name}</span>
                            {e.description && <span className="block text-xs text-muted-foreground">{e.description}</span>}
                            {unlockLabels(e.unlocks).length > 0 && <CheckList className="mt-2 space-y-1 text-xs" items={unlockLabels(e.unlocks)} />}
                          </span>
                        </label>
                        <p className="m-0 shrink-0 text-sm font-medium">{price ? `${aed(price)} / ${perLabel(interval)}` : "Not sold for this period"}</p>
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            )}

            {family && paidAddons.length > 0 && (
              <Panel title="Add-ons" subtitle="Extra capacity, charged with your plan.">
                <ul className="m-0 list-none space-y-3 p-0">
                  {paidAddons.map((e) => {
                    const price = extraPrice(e, interval);
                    return (
                      <li key={e.extraId} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border p-4">
                        <div className="min-w-0 flex-1">
                          <p className="m-0 text-sm font-medium">{e.name}</p>
                          <p className="m-0 text-xs text-muted-foreground">{[e.description, price ? `${aed(price)} / ${perLabel(interval)}${e.unit ? ` per ${e.unit}` : " each"}` : "Not sold for this period"].filter(Boolean).join(" · ")}</p>
                        </div>
                        {price && <QtyStepper label={e.name} value={addons[e.extraId] ?? 0} max={e.maxQuantity ?? 50} onChange={(n) => setAddons((a) => ({ ...a, [e.extraId]: n }))} />}
                      </li>
                    );
                  })}
                </ul>
              </Panel>
            )}

            {family && product.oneTimeFees.length > 0 && (
              <Panel title="One-time fees" subtitle="Charged once, on your first invoice.">
                <ul className="m-0 list-none space-y-3 p-0">
                  {product.oneTimeFees.map((f) => (
                    <li key={f.extraId} className="flex items-start justify-between gap-4 rounded-xl border border-border p-4">
                      <label className="flex items-start gap-3 text-sm">
                        <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-primary" checked={fees.includes(f.extraId)} onChange={() => setFees((x) => toggle(x, f.extraId))} />
                        <span className="font-medium">{f.name}</span>
                      </label>
                      <p className="m-0 shrink-0 text-sm font-medium">{aed(f.price)}</p>
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </>
        }
        aside={
          <Panel title={`Your ${product.name}`} subtitle={org ? `For ${org}` : undefined}>
            {family && planId ? (
              <div className="space-y-4">
                <SummaryLine name={family.name} detail={interval === "year" ? "Annual" : "Monthly"} amount={aed(priceFor(family, interval))} />
                {includedModules.map((e) => <SummaryLine key={e.extraId} name={e.name} detail="Included" amount={<span className="text-success">AED 0</span>} />)}
                {paidModules.filter((e) => modules.includes(e.extraId)).map((e) => <SummaryLine key={e.extraId} name={e.name} detail="Module" amount={aed(extraPrice(e, interval))} />)}
                {paidAddons.filter((e) => (addons[e.extraId] ?? 0) > 0).map((e) => <SummaryLine key={e.extraId} name={`${e.name} × ${addons[e.extraId]}`} detail="Add-on" amount={aed(extraPrice(e, interval))} />)}
                {product.oneTimeFees.filter((f) => fees.includes(f.extraId)).map((f) => <SummaryLine key={f.extraId} name={f.name} detail="One-time" amount={aed(f.price)} />)}
              </div>
            ) : (
              <p className="m-0 text-sm text-muted-foreground">Select a plan to continue.</p>
            )}
            <InfoStrip icon={<Info />} className="mt-4 text-xs">Listed prices exclude VAT. Discounts, VAT and the total due today are calculated by DocFlow in your cart.</InfoStrip>
            <button type="button" className={cn(btnPrimary, "mt-4 h-11 w-full")} disabled={!entry} onClick={submit}>
              <ShoppingCart className="size-4" aria-hidden /> {saved ? "Update cart" : "Add to cart"}
            </button>
            {saved && (
              <>
                <Link href="/products/cart" className={cn(btnOutline, "mt-3 h-11 w-full")}>Go to cart <ArrowRight className="size-4" aria-hidden /></Link>
                <button type="button" className="mt-3 w-full bg-transparent text-xs text-muted-foreground underline underline-offset-2 hover:text-destructive" onClick={() => removeFromCart(product.code)}>Remove from cart</button>
              </>
            )}
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}
