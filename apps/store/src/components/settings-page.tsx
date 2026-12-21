"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { BadgeCheck, Building2, ChevronDown, ExternalLink, FileText, Hash, KeyRound, MapPin, MonitorSmartphone, Pencil, Phone, ShieldCheck, Trash2, User } from "lucide-react";
import { cn } from "@docflow/ui";
import { changePassword, getPasswordDate, openAccountArea } from "@/lib/profile";
import { SAMPLE_ADDRESS } from "./billing-details";
import { DashboardPage } from "./dashboard-page";
import { ProfileTab } from "./profile-tab";

type Tab = "profile" | "security" | "billing";
const TABS: { id: Tab; label: string; description: string; icon: typeof User }[] = [
  { id: "profile", label: "Profile", description: "Your name, locale and work details", icon: User },
  { id: "security", label: "Security", description: "Password and signed-in devices", icon: ShieldCheck },
  { id: "billing", label: "Billing address", description: "Where your invoices are addressed", icon: MapPin },
];

const primaryBtn = "inline-flex items-center justify-center gap-2 rounded-lg bg-brand-gradient px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-50";
const outlineBtn = "inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-white px-4 py-2.5 text-sm font-medium transition hover:bg-muted";
const iconTile = "grid size-10 shrink-0 place-items-center rounded-xl bg-[#f3effc] text-[#5b3bc2]";

