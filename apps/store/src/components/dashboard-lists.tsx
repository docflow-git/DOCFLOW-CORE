"use client";

import { useEffect, useState } from "react";
import { cn } from "@docflow/ui";
import { listMyOrganisations, setDefaultOrganisation, type AccessStatus, type MyOrganisation } from "@/lib/account";
import { aed, dateLabel } from "@/lib/format";
import { intervalLabel, subscriptionPill, useSubscriptions } from "@/lib/billing-data";
import { DashboardPage } from "./dashboard-page";
import { DataState } from "./data-state";

const badge = (ok: boolean) => cn("rounded-full px-3 py-1 text-xs font-medium", ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700");
const outlineBtn = "inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-[13px] font-medium hover:bg-accent";

/** The selected organisation's subscriptions, live from Core. */
export function SubscriptionsList() {
  const state = useSubscriptions();
  return (
    <DataState state={state} label="your subscriptions" isEmpty={(d) => d.length === 0} empty={<>No subscriptions yet. <a href="/products" className="font-medium text-primary underline">Browse products</a></>}>
      {(rows) => (
        <ul className="m-0 list-none divide-y divide-border p-0">
          {rows.map((s) => {
            const pill = subscriptionPill(s);
            return (
              <li key={s.id} className="flex flex-wrap items-center gap-4 py-4 first:pt-0 last:pb-0">
                <span className="grid size-11 place-items-center rounded-xl bg-brand-gradient text-base font-semibold text-white">{s.productName[0]}</span>
                <div className="min-w-0 flex-1">
                  <p className="m-0 font-semibold">{s.productName}</p>
                  <p className="m-0 text-sm text-muted-foreground">{s.planName} · {intervalLabel(s.billingInterval)}</p>
                </div>
                <div className="text-right">
                  <p className="m-0 font-semibold">{aed(s.priceAmount, true)}<span className="text-xs font-normal text-muted-foreground"> / {s.billingInterval}</span></p>
                  <p className="m-0 text-xs text-muted-foreground">{s.currentPeriodEnd ? `${s.cancelAtPeriodEnd ? "Ends" : "Renews"} ${dateLabel(s.currentPeriodEnd)}` : "No renewal date"}</p>
                </div>
                <span className={badge(pill.tone === "success" || pill.tone === "info")}>{pill.label}</span>
              </li>
            );
          })}
        </ul>
      )}
    </DataState>
  );
}

const STATUS_TEXT: Record<AccessStatus, string> = { active: "Active", trialing: "Trial", pending: "Payment needed", expired: "Expired", none: "Not started" };

/** My Organizations: every organisation the user owns (shared by all products), with each product's status and the default. */
export function OrganizationsPage() {
  const [orgs, setOrgs] = useState<MyOrganisation[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    listMyOrganisations().then(setOrgs, (e: Error) => setError(e.message));
  }, []);

  const makeDefault = async (id: string) => {
    setSaving(id);
    setError(null);
    try {
      const { defaultOrganisationId } = await setDefaultOrganisation(id);
      setOrgs((list) => list?.map((o) => ({ ...o, isDefault: o.id === defaultOrganisationId })) ?? list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not set the default organisation");
    } finally {
      setSaving(null);
    }
  };

  return (
    <DashboardPage title="My Organizations">
      {error && <p role="alert" className="m-0 mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {!orgs ? (
        !error && <p className="m-0 text-sm text-muted-foreground">Loading…</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                {["Organisation", "Products", ""].map((h, i) => <th key={i} className="py-2 pr-4 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {orgs.map((o) => (
                <tr key={o.id} className="border-b border-border last:border-0">
                  <td className="py-3 pr-4">
                    <p className="m-0 font-medium">{o.name}</p>
                    <p className="m-0 font-mono text-xs text-muted-foreground">{o.publicCode}</p>
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex flex-wrap gap-1.5">
                      {o.products.length === 0 && <span className="text-muted-foreground">No products yet</span>}
                      {o.products.map((p) => (
                        <span key={p.code} className={badge(p.status === "active" || p.status === "trialing")}>{p.name} · {STATUS_TEXT[p.status]}</span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 text-right">
                    {o.isDefault ? (
                      <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700">Default</span>
                    ) : (
                      <button type="button" className={outlineBtn} disabled={saving !== null} onClick={() => makeDefault(o.id)}>
                        {saving === o.id ? "Saving…" : "Set as default"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <a href="/organisations/new" className={cn(outlineBtn, "mt-6")}>Create organisation</a>
    </DashboardPage>
  );
}
