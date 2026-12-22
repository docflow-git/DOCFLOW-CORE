"use client";

import { useMemo, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@docflow/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { aed, dateLabel } from "@/lib/format";
import { invoicePill, safeUrl, useInvoices } from "@/lib/billing-data";
import { DashboardShell } from "./dashboard-shell";
import { DataState } from "./data-state";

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
  const state = useInvoices();
  const [type, setType] = useState("All");
  const [q, setQ] = useState("");
  const all = state.status === "ready" ? state.data : [];
  const types = useMemo(() => ["All", ...new Set(all.map((t) => invoicePill(t.status).label))], [all]);
  const needle = q.trim().toLowerCase();
  const rows = all.filter(
    (t) => (type === "All" || invoicePill(t.status).label === type) && `${t.planName ?? ""} ${t.productCode ?? ""} ${t.invoiceNumber ?? ""} ${t.id}`.toLowerCase().includes(needle)
  );

  return (
    <DashboardShell>
      <section className="rounded-2xl border border-border bg-white">
        <h1 className="border-b border-border px-6 py-5 text-xl font-medium sm:px-8">Transaction History</h1>

        <div className="p-6 sm:p-8">
          <DataState state={state} label="your transactions" isEmpty={(d) => d.length === 0} empty="No transactions yet. Invoices appear here after your first payment.">
            {() => (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <FilterSelect label="Status" value={type} options={types} onChange={setType} />
                  <div className="relative w-full sm:w-72">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <input
                      type="search"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                      placeholder="Product / Invoice number"
                      aria-label="Search by product or invoice number"
                      className="h-11 w-full rounded-xl border border-input bg-white pl-10 pr-3 text-[15px] outline-none placeholder:text-placeholder focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </div>
                </div>

                <div className="mt-5 overflow-x-auto rounded-2xl border border-border">
                  <table className="w-full min-w-[680px] border-collapse text-[15px]">
                    <thead className="bg-muted">
                      <tr>
                        <th className={th}>Invoice</th>
                        <th className={th}>Status</th>
                        <th className={th}>Product</th>
                        <th className={th}>Date</th>
                        <th className={th}>Amount</th>
                        <th className={`${th} text-center`}>Documents</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((t) => {
                        const pdf = safeUrl(t.invoicePdfUrl);
                        const hosted = safeUrl(t.hostedInvoiceUrl);
                        const receipt = safeUrl(t.receiptUrl);
                        const link = "text-sm font-medium text-primary hover:underline";
                        return (
                          <tr key={t.id} className="border-t border-border">
                            <td className={`${td} font-mono text-sm`}>{t.invoiceNumber ?? "-"}</td>
                            <td className={td}>{invoicePill(t.status).label}</td>
                            <td className={td}>{[t.productCode, t.planName].filter(Boolean).join(" · ") || "-"}</td>
                            <td className={td}>{dateLabel(t.issuedAt)}</td>
                            <td className={td}>{aed(t.amountDue, true)}</td>
                            <td className={`${td} text-center`}>
                              <span className="inline-flex flex-wrap justify-center gap-3">
                                {pdf && <a href={pdf} target="_blank" rel="noopener noreferrer" aria-label={`Download invoice ${t.invoiceNumber ?? ""} (PDF)`} className={link}>PDF</a>}
                                {hosted && <a href={hosted} target="_blank" rel="noopener noreferrer" className={link}>View</a>}
                                {receipt && <a href={receipt} target="_blank" rel="noopener noreferrer" className={link}>Receipt</a>}
                                {!pdf && !hosted && !receipt && <span className="text-xs text-muted-foreground">Not available</span>}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {!rows.length && (
                        <tr>
                          <td colSpan={6} className="px-5 py-12 text-center text-sm text-muted-foreground">No transactions match.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </DataState>
        </div>
      </section>
      <p className="mt-3 text-sm text-muted-foreground">Amounts are in AED, tax included.</p>
    </DashboardShell>
  );
}