/** /settings: the signed-in user's own account (profile, security) and the billing address. */
export function SettingsPage() {
  const [tab, setTab] = useState<Tab>("profile");
  const current = TABS.find((t) => t.id === tab)!;
  return (
    <DashboardPage title="Settings">
      <div className="grid gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
        {/* Section switcher: a segmented control on small screens, a vertical list beside the content on large ones. Never scrolls. */}
        <div role="tablist" aria-label="Settings sections"
          className="grid grid-cols-3 gap-1 self-start rounded-2xl border border-border bg-muted/50 p-1 lg:sticky lg:top-[calc(4.5rem+1.5rem)] lg:grid-cols-1 lg:gap-1.5 lg:p-2">
          {TABS.map(({ id, label, description, icon: Icon }) => {
            const active = tab === id;
            return (
              <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={active} aria-controls="settings-panel" onClick={() => setTab(id)}
                className={cn("flex min-w-0 items-center justify-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium outline-none transition focus-visible:ring-2 focus-visible:ring-[#8765d7] lg:justify-start",
                  active ? "bg-white text-[#5b3bc2] shadow-[0_1px_3px_rgb(16_24_40/0.1)]" : "text-muted-foreground hover:bg-white/70 hover:text-foreground")}>
                <span className={cn("hidden size-9 shrink-0 place-items-center rounded-lg transition lg:grid", active ? "bg-brand-gradient text-white" : "bg-white text-muted-foreground")}>
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                <Icon className="size-4 shrink-0 lg:hidden" aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate">{label}</span>
                  <span className="hidden truncate text-xs font-normal text-muted-foreground lg:block">{description}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div id="settings-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="min-w-0">
          <header className="mb-6">
            <h2 className="m-0 text-lg font-semibold">{current.label}</h2>
            <p className="m-0 mt-0.5 text-sm text-muted-foreground">{current.description}</p>
          </header>
          {tab === "profile" ? <ProfileTab onLoadError={(m) => <LoadError message={m} />} /> : tab === "security" ? <SecurityTab /> : <BillingTab />}
        </div>
      </div>
    </DashboardPage>
  );
}

function Card({ title, description, action, children }: { title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-white">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-6 py-4">
        <div>
          <h3 className="m-0 text-base font-semibold">{title}</h3>
          {description && <p className="m-0 mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </header>
      <div className="p-6">{children}</div>
    </section>
  );
}

function LoadError({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
      <p className="m-0 font-medium">We could not load your account details.</p>
      <p className="m-0 mt-1">{message}</p>
      <button type="button" onClick={openAccountArea} className={cn(outlineBtn, "mt-4")}>
        Open account settings <ExternalLink className="size-4" aria-hidden />
      </button>
    </div>
  );
}

/** UI only: shows the sample address until Core has a billing-address endpoint. */
function BillingTab() {
  const a = SAMPLE_ADDRESS;
  const rows: { label: string; value: string; icon: typeof User }[] = [
    { label: "Address", value: `${a.line1}\n${a.city}, ${a.emirate} ${a.postcode}\n${a.country}`, icon: MapPin },
    { label: "Phone", value: a.phone, icon: Phone },
    { label: "Tax registration number (TRN)", value: a.trn, icon: Hash },
  ];
  return (
    <div className="flex flex-col gap-6">
      <Card title="Primary billing address" description="Printed on your invoices and receipts."
        action={<span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"><BadgeCheck className="size-3.5" aria-hidden /> Active</span>}>
        <div className="flex items-center gap-3">
          <span className={iconTile}><Building2 className="size-5" aria-hidden /></span>
          <p className="m-0 text-base font-semibold">{a.company}</p>
        </div>
        <dl className="mt-6 grid gap-x-10 gap-y-5 sm:grid-cols-2">
          {rows.map(({ label, value, icon: Icon }, i) => (
            <div key={label} className={cn("flex min-w-0 gap-3", i === 0 && "sm:col-span-2")}>
              <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0">
                <dt className="text-sm text-muted-foreground">{label}</dt>
                <dd className="m-0 mt-1 text-[15px] break-words whitespace-pre-line">{value}</dd>
              </div>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap gap-3 border-t border-border pt-5">
          <button type="button" className={primaryBtn}><Pencil className="size-4" aria-hidden /> Change address</button>
          <Link href="/subscriptions" className={outlineBtn}><FileText className="size-4" aria-hidden /> View subscriptions</Link>
          <button type="button" className={cn(outlineBtn, "text-red-600 hover:bg-red-50 sm:ml-auto")}><Trash2 className="size-4" aria-hidden /> Delete</button>
        </div>
      </Card>

      <InactiveAddresses />
    </div>
  );
}

function InactiveAddresses() {
  const [open, setOpen] = useState(false);
  return (
    <section className="rounded-2xl border border-border bg-white">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-4 rounded-2xl px-6 py-4 text-left outline-none transition hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-[#8765d7]">
        <span>
          <span className="block text-base font-semibold">Inactive billing addresses</span>
          <span className="block text-sm text-muted-foreground">Addresses you no longer use.</span>
        </span>
        <ChevronDown className={cn("size-5 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && <p className="m-0 border-t border-border px-6 py-5 text-sm text-muted-foreground">No inactive billing addresses.</p>}
    </section>
  );
}

function SecurityTab() {
  const [passwordDate, setPasswordDate] = useState<number | null | undefined>(undefined);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    getPasswordDate().then(setPasswordDate, (e) => setLoadError(e instanceof Error ? e.message : "Please try again later."));
  }, []);

  if (loadError) return <LoadError message={loadError} />;

  return (
    <div className="flex flex-col gap-6">
      <Card title="Password" description="Use a strong password you don't use anywhere else.">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={iconTile}><KeyRound className="size-5" aria-hidden /></span>
            <div>
              <p className="m-0 text-sm font-medium">Password</p>
              <p className="m-0 text-sm text-muted-foreground">
                {passwordDate === undefined ? "Loading…" : passwordDate ? `Last changed ${new Date(passwordDate).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}` : "No password set"}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => void changePassword()} className={primaryBtn}>Change password</button>
        </div>
      </Card>

      <Card title="Devices and sessions" description="See where you are signed in, and sign out of other devices.">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={iconTile}><MonitorSmartphone className="size-5" aria-hidden /></span>
            <p className="m-0 text-sm text-muted-foreground">Managed in your DocFlow account area.</p>
          </div>
          <button type="button" onClick={openAccountArea} className={outlineBtn}>Manage sessions <ExternalLink className="size-4" aria-hidden /></button>
        </div>
      </Card>
    </div>
  );
}
