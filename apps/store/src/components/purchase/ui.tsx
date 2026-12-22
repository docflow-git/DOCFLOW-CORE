"use client";

import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@docflow/ui";
import type { Interval } from "@/lib/catalogue";
import { formatDecimal } from "@/lib/format";
import { DashboardShell } from "../dashboard-shell";

/* Shared building blocks of the My DocFlow purchase flow (design v3). */

export const btnPrimary =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
export const btnOutline =
  "inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-border bg-white px-5 text-sm font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
export const textLink = "font-medium text-primary underline underline-offset-2 hover:text-primary-hover";
export const inputClass =
  "h-11 w-full rounded-xl border border-border bg-white px-3 text-sm outline-none placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-ring";

/** Page header (breadcrumbs, title, subtitle, steps or a status on the right) inside the dashboard shell. */
export function PurchaseFrame({
  crumbs,
  title,
  subtitle,
  steps,
  current = 0,
  aside,
  children,
}: {
  crumbs?: { label: string; href?: string }[];
  title: string;
  subtitle?: ReactNode;
  steps?: string[];
  current?: number;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <DashboardShell>
      {crumbs && (
        <nav aria-label="Breadcrumb">
          <ol className="m-0 flex list-none flex-wrap items-center gap-2 p-0 text-sm text-muted-foreground">
            {crumbs.map((c, i) => (
              <li key={c.label} className="flex items-center gap-2">
                {i > 0 && <span aria-hidden>/</span>}
                {c.href ? (
                  <Link href={c.href} className="hover:text-foreground">{c.label}</Link>
                ) : (
                  <span aria-current={i === crumbs.length - 1 ? "page" : undefined} className="font-medium text-foreground">{c.label}</span>
                )}
              </li>
            ))}
          </ol>
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="m-0 text-2xl font-medium sm:text-3xl">{title}</h1>
          {subtitle && <p className="m-0 mt-1 text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {steps ? <Stepper steps={steps} current={current} /> : aside}
      </div>
      {children}
    </DashboardShell>
  );
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  return (
    <ol aria-label="Progress" className="m-0 flex list-none flex-wrap items-center gap-2 p-0 text-sm">
      {steps.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <Fragment key={label}>
            {i > 0 && <li aria-hidden className="h-px w-5 bg-border sm:w-8" />}
            <li aria-current={active ? "step" : undefined} className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-6 place-items-center rounded-full text-xs font-medium",
                  done && "bg-accent text-primary",
                  active && "bg-primary text-primary-foreground",
                  !done && !active && "border border-input text-muted-foreground"
                )}
              >
                {done ? <Check className="size-3.5" strokeWidth={2.5} aria-hidden /> : i + 1}
              </span>
              <span className={cn(active ? "font-medium text-foreground" : "text-muted-foreground")}>{label}</span>
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}

/** Main column + sticky summary card on the right. */
export function Split({ main, aside }: { main: ReactNode; aside: ReactNode }) {
  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0 space-y-6">{main}</div>
      <aside className="space-y-6 xl:sticky xl:top-24">{aside}</aside>
    </div>
  );
}

/** White rounded card with a header row. */
export function Panel({ title, subtitle, action, children, className, bodyClassName }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string }) {
  return (
    <section className={cn("rounded-2xl border border-border bg-white", className)}>
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-5">
        <div>
          <h2 className="m-0 text-lg font-medium">{title}</h2>
          {subtitle && <p className="m-0 mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className={cn("p-6", bodyClassName)}>{children}</div>
    </section>
  );
}

export type PillTone = "muted" | "success" | "info" | "violet" | "warning" | "danger";
export function Pill({ tone = "muted", children, className }: { tone?: PillTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        tone === "muted" && "bg-muted text-muted-foreground ring-1 ring-border",
        tone === "success" && "bg-success-soft text-success",
        tone === "info" && "bg-blue-50 text-blue-700",
        tone === "violet" && "bg-info-soft text-info",
        tone === "warning" && "bg-warning-soft text-warning",
        tone === "danger" && "bg-destructive-soft text-destructive",
        className
      )}
    >
      {children}
    </span>
  );
}

