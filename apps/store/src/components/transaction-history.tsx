"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@docflow/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { StorePageShell } from "./store-page-shell";

/* UI only: sample rows until Core has a customer endpoint for transactions. */
const SAMPLE_TRANSACTIONS = [
  { id: "2612053807941", type: "Activate", product: "DocFlow Workspace", date: "5 Dec 2026", amount: "AED 150.00" },
  { id: "2612013807112", type: "Activate", product: "DocFlow KYB", date: "1 Dec 2026", amount: "AED 150.00" },
];

const th = "px-5 py-3.5 text-left font-semibold";
const td = "px-5 py-4";

/** A styled replacement for <select>: the open list is ours, not the browser's. */
function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${label}: ${value}`}
        className="group flex h-11 min-w-48 items-center justify-between gap-3 rounded-xl border border-input bg-white pl-4 pr-3.5 text-[15px] outline-none transition hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-primary"
      >
        {value}
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" style={{ minWidth: "var(--radix-dropdown-menu-trigger-width)" }}>
        {options.map((o) => (
          <DropdownMenuItem key={o} onSelect={() => onChange(o)} className={cn("justify-between px-3 text-[15px]", o === value && "font-medium text-primary")}>
            {o}
            {o === value && <Check className="size-4" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TransactionHistory() {
  const [type, setType] = useState("All");
  const [q, setQ] = useState("");
  const types = useMemo(() => ["All", ...new Set(SAMPLE_TRANSACTIONS.map((t) => t.type))], []);
  const rows = SAMPLE_TRANSACTIONS.filter(
    (t) => (type === "All" || t.type === type) && `${t.product} ${t.id}`.toLowerCase().includes(q.trim().toLowerCase())
  );

  return (
    <StorePageShell crumb="Transaction History">
      <section className="rounded-3xl border border-border bg-white shadow-card">
        <h1 className="border-b border-border px-6 py-5 text-xl font-medium sm:px-8">Transaction History</h1>

        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <FilterSelect label="Transaction type" value={type} options={types} onChange={setType} />

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Product / Transaction ID"
                aria-label="Search by product or transaction ID"
                className="h-11 w-full rounded-xl border border-input bg-white pl-10 pr-3 text-[15px] outline-none placeholder:text-placeholder focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </div>

          <div className="mt-5 overflow-x-auto rounded-2xl border border-border">
            <table className="w-full min-w-[680px] border-collapse text-[15px]">
              <thead className="bg-muted">
                <tr>
                  <th className={th}>Transaction ID</th>
                  <th className={th}>Type</th>
                  <th className={th}>Product</th>
                  <th className={th}>Date</th>
                  <th className={th}>Amount</th>
                  <th className={`${th} text-center`}>Invoice</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id} className="border-t border-border">
                    <td className={`${td} font-mono text-sm`}>{t.id}</td>
                    <td className={td}>{t.type}</td>
                    <td className={td}>{t.product}</td>
                    <td className={td}>{t.date}</td>
                    <td className={td}>{t.amount}*</td>
                    <td className={`${td} text-center`}>
                      <button
                        type="button"
                        aria-label={`Download invoice ${t.id} (PDF)`}
                        className="rounded bg-destructive px-2 py-0.5 text-[11px] font-bold tracking-wide text-white outline-none transition hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        PDF
                      </button>
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-sm text-muted-foreground">
                      No transactions match.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <p className="mt-3 text-sm text-muted-foreground">* Tax Included</p>
    </StorePageShell>
  );
}
