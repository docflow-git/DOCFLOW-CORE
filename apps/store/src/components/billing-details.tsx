"use client";

import { useState, type ReactNode } from "react";
import { AlarmClock, ChevronDown, ChevronRight, FileText, Mail, Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "@docflow/ui";
import { StorePageShell } from "./store-page-shell";

/* UI only: the card and the renewal below are sample data until Core has endpoints for them. */
const SAMPLE_CARD = { brand: "Visa", last4: "4242", expires: "4/42" };
const SAMPLE_RENEWAL = { interval: "Monthly", amount: "AED 150", date: "13 Jan 2027" };
const SAMPLE_INVOICES = [
  { id: "workspace", service: "Workspace", method: "visa 424242xxxxxx4242", date: "13 Jan 2027", entity: "DocFlow UAE", amount: "AED 150", interval: "month" },
];
const INVOICE_MODES = [
  { id: "merge", label: "Merge Invoices", help: "Enables you to pay for multiple services using a single and consolidated invoice with a common renewal date." },
  { id: "split", label: "Split Invoices", help: "Each service keeps its own invoice, payment method and renewal date." },
] as const;
const MERGE_RULES = [
  "You can combine (merge) invoices if they have the same pay period, currency, and billing entity.",
  "The services you select will be merged with the new payment method.",
  "You can only pick the payment method that has the most recent billing date as your new payment option.",
];
const NOTIFICATION_TABS = ["Notification Preferences", "Email/Phone Number"] as const;
const SAMPLE_NOTIFICATIONS = [
  {
    name: "General",
    description: "Renewal reminder, license modification, card expiry notifications.",
    rows: [{ subscription: "Workspace - Sample Trading L.L.C", email: "billing@example.com", phone: "" }],
  },
  {
    name: "Invoice",
    description: "",
    rows: [{ subscription: "Workspace - Sample Trading L.L.C", email: "billing@example.com", phone: "" }],
  },
];
const SAMPLE_CONTACTS = {
  emails: [{ value: "billing@example.com", note: "Account email" }],
  phones: [] as { value: string; note: string }[],
};
const SAMPLE_CREDITS = {
  currency: "AED",
  total: 0,
  parts: [
    ["Promotional Credits", 0],
    ["Referral Credits", 0],
    ["Earned Credits", 0],
    ["Others", 0],
  ] as const,
  expiring: { amount: 0, earliest: null as string | null },
};
const SAMPLE_ADDRESS = {
  company: "Sample Trading L.L.C",
  line1: "Office 101, Example Tower, Business Bay",
  city: "Dubai",
  emirate: "Dubai",
  postcode: "00000",
  country: "United Arab Emirates",
  phone: "+971 4 000 0000",
  trn: "100000000000003",
};

const TABS = ["Payment Method", "Billing Address & Other Info", "Manage Invoices", "Notification Recipients", "Credits Info", "DocFlow Subscription Balance"] as const;
const PROFILE_TABS = ["Online Profiles", "Offline Profiles"] as const;

function CardBrand({ brand }: { brand: string }) {
  return (
    <span className="grid size-24 shrink-0 place-items-center rounded-2xl border border-border bg-muted">
      <span className="text-xl font-bold italic tracking-tight text-[#1a1f71]">{brand.toUpperCase()}</span>
    </span>
  );
}

function ActionButton({ icon: Icon, children, danger }: { icon: typeof Pencil; children: ReactNode; danger?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-3 py-1.5 text-[13px] font-medium outline-none transition hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring",
        danger ? "text-destructive hover:bg-destructive-soft" : "text-foreground"
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {children}
    </button>
  );
}

function InactiveSection({ title, empty }: { title: string; empty: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-8 border-t border-border pt-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-lg py-1 text-sm font-medium outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
      >
        {open ? <ChevronDown className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}
        {title}
      </button>
      {open && <p className="mt-3 text-sm text-muted-foreground">{empty}</p>}
    </div>
  );
}

/** Credits Info: credit balance by type and what expires soon (sample data, all zero). */
function CreditsInfo() {
  const c = SAMPLE_CREDITS;
  const money = (n: number) => `${c.currency} ${n.toLocaleString("en-AE")}`;
  return (
    <>
      <div className="grid gap-6 lg:grid-cols-[1.75fr_1fr]">
        <section aria-label="Credits available" className="overflow-hidden rounded-2xl border border-border">
          <div className="px-6 py-6 text-center">
            <h3 className="text-[15px] font-semibold text-muted-foreground">Total Credits Available</h3>
            <p className="mt-2 text-3xl font-medium tracking-tight">{money(c.total)}</p>
          </div>
          <dl className="grid grid-cols-2 border-t border-border sm:grid-cols-4">
            {c.parts.map(([label, amount]) => (
              <div key={label} className="border-border px-4 py-6 text-center [&:not(:first-child)]:border-l [&:nth-child(n+3)]:border-t sm:[&:nth-child(n+3)]:border-t-0 sm:[&:nth-child(3)]:border-l">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="m-0 mt-2 text-2xl font-medium tracking-tight">{money(amount)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-label="Expiring credits" className="grid grid-cols-[96px_1fr] overflow-hidden rounded-2xl border border-border">
          <div className="grid place-items-center bg-accent/60">
            <AlarmClock className="size-10 text-primary" strokeWidth={1.5} aria-hidden />
          </div>
          <div className="px-6 py-6 text-center">
            <h3 className="text-[15px] font-semibold">Expiring Credits</h3>
            <p className="mt-3 text-destructive">{c.expiring.earliest ?? "-"}</p>
            <p className="mt-1 text-2xl font-medium tracking-tight">{money(c.expiring.amount)}</p>
            <p className="mt-3 text-xs font-medium text-success">*Earliest expiry date</p>
          </div>
        </section>
      </div>

      <p className="mt-6 text-right">
        <a href="https://docflow.ae/terms" className="inline-flex items-center gap-0.5 rounded text-sm font-medium text-primary outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-ring">
          Terms &amp; Conditions
          <ChevronRight className="size-4" aria-hidden />
        </a>
      </p>
    </>
  );
}

function SubTabs<T extends string>({ tabs, value, onChange, label }: { tabs: readonly T[]; value: T; onChange: (t: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-1 border-b border-border">
      {tabs.map((t) => (
        <button
          key={t}
          role="tab"
          aria-selected={value === t}
          onClick={() => onChange(t)}
          className={cn(
            "-mb-px rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-ring",
            value === t ? "border-primary bg-accent/50 text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          {t}
        </button>
      ))}
    </div>
  );
}

function RowActions() {
  return (
    <div className="flex items-center justify-end">
      <button type="button" aria-label="Edit" className="grid size-8 place-items-center rounded-lg text-muted-foreground outline-none transition hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <Pencil className="size-4" aria-hidden />
      </button>
      <span aria-hidden className="mx-2 h-6 w-px bg-border" />
      <button type="button" className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-primary outline-none transition hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
        <Plus className="size-4" aria-hidden />
        Add
      </button>
    </div>
  );
}

/** Notification Recipients: who gets which email (sample data, nothing is saved). */
function NotificationRecipients() {
  const [sub, setSub] = useState<(typeof NOTIFICATION_TABS)[number]>("Notification Preferences");
  const th = "px-5 py-4 text-left align-bottom font-semibold";

  return (
    <>
      <SubTabs tabs={NOTIFICATION_TABS} value={sub} onChange={setSub} label="Notification sections" />

      {sub === "Notification Preferences" ? (
        <>
          <div className="mt-6 overflow-x-auto rounded-2xl border border-border">
            <table className="w-full min-w-[820px] border-collapse text-[15px]">
              <thead>
                <tr className="border-b border-border">
                  <th className={th}>Notification</th>
                  <th className={th}>Subscriptions</th>
                  <th className={th}>Email</th>
                  <th className={th}>
                    Phone Number
                    <span className="mt-0.5 block text-xs font-normal text-muted-foreground">Available only for renewal reminder.</span>
                  </th>
                  <th className={cn(th, "text-right")}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {SAMPLE_NOTIFICATIONS.map((n) =>
                  n.rows.map((r, i) => (
                    <tr key={`${n.name}-${r.subscription}`} className="border-b border-border last:border-0">
                      {i === 0 && (
                        <td rowSpan={n.rows.length} className="w-64 px-5 py-5 align-top">
                          <p className="font-medium">{n.name}</p>
                          {n.description && <p className="mt-1 text-sm text-muted-foreground">{n.description}</p>}
                        </td>
                      )}
                      <td className="px-5 py-5">{r.subscription}</td>
                      <td className="px-5 py-5">{r.email}</td>
                      <td className="px-5 py-5 text-muted-foreground">{n.name === "General" ? r.phone || "" : "-"}</td>
                      <td className="px-5 py-5">
                        <RowActions />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              className="min-h-11 rounded-xl bg-brand-gradient px-10 text-[15px] font-medium text-primary-foreground shadow-sm outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring"
            >
              Save
            </button>
          </div>
        </>
      ) : (
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {([
            ["Email addresses", SAMPLE_CONTACTS.emails, "No email addresses yet."],
            ["Phone numbers", SAMPLE_CONTACTS.phones, "No phone numbers yet."],
          ] as const).map(([title, items, empty]) => (
            <section key={title} className="rounded-2xl border border-border p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold">{title}</h3>
                <button type="button" className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm font-medium text-primary outline-none transition hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring">
                  <Plus className="size-4" aria-hidden />
                  Add
                </button>
              </div>
              {items.length ? (
                <ul className="mt-3 divide-y divide-border">
                  {items.map((c) => (
                    <li key={c.value} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-[15px]">{c.value}</p>
                        <p className="text-xs text-muted-foreground">{c.note}</p>
                      </div>
                      <RowActions />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">{empty}</p>
              )}
            </section>
          ))}
        </div>
      )}
    </>
  );
}

/** Manage Invoices: merge or split the invoices of your services (sample data). */
function ManageInvoices() {
  const [mode, setMode] = useState<(typeof INVOICE_MODES)[number]["id"]>("merge");
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const current = INVOICE_MODES.find((m) => m.id === mode)!;
  const th = "px-4 py-3 text-center font-semibold first:text-left last:text-right";
  const td = "px-4 py-4 text-center first:text-left last:text-right";

  return (
    <div className="space-y-5 rounded-2xl bg-muted p-4 sm:p-8">
      <section className="rounded-2xl border border-border bg-white p-6">
        <fieldset>
          <legend className="sr-only">Invoice mode</legend>
          <div className="flex flex-wrap gap-6">
            {INVOICE_MODES.map((m) => (
              <label key={m.id} className="flex cursor-pointer items-center gap-2 text-[15px] font-medium">
                <input type="radio" name="invoice-mode" checked={mode === m.id} onChange={() => setMode(m.id)} className="size-4 accent-[#6a45c9]" />
                <span className={mode === m.id ? "text-primary" : ""}>{m.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="mt-3 text-[15px] text-muted-foreground">{current.help}</p>
      </section>

      <section className="rounded-2xl border border-border bg-white p-6">
        <p className="text-[15px]">
          <b>Note:</b> Offline and one time profiles are not listed here.
        </p>
        <div className="mt-4 overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[640px] border-collapse text-[15px]">
            <thead>
              <tr className="border-b border-border">
                <th className="w-12 px-4 py-3">
                  <span className="sr-only">Select</span>
                </th>
                <th className={th}>Service</th>
                <th className={th}>Payment Method</th>
                <th className={th}>Billing Date</th>
                <th className={th}>Billing Entity</th>
                <th className={th}>Amount</th>
              </tr>
            </thead>
            <tbody>
              {SAMPLE_INVOICES.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="px-4 py-4">
                    <input
                      type="checkbox"
                      aria-label={`Select ${r.service}`}
                      checked={picked.includes(r.id)}
                      onChange={() => toggle(r.id)}
                      className="size-4 accent-[#6a45c9]"
                    />
                  </td>
                  <td className={cn(td, "!text-left")}>{r.service}</td>
                  <td className={td}>{r.method}</td>
                  <td className={td}>{r.date}</td>
                  <td className={td}>{r.entity}</td>
                  <td className={td}>
                    {r.amount} /{r.interval}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {mode === "merge" && (
          <ul className="mt-5 space-y-2 text-[15px] text-muted-foreground">
            {MERGE_RULES.map((rule) => (
              <li key={rule} className="flex gap-2.5">
                <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primary/50" />
                {rule}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** Billing Address & Other Info: the address on invoices, with the airmail stripe underneath. */
function BillingAddress() {
  const a = SAMPLE_ADDRESS;
  return (
    <>
      <div className="relative max-w-xl rounded-2xl border border-border bg-white p-6">
        <Mail className="absolute right-5 top-5 size-10 text-primary/15" strokeWidth={1.25} aria-hidden />
        <address className="not-italic">
          <p className="text-[17px] font-semibold">{a.company}</p>
          <p className="mt-1 text-[15px] text-muted-foreground">{a.line1}</p>
          <p className="text-[15px] text-muted-foreground">
            {a.city}, {a.emirate} {a.postcode}
          </p>
          <p className="text-[15px] text-muted-foreground">{a.country}</p>
          <p className="mt-2 text-[15px] text-muted-foreground">Phone: {a.phone}</p>
          <p className="text-[15px] text-muted-foreground">TRN: {a.trn}</p>
        </address>
        <div className="mt-5 flex flex-wrap gap-2">
          <ActionButton icon={Pencil}>Change</ActionButton>
          <ActionButton icon={FileText}>View Subscriptions</ActionButton>
          <ActionButton icon={Trash2} danger>
            Delete
          </ActionButton>
        </div>
      </div>

      <div
        aria-hidden
        className="mt-8 h-2 rounded-full"
        style={{ backgroundImage: "repeating-linear-gradient(135deg, #ef5350 0 14px, #fff 14px 20px, #5b7fb5 20px 34px, #fff 34px 40px)" }}
      />

      <InactiveSection title="Inactive Billing Address" empty="No inactive billing addresses." />
    </>
  );
}

function PaymentMethods() {
  const [profiles, setProfiles] = useState<(typeof PROFILE_TABS)[number]>("Online Profiles");

  return (
    <>
      <div role="tablist" aria-label="Profile type" className="flex gap-1 border-b border-border">
        {PROFILE_TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={profiles === t}
            onClick={() => setProfiles(t)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-ring",
              profiles === t ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {profiles === "Online Profiles" ? (
        <>
          <div className="mt-6 grid overflow-hidden rounded-2xl border border-border md:grid-cols-[1fr_300px]">
            <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
              <CardBrand brand={SAMPLE_CARD.brand} />
              <div className="min-w-0">
                <dl className="flex flex-wrap gap-x-10 gap-y-2">
                  <div>
                    <dt className="text-sm font-medium">Card Number</dt>
                    <dd className="m-0 mt-0.5 text-[15px] text-muted-foreground">•••• {SAMPLE_CARD.last4}</dd>
                  </div>
                  <div>
                    <dt className="text-sm font-medium">Expires On</dt>
                    <dd className="m-0 mt-0.5 text-[15px] text-muted-foreground">{SAMPLE_CARD.expires}</dd>
                  </div>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  <ActionButton icon={Pencil}>Change</ActionButton>
                  <ActionButton icon={FileText}>View Subscriptions</ActionButton>
                  <ActionButton icon={Trash2} danger>
                    Delete
                  </ActionButton>
                </div>
              </div>
            </div>

            <div className="border-t border-border bg-muted md:border-l md:border-t-0">
              <p className="border-b border-border px-4 py-2 text-center text-sm font-medium">Payments</p>
              <div className="px-4 py-6 text-center">
                <p className="text-sm font-medium">{SAMPLE_RENEWAL.interval}</p>
                <p className="mt-1 text-2xl font-semibold tracking-tight">{SAMPLE_RENEWAL.amount}*</p>
                <p className="mt-1 text-sm text-muted-foreground">renewal on {SAMPLE_RENEWAL.date}</p>
              </div>
            </div>
          </div>
          <p className="mt-6 text-sm text-muted-foreground">*Excluding Tax</p>
        </>
      ) : (
        <p className="mt-6 rounded-2xl border border-dashed border-border bg-muted px-6 py-12 text-center text-sm text-muted-foreground">
          No offline payment profiles.
        </p>
      )}

      <InactiveSection title="Inactive Payment Methods" empty="No inactive payment methods." />
    </>
  );
}

/** Billing Details: Payment Method tab (sample data), the other tabs are placeholders for now. */
export function BillingDetails() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Payment Method");

  return (
    <StorePageShell crumb="Billing Details">
          <section className="rounded-3xl border border-border bg-white shadow-card">
            <div role="tablist" aria-label="Billing sections" className="flex overflow-x-auto overflow-y-hidden border-b border-border px-3 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden">
              {TABS.map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={cn(
                    "shrink-0 border-b-2 px-4 py-4 text-[15px] font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-ring",
                    tab === t ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t}
                </button>
              ))}
            </div>

            <div role="tabpanel" className="p-6 sm:p-8">
              {tab === "Payment Method" ? (
                <PaymentMethods />
              ) : tab === "Billing Address & Other Info" ? (
                <BillingAddress />
              ) : tab === "Manage Invoices" ? (
                <ManageInvoices />
              ) : tab === "Notification Recipients" ? (
                <NotificationRecipients />
              ) : tab === "Credits Info" ? (
                <CreditsInfo />
              ) : (
                <p className="rounded-2xl border border-dashed border-border bg-muted px-6 py-16 text-center text-sm text-muted-foreground">
                  {tab} is not available yet.
                </p>
              )}
            </div>
          </section>
    </StorePageShell>
  );
}