export function CheckList({ items, className }: { items: ReactNode[]; className?: string }) {
  return (
    <ul className={cn("m-0 list-none space-y-2 p-0 text-sm", className)}>
      {items.map((t, i) => (
        <li key={i} className="flex gap-2">
          <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

/** Product letter on the brand gradient. */
export function ProductMark({ letter, size = "md" }: { letter: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center bg-brand-gradient font-medium text-white",
        size === "sm" && "size-8 rounded-lg text-sm",
        size === "md" && "size-10 rounded-xl",
        size === "lg" && "size-12 rounded-xl text-lg"
      )}
    >
      {letter}
    </span>
  );
}

/** Monthly / Annually segmented control. The Annually option is only rendered by callers when a plan has a yearly price. */
export function BillingToggle({ value, onChange, annualLabel = "Annually" }: { value: Interval; onChange: (b: Interval) => void; annualLabel?: string }) {
  const opt = (b: Interval, label: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={value === b}
      onClick={() => onChange(b)}
      className={cn("h-9 rounded-full px-4 text-sm font-medium transition-colors", value === b ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent")}
    >
      {label}
    </button>
  );
  return (
    <div role="radiogroup" aria-label="Billing period" className="inline-flex rounded-full border border-border bg-white p-1">
      {opt("month", "Monthly")}
      {opt("year", annualLabel)}
    </div>
  );
}

/** Grey strip with an icon, for notes above a card. */
export function InfoStrip({ icon, children, tone = "muted", className }: { icon: ReactNode; children: ReactNode; tone?: "muted" | "violet" | "warning" | "success"; className?: string }) {
  return (
    <div
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm",
        tone === "muted" && "border-border bg-muted text-foreground",
        tone === "violet" && "border-info-border bg-info-soft text-foreground",
        tone === "warning" && "border-warning-border bg-warning-soft text-warning",
        tone === "success" && "border-success-border bg-success-soft text-success",
        className
      )}
    >
      <span className="mt-0.5 shrink-0 [&_svg]:size-4" aria-hidden>{icon}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Small grey tile: label over value. */
export function Tile({ label, value, className }: { label: string; value: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-xl bg-muted px-4 py-3", className)}>
      <p className="m-0 text-xs text-muted-foreground">{label}</p>
      <p className="m-0 mt-0.5 font-medium">{value}</p>
    </div>
  );
}

/** One line of a summary card: name and detail on the left, amount on the right. */
export function SummaryLine({ name, detail, amount, strong, className }: { name: ReactNode; detail?: ReactNode; amount: ReactNode; strong?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 text-sm", className)}>
      <div>
        <p className={cn("m-0", strong ? "font-medium" : "")}>{name}</p>
        {detail && <p className="m-0 text-xs text-muted-foreground">{detail}</p>}
      </div>
      <p className="m-0 shrink-0 font-medium">{amount}</p>
    </div>
  );
}

/** Big total row: "Total per month    AED 244". */
export function TotalRow({ label, amount }: { label: string; amount: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-border pt-4">
      <span className="text-sm font-medium">{label}</span>
      <span className="text-2xl font-medium">{amount}</span>
    </div>
  );
}

export const included = <span className="font-medium text-success">Included</span>;
export const available = <span className="font-medium text-success">Available</span>;
export const comingSoon = <span className="text-muted-foreground">Coming soon</span>;

export type PlanColumn = { id: string; head: ReactNode; cells: ReactNode[]; foot: ReactNode; selected?: boolean };

/** Plan comparison table in a rounded box; the selected column is outlined. */
export function PlanTable({ rows, cols }: { rows: string[]; cols: PlanColumn[] }) {
  const sel = (c: PlanColumn) => c.selected && "border-x-2 border-x-primary bg-info-soft";
  return (
    <div className="overflow-x-auto rounded-2xl border border-border">
      <table className="w-full min-w-[520px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th scope="col" className="w-[26%] border-b border-border bg-muted px-4 py-4 text-left align-bottom text-xs font-normal text-muted-foreground">Plan</th>
            {cols.map((c) => (
              <th key={c.id} scope="col" className={cn("border-b border-border px-2 py-4 text-center align-top font-normal", c.selected ? cn(sel(c), "rounded-t-2xl border-t-2 border-t-primary") : "bg-muted")}>
                {c.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((label, i) => (
            <tr key={label}>
              <th scope="row" className="border-b border-border px-4 py-3 text-left font-normal text-muted-foreground">{label}</th>
              {cols.map((c) => <td key={c.id} className={cn("border-b border-border px-2 py-3 text-center font-medium", sel(c))}>{c.cells[i]}</td>)}
            </tr>
          ))}
          <tr>
            <td />
            {cols.map((c) => (
              <td key={c.id} className={cn("px-2 py-3 text-center", sel(c), c.selected && "rounded-b-2xl border-b-2 border-b-primary")}>
                {c.foot}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}

/** Select / Selected button for a plan column. */
export function SelectButton({ selected, onClick }: { selected: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className={cn(selected ? btnPrimary : btnOutline, "w-full max-w-[120px] px-3")}>
      {selected ? "Selected" : "Select"}
    </button>
  );
}

export const notYet = <span className="text-xs text-muted-foreground">Not available yet</span>;

/** "AED 129 / month" with the number large. `amount` is Core's decimal string. */
export function BigPrice({ amount, per, className }: { amount: string; per?: string; className?: string }) {
  return (
    <p className={cn("m-0 text-xs text-muted-foreground", className)}>
      AED <span className="text-2xl font-medium text-foreground">{formatDecimal(amount, false)}</span>
      {per && <> / {per}</>}
    </p>
  );
}
