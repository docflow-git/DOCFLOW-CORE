"use client";

import { ExternalLink } from "lucide-react";
import { cn } from "@docflow/ui";
import { DashboardPage } from "./dashboard-page";

/* UI only: sample data until Core has customer endpoints for subscriptions, products and organisations. */
const SUBSCRIPTIONS = [
  { name: "Workspace", plan: "Standard, monthly", org: "Sample Trading L.L.C", price: "AED 150", renews: "13 Jan 2027", status: "Active", ok: true },
  { name: "KYB", plan: "Starter, monthly", org: "Sample Trading L.L.C", price: "AED 99", renews: "02 Jan 2027", status: "Trial ends in 5 days", ok: false },
];
const ORGANISATIONS = [
  { name: "Sample Trading L.L.C", product: "Workspace", trn: "100000000000003", role: "Owner" },
  { name: "Sample Trading L.L.C", product: "KYB", trn: "100000000000003", role: "Owner" },
];

const badge = (ok: boolean) => cn("rounded-full px-3 py-1 text-xs font-medium", ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700");
const outlineBtn = "inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-[13px] font-medium hover:bg-accent";

export function SubscriptionsList() {
  return (
    <ul className="m-0 list-none divide-y divide-border p-0">
      {SUBSCRIPTIONS.map((s) => (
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
          <span className={badge(s.ok)}>{s.status}</span>
          <button type="button" className={outlineBtn}>Change plan</button>
        </li>
      ))}
    </ul>
  );
}

export function ProductsPage() {
  return (
    <DashboardPage title="My Products">
      <div className="grid gap-4 sm:grid-cols-2">
        {SUBSCRIPTIONS.map((s) => (
          <div key={s.name} className="rounded-2xl border border-border p-5">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-brand-gradient text-base font-semibold text-white">{s.name[0]}</span>
              <div className="flex-1">
                <p className="m-0 font-semibold">{s.name}</p>
                <p className="m-0 text-sm text-muted-foreground">{s.plan}</p>
              </div>
              <span className={badge(s.ok)}>{s.status}</span>
            </div>
            <p className="m-0 mt-4 text-sm text-muted-foreground">Organisation: {s.org}</p>
            <button type="button" className={cn(outlineBtn, "mt-4")}>Open {s.name} <ExternalLink className="size-3.5" aria-hidden /></button>
          </div>
        ))}
      </div>
    </DashboardPage>
  );
}

export function OrganizationsPage() {
  return (
    <DashboardPage title="My Organizations">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              {["Organisation", "Product", "TRN", "Your role"].map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {ORGANISATIONS.map((o) => (
              <tr key={o.product} className="border-b border-border last:border-0">
                <td className="py-3 pr-4 font-medium">{o.name}</td>
                <td className="py-3 pr-4">{o.product}</td>
                <td className="py-3 pr-4">{o.trn}</td>
                <td className="py-3">{o.role}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardPage>
  );
}
