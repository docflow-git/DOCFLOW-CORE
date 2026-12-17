"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { AlertTriangle, Check, Plus, ShieldCheck } from "lucide-react";
import { cn } from "@docflow/ui";
import { aed, KYB_ADDON, num, VAT_RATE } from "@/lib/cart";
import { getMembers, type Seat } from "@/lib/members";
import { useCurrentOrg, useSelectedOrg } from "@/lib/orgs";
import { DashboardShell } from "../dashboard-shell";
import { Stepper } from "./product-flows";
import { btnOutline, btnPrimary, CheckList, InfoStrip, Panel, Pill, PurchaseFrame, Split, textLink, type PillTone } from "./ui";

/* Screens after the purchase. UI only: the usage, dates and subscriptions are the design's sample data. */

/* ---------- KYB usage and subscription ---------- */

const KYB_USAGE = {
  plan: "KYB Core (KYC + KYS) with 2 add-ons",
  billing: "Monthly, AED 62 + VAT",
  period: "10 Dec 2026 to 9 Jan 2027",
  asOf: "24 Dec 2026",
  renewal: "10 Jan 2027",
  monthly: 62,
  daysLeft: 17,
  daysInPeriod: 31,
  limits: { records: 4000, storageGb: 15, users: 7 },
  used: { records: 3412, storageGb: 6.2, users: 5 },
};

