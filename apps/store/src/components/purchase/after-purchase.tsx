"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertTriangle, Plus, ShieldCheck } from "lucide-react";
import { cn } from "@docflow/ui";
import { aed, dateLabel } from "@/lib/format";
import { getMembers, type Seat } from "@/lib/members";
import { useCurrentOrg, useSelectedOrg } from "@/lib/orgs";
import { intervalLabel, isLive, nextRenewal, subscriptionPill, useSubscriptions, useWallet } from "@/lib/billing-data";
import { getManageDashboard, type ManagedSubscription, type SubscriptionRow } from "@/lib/billing-api";
import { DashboardShell } from "../dashboard-shell";
import { DataState, NotAvailable } from "../data-state";
import { SubscriptionActions } from "./subscription-actions";
import { btnOutline, btnPrimary, InfoStrip, Panel, Pill, PurchaseFrame, Split } from "./ui";

/* Screens after the purchase. Everything is read from Core for the selected organisation; where Core has no data yet the screen says so. */

/** The live subscription of one product of the selected organisation (the newest live one), with its own loading/error state. */
function useProductSubscription(code: string) {
  const state = useSubscriptions();
  const row = state.status === "ready" ? state.data.find((s) => s.productCode === code && isLive(s)) ?? null : null;
  return { state, row };
}

/* ---------- KYB usage and subscription ---------- */

