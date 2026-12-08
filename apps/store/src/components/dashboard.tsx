"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, CalendarClock, CreditCard, FileText, Gift, Layers, Receipt, Wallet } from "lucide-react";
import { cn } from "@docflow/ui";
import { getKeycloak } from "@/lib/keycloak";
import { DashboardShell } from "./dashboard-shell";

/* UI only: everything below is sample data until Core has customer endpoints for subscriptions, invoices and credits. */
const SAMPLE_STATS = [
  { label: "Active subscriptions", value: "2", hint: "1 Workspace, 1 KYB", icon: Layers },
  { label: "Next renewal", value: "13 Jan 2027", hint: "Workspace, AED 150", icon: CalendarClock },
  { label: "Spent this year", value: "AED 1,950", hint: "Excluding tax", icon: Wallet },
  { label: "Credits", value: "AED 0", hint: "Refer a friend to earn", icon: Gift },
];

const SAMPLE_SUBSCRIPTIONS = [
  { name: "Workspace", plan: "Standard, monthly", org: "Sample Trading L.L.C", price: "AED 150", renews: "13 Jan 2027", status: "Active", tone: "ok" },
  { name: "KYB", plan: "Starter, monthly", org: "Sample Trading L.L.C", price: "AED 99", renews: "02 Jan 2027", status: "Trial ends in 5 days", tone: "warn" },
] as const;

const SAMPLE_TRANSACTIONS = [
  { id: "INV-0042", date: "13 Dec 2026", item: "Workspace Standard", amount: "AED 150", status: "Paid" },
  { id: "INV-0037", date: "13 Nov 2026", item: "Workspace Standard", amount: "AED 150", status: "Paid" },
  { id: "INV-0031", date: "13 Oct 2026", item: "Workspace Standard", amount: "AED 150", status: "Paid" },
];

const QUICK_LINKS = [
  { label: "Payment method", help: "Card ending 4242", href: "/subscriptions", icon: CreditCard },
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

  return (
    <DashboardShell>
          <div className="rounded-3xl bg-brand-gradient p-8 text-white">
            <p className="m-0 text-sm opacity-80">Customer dashboard</p>
            <h1 className="m-0 mt-1 text-3xl font-semibold">Welcome back, {name}</h1>
            <p className="m-0 mt-2 max-w-xl text-sm opacity-90">
              Your subscriptions, payments and renewals in one place.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SAMPLE_STATS.map(({ label, value, hint, icon: Icon }) => (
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
                <ul className="m-0 list-none divide-y divide-border p-0">
                  {SAMPLE_SUBSCRIPTIONS.map((s) => (
                    <li key={s.name} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
                      <span className="grid size-11 place-items-center rounded-xl bg-brand-gradient text-base font-semibold text-white">{s.name[0]}</span>
                      <div className="min-w-0 flex-1">
                        <p className="m-0 font-semibold">{s.name}</p>
                        <p className="m-0 text-sm text-muted-foreground">{s.plan} · {s.org}</p>
                      </div>
                      <div className="text-right">
                        <p className="m-0 font-semibold">{s.price}<span className="text-xs font-normal text-muted-foreground"> / month</span></p>
                        <p className="m-0 text-xs text-muted-foreground">Renews {s.renews}</p>
                      </div>
                      <span className={cn("rounded-full px-3 py-1 text-xs font-medium", s.tone === "ok" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
                        {s.status}
                      </span>
                    </li>
                  ))}
                </ul>
              </Section>

              <Section title="Recent payments" action={<Link href="/transaction-history" className={linkClass}>View all <ArrowRight className="size-4" aria-hidden /></Link>}>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-border text-muted-foreground">
                        {["Invoice", "Date", "Item", "Amount", "Status"].map((h) => (
                          <th key={h} className="py-2 pr-4 font-medium">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {SAMPLE_TRANSACTIONS.map((r) => (
                        <tr key={r.id} className="border-b border-border last:border-0">
                          <td className="py-3 pr-4"><span className="inline-flex items-center gap-2"><FileText className="size-4 text-muted-foreground" aria-hidden />{r.id}</span></td>
                          <td className="py-3 pr-4">{r.date}</td>
                          <td className="py-3 pr-4">{r.item}</td>
                          <td className="py-3 pr-4 font-medium">{r.amount}</td>
                          <td className="py-3"><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">{r.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