function Meter({ label, used, of, pct, note, warn }: { label: string; used: ReactNode; of: string; pct: number; note: string; warn?: boolean }) {
  return (
    <div className="rounded-2xl border border-border p-4">
      <div className="flex justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-xs text-muted-foreground">{pct}%</span>
      </div>
      <p className="m-0 mt-2 text-2xl font-medium">{used} <span className="text-xs font-normal text-muted-foreground">of {of}</span></p>
      <div className="mt-2 h-2 rounded-full bg-muted" role="progressbar" aria-label={`${label} used`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-2 rounded-full", warn ? "bg-amber-600" : "bg-primary")} style={{ width: `${pct}%` }} />
      </div>
      <p className="m-0 mt-2 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

export function KybUsage() {
  const org = useSelectedOrg();
  const [qty, setQty] = useState(1);
  const [paid, setPaid] = useState(false);
  const u = KYB_USAGE;
  const pct = (a: number, b: number) => Math.round((a / b) * 100);
  const proRata = Math.round(((KYB_ADDON.monthly * qty * u.daysLeft) / u.daysInPeriod) * 100) / 100;
  const vat = Math.round(proRata * VAT_RATE * 100) / 100;
  const total = Math.round((proRata + vat) * 100) / 100;

  return (
    <PurchaseFrame
      crumbs={[{ label: "Subscriptions", href: "/subscriptions" }, { label: "DocFlow KYB" }, { label: "Usage and subscription" }]}
      title="KYB usage and subscription"
      subtitle={`Usage for ${org}. Purchase additional capacity here.`}
      aside={<Pill tone="success">Active</Pill>}
    >
      <Split
        main={
          <>
            <Panel title="Usage">
              <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-10 gap-y-2 text-sm">
                {[["Plan", u.plan], ["Billing", u.billing], ["Current period", u.period], ["Usage as of", u.asOf]].map(([k, v]) => (
                  <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="m-0 font-medium">{v}</dd></div>
                ))}
              </dl>
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <Meter label="Records" used={num(u.used.records)} of={num(u.limits.records)} pct={pct(u.used.records, u.limits.records)} note="Above 80%: we have emailed you" warn />
                <Meter label="Storage" used={`${u.used.storageGb} GB`} of={`${u.limits.storageGb} GB`} pct={pct(u.used.storageGb, u.limits.storageGb)} note="Plenty of room" />
                <Meter label="Users" used={u.used.users} of={String(u.limits.users)} pct={pct(u.used.users, u.limits.users)} note={`${u.limits.users - u.used.users} seats free`} />
              </div>
              <InfoStrip icon={<AlertTriangle />} tone="warning" className="mt-4">
                <strong className="font-medium">Records are at {pct(u.used.records, u.limits.records)}%.</strong> At 100% you cannot add new records until you add capacity or remove old ones.
              </InfoStrip>
            </Panel>
            <Panel title="Billing and renewal rules for additional capacity">
              <CheckList
                items={[
                  "Capacity is added as soon as the payment is confirmed.",
                  "Added mid-period, you pay only for the days left in the current billing period (pro-rata).",
                  "From the next renewal, add-ons renew together with KYB Core, on the same date and billing period.",
                  "Reduce add-ons at any time. The change takes effect at the next renewal if your usage fits the lower limits. The current period is not refunded.",
                  "We alert you by email and in My DocFlow at 80% and at 100% of any limit.",
                  "At 100%, new records, uploads or users are blocked until you add capacity or free up space. Nothing is deleted.",
                  "If KYB Core is cancelled, add-ons end with it.",
                ]}
              />
            </Panel>
          </>
        }
        aside={
          <Panel title="Purchase additional capacity" subtitle="Active straight after payment">
            {paid ? (
              <InfoStrip icon={<Check />} tone="success">Payment received. Your new capacity is active.</InfoStrip>
            ) : (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="m-0 text-sm font-medium">KYB Core add-ons</p>
                    <p className="m-0 text-xs text-muted-foreground">+{num(KYB_ADDON.records)} records, +{KYB_ADDON.storageGb} GB, +{KYB_ADDON.users} users each</p>
                  </div>
                  <Stepper value={qty} onChange={setQty} min={1} max={20} />
                </div>
                <dl className="m-0 mt-4 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-b border-border pb-4 text-sm">
                  <dt className="text-muted-foreground">New limits</dt>
                  <dd className="m-0 font-medium">{num(u.limits.records + KYB_ADDON.records * qty)} records, {u.limits.storageGb + KYB_ADDON.storageGb * qty} GB, {u.limits.users + KYB_ADDON.users * qty} users</dd>
                  <dt className="text-muted-foreground">Days left</dt>
                  <dd className="m-0 font-medium">{u.daysLeft} of {u.daysInPeriod} days in this period</dd>
                </dl>
                <div className="mt-4 space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Pro-rata today</span><span className="font-medium">{aed(proRata, true)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">VAT 5%</span><span className="font-medium">{aed(vat, true)}</span></div>
                  <div className="flex items-baseline justify-between pt-2"><span className="font-medium">Pay today</span><span className="text-2xl font-medium">{aed(total, true)}</span></div>
                </div>
                <p className="m-0 mt-4 rounded-xl bg-muted px-3 py-2.5 text-xs">
                  From {u.renewal}: <strong className="font-medium">AED {u.monthly + KYB_ADDON.monthly * qty} + VAT a month</strong>, renewing with KYB Core.
                </p>
                <button type="button" className={cn(btnPrimary, "mt-4 h-11 w-full")} onClick={() => setPaid(true)}>Pay {aed(total, true)}</button>
                <p className="m-0 mt-3 text-center text-xs text-muted-foreground">
                  Charged to Visa ending 4242. Or <a href="#" className={textLink}>pay by bank transfer</a> with a proforma invoice.
                </p>
              </>
            )}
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

export function EinvoicingOnboarding() {
  const org = useSelectedOrg();
  const [step, setStep] = useState(2);
  const [channel, setChannel] = useState<"portal" | "api">("portal");
  const pct = Math.round((step / ONBOARDING.length) * 100);

  return (
    <PurchaseFrame
      crumbs={[{ label: "My Products", href: "/products" }, { label: "DocFlow E-invoicing", href: "/products/e-invoicing" }, { label: "Complete onboarding" }]}
      title="Complete onboarding for DocFlow E-invoicing"
      subtitle="A few steps before your organization can send and receive e-invoices."
      aside={<Pill tone="warning">Onboarding required</Pill>}
    >
      <Split
        main={
          <section className="rounded-2xl border border-border bg-white p-6">
            <div className="flex justify-between text-sm">
              <span className="font-medium">{step} of {ONBOARDING.length} steps done</span>
              <span className="text-muted-foreground">{pct}%</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${pct}%` }} /></div>
            <ol className="m-0 mt-5 list-none space-y-3 p-0">
              {ONBOARDING.map((s, i) => {
                const done = i < step;
                const active = i === step;
                const tag = done ? <Pill tone="success">Done</Pill> : active ? <Pill tone="violet">To do now</Pill> : <Pill>Next</Pill>;
                return (
                  <li key={s.title} className={cn("rounded-2xl border p-4", active ? "border-info-border bg-info-soft/60" : "border-border")}>
                    <div className="flex items-start gap-3">
                      <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-medium", done && "bg-accent text-primary", active && "bg-primary text-primary-foreground", !done && !active && "border border-input text-muted-foreground")} aria-hidden>
                        {done ? <Check className="size-3.5" strokeWidth={2.5} /> : i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="m-0 flex flex-wrap items-center gap-2 font-medium">{s.title} {tag}</p>
                        <p className="m-0 text-xs text-muted-foreground">{i === 0 && done ? `${org}, from your billing details.` : s.text}</p>
                        {active && i === 2 && (
                          <>
                            <div role="radiogroup" aria-label="How you send e-invoices" className="mt-3 grid gap-3 sm:grid-cols-2">
                              {([["portal", "DocFlow web portal", "Create and send e-invoices in your browser."], ["api", "API integration", "Connect your ERP. One-time integration fee AED 1,000."]] as const).map(([id, title, text]) => (
                                <button key={id} type="button" role="radio" aria-checked={channel === id} onClick={() => setChannel(id)} className={cn("rounded-xl p-3 text-left", channel === id ? "border-2 border-primary bg-white" : "border border-border bg-white hover:bg-muted")}>
                                  <span className="block text-sm font-medium">{title}</span>
                                  <span className="block text-xs text-muted-foreground">{text}</span>
                                </button>
                              ))}
                            </div>
                            <button type="button" className={cn(btnPrimary, "mt-3")} onClick={() => setStep(3)}>Save and continue</button>
                          </>
                        )}
                        {active && i === 3 && <p className="m-0 mt-2 text-xs font-medium text-primary">In progress: DocFlow is registering your organization.</p>}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        }
        aside={
          <Panel title="Your E-invoicing" subtitle={org}>
            <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2 text-sm">
              {[["Plan", "Business, yearly"], ["Credits", "3,000 + 100 free"], ["Payment", "Paid"], ["Service", "Not live yet"]].map(([k, v]) => (
                <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="m-0 font-medium">{v}</dd></div>
              ))}
            </dl>
            <InfoStrip icon={<AlertTriangle />} tone="warning" className="mt-4 text-xs">You cannot send or receive e-invoices until onboarding is complete.</InfoStrip>
            <a href="mailto:support@docflow.ae?subject=E-invoicing%20onboarding" className={cn(btnOutline, "mt-4 h-11 w-full")}>Talk to our onboarding team</a>
          </Panel>
        }
      />
    </PurchaseFrame>
  );
}

/* ---------- Subscriptions and renewals ---------- */

/** `code`: the product's code in Core, to show its real seat use (GET /v1/organisations/:id/members -> seats). */
type SubRow = { product: string; code?: string; plan: string; status: string; tone: PillTone; billing: string; next: string; actions: { label: string; href?: string; primary?: boolean }[]; failed?: boolean };

const SUBSCRIPTIONS: SubRow[] = [
  { product: "DocFlow Suite", code: "suite", plan: "ERP Advanced + HR Core + Inventory Core", status: "Active", tone: "success", billing: "Monthly", next: "10 Jan 2027", actions: [{ label: "Manage", href: "/products/suite/modules" }, { label: "Upgrade", href: "/products/suite/plan" }] },
  { product: "DocFlow KYB", code: "kyb", plan: "KYB Core + 2 add-ons", status: "Active", tone: "success", billing: "Monthly", next: "10 Jan 2027", actions: [{ label: "Add capacity", href: "/subscriptions/kyb" }, { label: "Cancel" }] },
  { product: "DocFlow E-invoicing", code: "einvoice", plan: "Business", status: "Onboarding required", tone: "warning", billing: "Annual", next: "10 Dec 2027", actions: [{ label: "Complete onboarding", href: "/products/e-invoicing/onboarding", primary: true }] },
  { product: "DocFlow Workspace", code: "workspace", plan: "CRM workspace", status: "Pre-ordered", tone: "violet", billing: "Monthly", next: "On activation", actions: [{ label: "View terms", href: "/products/workspace" }, { label: "Cancel pre-order" }] },
];
const EXAMPLES: SubRow[] = [
  { product: "Example subscription", plan: "DocFlow Suite Core", status: "Payment failed", tone: "danger", billing: "Monthly", next: "Due since 1 Dec 2026", actions: [{ label: "Retry payment", primary: true }, { label: "Update card" }], failed: true },
  { product: "Example subscription", plan: "DocFlow E-invoicing Startup", status: "Expired", tone: "muted", billing: "Annual", next: "Expired 30 Nov 2026", actions: [{ label: "Renew", href: "/products/e-invoicing", primary: true }] },
];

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

export function SubscriptionsRenewals() {
  const org = useSelectedOrg();
  const seats = useSeats();

  const row = (s: SubRow, i: number) => (
    <tr key={`${s.product}-${i}`} className={cn("border-t border-border", s.failed && "bg-destructive-soft/50")}>
      <td className="px-4 py-3 font-medium">{s.product}</td>
      <td className="px-4 py-3">{s.plan}</td>
      <td className="px-4 py-3"><Pill tone={s.tone}>{s.status}</Pill></td>
      <td className="px-4 py-3">{s.billing}</td>
      <td className="whitespace-nowrap px-4 py-3" data-seats={s.code}>{s.code ? (seats ? seatCell(seats[s.code]) : "…") : "—"}</td>
      <td className="px-4 py-3">{s.next}</td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-2">
          {s.actions.map((a) => {
            const cls = cn(a.primary ? btnPrimary : btnOutline, "h-8 rounded-full px-3 text-xs");
            return a.href ? <Link key={a.label} href={a.href} className={cls}>{a.label}</Link> : <button key={a.label} type="button" className={cls}>{a.label}</button>;
          })}
        </div>
      </td>
    </tr>
  );

  return (
    <DashboardShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="m-0 text-2xl font-medium sm:text-3xl">Subscriptions and renewals</h1>
          <p className="m-0 mt-1 text-sm text-muted-foreground">Manage all commercial activity for {org} in My DocFlow.</p>
        </div>
        <Link href="/products" className={btnPrimary}><Plus className="size-4" aria-hidden /> Add a product</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Next payment", "AED 321.30", "10 Jan 2027 · VAT included"],
          ["Monthly recurring", "AED 306 + VAT", "Suite and KYB"],
          ["Annual recurring", "AED 4,410 + VAT", "E-invoicing"],
          ["Payment method", "Visa ending 4242", "Change · or bank transfer"],
        ].map(([label, value, note]) => (
          <div key={label} className="rounded-2xl border border-border bg-white p-4">
            <p className="m-0 text-xs text-muted-foreground">{label}</p>
            <p className="m-0 mt-1 text-xl font-medium">{value}</p>
            <p className="m-0 mt-1 text-xs text-muted-foreground">{note}</p>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-white">
        <table className="w-full min-w-[860px] border-collapse text-sm">
          <thead>
            <tr className="bg-muted text-left text-xs text-muted-foreground">
              {["Product", "Plan", "Status", "Billing", "Seats", "Next payment", "Action"].map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {SUBSCRIPTIONS.map(row)}
            <tr className="border-t border-border bg-muted"><td colSpan={7} className="px-4 py-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Examples of other states</td></tr>
            {EXAMPLES.map(row)}
          </tbody>
        </table>
      </div>

      <InfoStrip icon={<ShieldCheck />}>Upgrades, renewals, added modules, cancellations, failed payments and expiry are all handled here. Each product keeps its own data environment.</InfoStrip>
    </DashboardShell>
  );
}