export function KybUsage() {
  const org = useSelectedOrg();
  const { state, row } = useProductSubscription("kyb");
  return (
    <PurchaseFrame
      crumbs={[{ label: "Subscriptions", href: "/subscriptions" }, { label: "DocFlow KYB" }, { label: "Usage and subscription" }]}
      title="KYB usage and subscription"
      subtitle={`Subscription for ${org}.`}
      aside={row ? <Pill tone={subscriptionPill(row).tone}>{subscriptionPill(row).label}</Pill> : undefined}
    >
      <Split
        main={
          <Panel title="Subscription">
            <DataState state={state} label="your KYB subscription" isEmpty={() => !row} empty={<>Your organisation has no KYB subscription. <Link href="/products/kyb" className="font-medium text-primary underline">See KYB plans</Link></>}>
              {() => row && (
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-10 gap-y-2 text-sm">
                  {[
                    ["Plan", row.planName],
                    ["Billing", `${intervalLabel(row.billingInterval)}, ${aed(row.priceAmount, true)} + VAT`],
                    ["Current period ends", dateLabel(row.currentPeriodEnd)],
                    ["Renewal", row.cancelAtPeriodEnd ? "Cancels at period end" : "Renews automatically"],
                  ].map(([k, v]) => (
                    <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="m-0 font-medium">{v}</dd></div>
                  ))}
                </dl>
              )}
            </DataState>
            <div className="mt-5">
              <NotAvailable>Usage meters (records, storage and users) are not available here yet.</NotAvailable>
            </div>
          </Panel>
        }
        aside={
          <Panel title="Plans and add-ons" subtitle="From the live catalogue">
            <p className="m-0 text-sm text-muted-foreground">Add-ons and plan changes are priced by DocFlow at checkout, including VAT and any pro-rata amount.</p>
            <Link href="/products/kyb" className={cn(btnPrimary, "mt-4 h-11 w-full")}>See KYB plans and add-ons</Link>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

/* ---------- Complete onboarding (E-invoicing) ---------- */

const ONBOARDING = [
  { title: "Confirm company details", text: "Company name and TRN, from your billing details." },
  { title: "Upload company documents", text: "Trade licence and TRN certificate." },
  { title: "Choose how you send e-invoices", text: "Use the DocFlow web portal, or connect your ERP or accounting system by API." },
  { title: "Peppol registration", text: "DocFlow registers your organization on the Peppol network. We email you when it is done." },
  { title: "Send a test e-invoice and go live", text: "Send one test e-invoice. When it is delivered, e-invoicing goes live." },
];

export function EinvoiceOnboarding() {
  const org = useSelectedOrg();
  const { state, row } = useProductSubscription("einvoice");
  return (
    <PurchaseFrame
      crumbs={[{ label: "My Products", href: "/products" }, { label: "DocFlow E-invoicing", href: "/products/einvoice" }, { label: "Complete onboarding" }]}
      title="Complete onboarding for DocFlow E-invoicing"
      subtitle="A few steps before your organization can send and receive e-invoices."
    >
      <Split
        main={
          <section className="rounded-2xl border border-border bg-white p-6">
            <InfoStrip icon={<AlertTriangle />} tone="warning" className="mb-4 text-xs">Our onboarding team guides you through these steps. Live progress is not shown here yet.</InfoStrip>
            <ol className="m-0 list-none space-y-3 p-0">
              {ONBOARDING.map((s, i) => (
                <li key={s.title} className="rounded-2xl border border-border p-4">
                  <div className="flex items-start gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full border border-input text-xs font-medium text-muted-foreground" aria-hidden>{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="m-0 font-medium">{s.title}</p>
                      <p className="m-0 text-xs text-muted-foreground">{s.text}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        }
        aside={
          <Panel title="Your E-invoicing" subtitle={org}>
            <DataState state={state} label="your e-invoicing subscription" isEmpty={() => !row} empty={<>No e-invoicing subscription yet. <Link href="/products/einvoice" className="font-medium text-primary underline">See plans</Link></>}>
              {() => row && (
                <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm">
                  {[["Plan", `${row.planName}, ${intervalLabel(row.billingInterval).toLowerCase()}`], ["Subscription", subscriptionPill(row).label], ["Period ends", dateLabel(row.currentPeriodEnd)]].map(([k, v]) => (
                    <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="m-0 font-medium">{v}</dd></div>
                  ))}
                </dl>
              )}
            </DataState>
            <a href="mailto:support@docflow.ae?subject=E-invoicing%20onboarding" className={cn(btnOutline, "mt-4 h-11 w-full")}>Talk to our onboarding team</a>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

/* ---------- Subscriptions and renewals ---------- */

/** Seat use per product of the selected organisation, from Core. null while loading or when it could not be read. */
function useSeats(): Record<string, Seat> | null {
  const current = useCurrentOrg();
  const [seats, setSeats] = useState<Record<string, Seat> | null>(null);
  useEffect(() => {
    setSeats(null);
    if (!current) return;
    let alive = true;
    getMembers(current.id)
      .then((r) => alive && setSeats(Object.fromEntries(r.seats.map((s) => [s.product, s]))))
      .catch(() => alive && setSeats({}));
    return () => { alive = false; };
  }, [current?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return seats;
}

/** "used / included seats", e.g. "4 / 5 seats" or "7 seats · unlimited"; "—" when the product has no live subscription. */
export function seatCell(seat: Seat | undefined): string {
  if (!seat || !seat.live) return "—";
  return seat.limit === null ? `${seat.used} seat${seat.used === 1 ? "" : "s"} · unlimited` : `${seat.used} / ${seat.limit} seats`;
}

/** Product screens shown next to the plan actions. (Plan changes and cancellation come from Core; "Add capacity" is for credit products only.) */
const PRODUCT_LINKS: Record<string, { label: string; href: string }> = {
  einvoice: { label: "Onboarding", href: "/products/einvoice/onboarding" },
};

/** Upgrade / downgrade / cancel options per subscription id, from Core's "Manage subscriptions". Owner only: for anyone else it stays empty and the table shows links only. */
function useManaged(reloadKey: number): Record<string, ManagedSubscription> {
  const current = useCurrentOrg();
  const [managed, setManaged] = useState<Record<string, ManagedSubscription>>({});
  useEffect(() => {
    if (!current) return;
    let alive = true;
    getManageDashboard(current.id)
      .then((d) => alive && setManaged(Object.fromEntries(d.subscriptions.map((x) => [x.id, x]))))
      .catch(() => alive && setManaged({}));
    return () => { alive = false; };
  }, [current?.id, reloadKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return managed;
}

function Summary({ rows }: { rows: SubscriptionRow[] }) {
  const wallet = useWallet();
  const live = rows.filter(isLive);
  const next = nextRenewal(rows);
  const cards: [string, string, string][] = [
    ["Live subscriptions", String(live.length), `${rows.filter((r) => r.status === "active").length} active`],
    ["Next renewal", next ? dateLabel(next.currentPeriodEnd) : "None", next ? `${next.productName}, ${aed(next.priceAmount, true)} + VAT` : "No upcoming renewal"],
    ["Wallet credit", wallet.status === "ready" ? aed(wallet.data.available, true) : wallet.status === "error" ? "Not available" : "…", "Used first at checkout"],
    ["Payment method", "Managed by Stripe", "Your saved card is not shown here"],
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(([label, value, note]) => (
        <div key={label} className="rounded-2xl border border-border bg-white p-4">
          <p className="m-0 text-xs text-muted-foreground">{label}</p>
          <p className="m-0 mt-1 text-xl font-medium">{value}</p>
          <p className="m-0 mt-1 text-xs text-muted-foreground">{note}</p>
        </div>
      ))}
    </div>
  );
}

export function SubscriptionsRenewals() {
  const org = useSelectedOrg();
  const current = useCurrentOrg();
  const seats = useSeats();
  const state = useSubscriptions();
  const [changed, setChanged] = useState(0);
  const managed = useManaged(changed);
  const onChanged = () => { setChanged((n) => n + 1); state.reload(); };

  return (
    <DashboardShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 text-2xl font-medium sm:text-3xl">Subscriptions and renewals</h1>
          <p className="m-0 mt-1 text-sm text-muted-foreground">Manage all commercial activity for {org} in My DocFlow.</p>
        </div>
        <Link href="/products" className={btnPrimary}><Plus className="size-4" aria-hidden /> Add a product</Link>
      </div>

      <DataState state={state} label="your subscriptions" isEmpty={(d) => d.length === 0} empty={<>You have no subscriptions yet. <Link href="/products" className="font-medium text-primary underline">Browse products</Link></>}>
        {(rows) => (
          <>
            <Summary rows={rows} />
            <div className="overflow-x-auto rounded-2xl border border-border bg-white">
              <table className="w-full min-w-[860px] border-collapse text-sm">
                <thead>
                  <tr className="bg-muted text-left text-xs text-muted-foreground">
                    {["Product", "Plan", "Status", "Billing", "Seats", "Next payment", "Action"].map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => {
                    const pill = subscriptionPill(s);
                    const link = PRODUCT_LINKS[s.productCode];
                    return (
                      <tr key={s.id} className="border-t border-border">
                        <td className="px-4 py-3 font-medium">{s.productName}</td>
                        <td className="px-4 py-3">{s.planName}</td>
                        <td className="px-4 py-3"><Pill tone={pill.tone}>{pill.label}</Pill></td>
                        <td className="px-4 py-3">{intervalLabel(s.billingInterval)}, {aed(s.priceAmount, true)}</td>
                        <td className="whitespace-nowrap px-4 py-3" data-seats={s.productCode}>{seats ? seatCell(seats[s.productCode]) : "…"}</td>
                        <td className="px-4 py-3">{isLive(s) && s.currentPeriodEnd ? (s.cancelAtPeriodEnd ? `Ends ${dateLabel(s.currentPeriodEnd)}` : dateLabel(s.currentPeriodEnd)) : "—"}</td>
                        <td className="px-4 py-3">
                          {isLive(s) && managed[s.id] && current ? (
                            <div className="flex flex-col gap-1.5">
                              <SubscriptionActions sub={managed[s.id]} orgId={current.id} onChanged={onChanged} />
                              {link && <Link href={link.href} className="text-xs font-medium text-primary underline">{link.label}</Link>}
                            </div>
                          ) : link && isLive(s) ? <Link href={link.href} className={cn(btnOutline, "h-8 rounded-full px-3 text-xs")}>{link.label}</Link> : <Link href={`/products/${s.productCode}`} className={cn(btnOutline, "h-8 rounded-full px-3 text-xs")}>{isLive(s) ? "View" : "Renew"}</Link>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </DataState>

      <InfoStrip icon={<ShieldCheck />}>Upgrades, renewals, added modules and expiry are handled here. Each product keeps its own data environment.</InfoStrip>
    </DashboardShell>
  );
}
