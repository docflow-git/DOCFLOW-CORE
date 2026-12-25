"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, CalendarClock, CreditCard, FileText, Gift, Layers, Receipt } from "lucide-react";
import { cn } from "@docflow/ui";
import { aed, dateLabel } from "@/lib/format";
import { getKeycloak } from "@/lib/keycloak";
import { hasAccess, intervalLabel, invoicePill, isLive, nextRenewal, safeUrl, subscriptionPill, useInvoices, useSubscriptions, useWallet } from "@/lib/billing-data";
import { DataState } from "./data-state";
import { DashboardShell } from "./dashboard-shell";

const QUICK_LINKS = [
  { label: "Subscriptions", help: "Plans, renewals and payment", href: "/subscriptions", icon: CreditCard },
  { label: "Transaction history", help: "Invoices and receipts", href: "/transaction-history", icon: Receipt },
  { label: "Refer and earn", help: "Get credits for friends", href: "/refer-and-earn", icon: Gift },
];

const card = "rounded-2xl border border-border bg-white";

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className={cn(card, "p-6")}>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="m-0 text-lg font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const linkClass = "inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline";

export function Dashboard() {
  const t = getKeycloak().tokenParsed as { given_name?: string; name?: string; preferred_username?: string } | undefined;
  const name = t?.given_name ?? t?.name ?? t?.preferred_username ?? "there";
  const subs = useSubscriptions();
  const invoices = useInvoices();
  const wallet = useWallet();
  const live = subs.status === "ready" ? subs.data.filter(isLive) : [];
  const next = subs.status === "ready" ? nextRenewal(subs.data) : null;
  const dash = (ok: boolean, v: string) => (ok ? v : "…");
  const stats = [
    { label: "Active subscriptions", value: dash(subs.status === "ready", String(subs.status === "ready" ? subs.data.filter((x) => x.status === "active").length : 0)), hint: subs.status === "error" ? "Could not be loaded" : "Of the selected organisation", icon: Layers },
    { label: "Next renewal", value: subs.status === "ready" ? (next ? dateLabel(next.currentPeriodEnd) : "None") : "…", hint: next ? `${next.productName}, ${aed(next.priceAmount, true)} + VAT` : "No upcoming renewal", icon: CalendarClock },
    { label: "Wallet credit", value: wallet.status === "ready" ? aed(wallet.data.available, true) : wallet.status === "error" ? "Not available" : "…", hint: "Used first at checkout", icon: Gift },
  ];

  return (
    <DashboardShell>
          <div className="rounded-3xl bg-brand-gradient p-8 text-white">
            <p className="m-0 text-sm opacity-80">Customer dashboard</p>
            <h1 className="m-0 mt-1 text-3xl font-semibold">Welcome back, {name}</h1>
            <p className="m-0 mt-2 max-w-xl text-sm opacity-90">
              Your subscriptions, payments and renewals in one place.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {stats.map(({ label, value, hint, icon: Icon }) => (
              <div key={label} className={cn(card, "p-5")}>
                <span className="grid size-10 place-items-center rounded-xl bg-accent text-primary">
                  <Icon className="size-5" aria-hidden />
                </span>
                <p className="m-0 mt-4 text-sm text-muted-foreground">{label}</p>
                <p className="m-0 mt-1 text-2xl font-semibold">{value}</p>
                <p className="m-0 mt-1 text-xs text-muted-foreground">{hint}</p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Section title="My subscriptions" action={<Link href="/subscriptions" className={linkClass}>Manage <ArrowRight className="size-4" aria-hidden /></Link>}>
                <DataState state={subs} label="your subscriptions" isEmpty={() => live.length === 0} empty={<>No subscriptions yet. <Link href="/products" className="font-medium text-primary underline">Browse products</Link></>}>
                  {() => (
                    <ul className="m-0 list-none divide-y divide-border p-0">
                      {live.slice(0, 5).map((s) => {
                        const pill = subscriptionPill(s);
                        const appUrl = hasAccess(s) ? safeUrl(s.productUrl) : null;
                        return (
                          <li key={s.id} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
                            <span className="grid size-11 place-items-center rounded-xl bg-brand-gradient text-base font-semibold text-white">{s.productName[0]}</span>
                            <div className="min-w-0 flex-1">
                              <p className="m-0 font-semibold">{s.productName}</p>
                              <p className="m-0 text-sm text-muted-foreground">{s.planName} · {intervalLabel(s.billingInterval)}</p>
                              {appUrl && (
                                <a href={appUrl} className={cn(linkClass, "mt-1")}>
                                  Go to {s.productName.replace(/^DocFlow\s+/i, "")} dashboard <ArrowRight className="size-4" aria-hidden />
                                </a>
                              )}
                            </div>
                            <div className="text-right">
                              <p className="m-0 font-semibold">{aed(s.priceAmount, true)}<span className="text-xs font-normal text-muted-foreground"> / {s.billingInterval}</span></p>
                              <p className="m-0 text-xs text-muted-foreground">{s.currentPeriodEnd ? `${s.cancelAtPeriodEnd ? "Ends" : "Renews"} ${dateLabel(s.currentPeriodEnd)}` : "No renewal date"}</p>
                            </div>
                            <span className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-primary">{pill.label}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </DataState>
              </Section>

              <Section title="Recent payments" action={<Link href="/transaction-history" className={linkClass}>View all <ArrowRight className="size-4" aria-hidden /></Link>}>
                <DataState state={invoices} label="your payments" isEmpty={(d) => d.length === 0} empty="No payments yet.">
                  {(rows) => (
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-left text-sm">
                        <thead>
                          <tr className="border-b border-border text-muted-foreground">
                            {["Invoice", "Date", "Item", "Amount", "Status"].map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}
                          </tr>
                        </thead>
                        <tbody>
                          {rows.slice(0, 5).map((r) => {
                            const url = safeUrl(r.hostedInvoiceUrl);
                            return (
                              <tr key={r.id} className="border-b border-border last:border-0">
                                <td className="py-3 pr-4"><span className="inline-flex items-center gap-2"><FileText className="size-4 text-muted-foreground" aria-hidden />{url ? <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{r.invoiceNumber ?? "Invoice"}</a> : r.invoiceNumber ?? "Invoice"}</span></td>
                                <td className="py-3 pr-4">{dateLabel(r.issuedAt)}</td>
                                <td className="py-3 pr-4">{r.planName ?? r.productCode ?? "-"}</td>
                                <td className="py-3 pr-4 font-medium">{aed(r.amountDue, true)}</td>
                                <td className="py-3"><span className="rounded-full bg-accent px-3 py-1 text-xs font-medium text-primary">{invoicePill(r.status).label}</span></td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </DataState>
              </Section>
            </div>

            <div className="space-y-6">
              <Section title="Quick links">
                <ul className="m-0 list-none space-y-2 p-0">
                  {QUICK_LINKS.map(({ label, help, href, icon: Icon }) => (
                    <li key={href}>
                      <Link href={href} className="flex items-center gap-3 rounded-xl p-3 transition-colors hover:bg-accent">
                        <span className="grid size-10 place-items-center rounded-xl bg-accent text-primary"><Icon className="size-5" aria-hidden /></span>
                        <span className="flex-1">
                          <span className="block text-sm font-medium">{label}</span>
                          <span className="block text-xs text-muted-foreground">{help}</span>
                        </span>
                        <ArrowRight className="size-4 text-muted-foreground" aria-hidden />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Section>

              <div className={cn(card, "bg-accent/40 p-6")}>
                <h2 className="m-0 text-lg font-semibold">Need help?</h2>
                <p className="m-0 mt-2 text-sm text-muted-foreground">Our team can help with billing, renewals and plan changes.</p>
                <a href="mailto:support@docflow.ae" className={cn(linkClass, "mt-3")}>Write to us <ArrowRight className="size-4" aria-hidden /></a>
              </div>
            </div>
          </div>
    </DashboardShell>
  );
}
