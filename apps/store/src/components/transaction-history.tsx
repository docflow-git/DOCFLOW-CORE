"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Download, Receipt, Search, X } from "lucide-react";
import { cn } from "@docflow/ui";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { aed, dateLabel } from "@/lib/format";
import { downloadReceipt, getProforma, type Proforma } from "@/lib/billing-api";
import { useCurrentOrg } from "@/lib/orgs";
import { HISTORY_FILTERS, HISTORY_STATUS, historyDocs, historyStatus, listTransactions, type HistoryDoc, type HistoryPage, type HistoryRow, type HistoryStatus } from "@/lib/transaction-history";
import { DashboardShell } from "./dashboard-shell";
import { ProformaDocument } from "./purchase/proforma-document";
import { Pill } from "./purchase/ui";

const PAGE_SIZE = 20;
const th = "px-5 py-3.5 text-left font-semibold";
const td = "px-5 py-4 align-top";
const linkCls = "text-sm font-medium text-primary hover:underline";
const payment = (m: string) => (m === "bank_transfer" ? "Bank transfer" : m === "none" ? "No payment" : "Card");

/** A styled replacement for <select>: the open list is ours, not the browser's. */
function FilterSelect({ label, value, options, onChange }: { label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void }) {
  const current = options.find((o) => o.value === value)?.label ?? value;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${label}: ${current}`}
        className="group flex h-11 w-full items-center justify-between gap-3 rounded-xl border border-input bg-white pl-4 pr-3.5 text-[15px] outline-none transition hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-primary sm:w-52"
      >
        {current}
        <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" style={{ minWidth: "var(--radix-dropdown-menu-trigger-width)" }}>
        {options.map((o) => (
          <DropdownMenuItem key={o.value} onSelect={() => onChange(o.value)} className={cn("justify-between px-3 text-[15px]", o.value === value && "font-medium text-primary")}>
            {o.label}
            {o.value === value && <Check className="size-4" aria-hidden />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const FILTER_OPTIONS = [{ value: "", label: "All statuses" }, ...HISTORY_FILTERS.map((s) => ({ value: s, label: HISTORY_STATUS[s].label }))];

/** The documents and actions of one row (see historyDocs for what each status offers). */
function Documents({ row, onOpen }: { row: HistoryRow; onOpen: (d: { doc: "proforma" | "invoice"; proformaId: string }) => void }) {
  const { docs, note } = historyDocs(row);
  const item = (d: HistoryDoc) => {
    if (d.type === "popup") return <button key={d.label} type="button" onClick={() => onOpen({ doc: d.doc, proformaId: d.proformaId })} className={linkCls}>{d.label}</button>;
    if (d.type === "download") return <button key={d.label} type="button" onClick={() => void downloadReceipt(d.proformaId).catch(() => undefined)} className={linkCls}>{d.label}</button>;
    if (d.external || d.href.startsWith("mailto:")) return <a key={d.label} href={d.href} target={d.external ? "_blank" : undefined} rel={d.external ? "noopener noreferrer" : undefined} className={linkCls}>{d.label}</a>;
    return <Link key={d.label} href={d.href} className={linkCls}>{d.label}</Link>;
  };
  return (
    <div className="flex flex-col gap-1">
      {note && <p className={cn("m-0 max-w-64 text-xs", row.status === "rejected" ? "text-destructive" : "text-muted-foreground")}>{note}</p>}
      {docs.length > 0 ? <div className="flex flex-wrap gap-x-4 gap-y-1">{docs.map(item)}</div> : !note && <span className="text-xs text-muted-foreground">Not available</span>}
    </div>
  );
}

function DocNumber({ row }: { row: HistoryRow }) {
  return (
    <div>
      <span className="font-mono text-sm">{row.number ?? "-"}</span>
      {row.kind === "proforma" && <span className="mt-1 block w-fit rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Proforma</span>}
    </div>
  );
}

export function TransactionHistory() {
  const orgId = useCurrentOrg()?.id ?? null;
  const [status, setStatus] = useState<HistoryStatus | "">("");
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [state, setState] = useState<{ status: "loading" } | { status: "error"; error: string } | { status: "ready"; data: HistoryPage }>({ status: "loading" });
  const [tick, setTick] = useState(0);
  const [open, setOpen] = useState<{ doc: "proforma" | "invoice"; proformaId: string } | null>(null);

  // Search waits for a pause in typing; a new search starts again at page 1.
  useEffect(() => {
    const t = window.setTimeout(() => { const next = q.trim(); if (next !== search) { setSearch(next); setPage(1); } }, 300);
    return () => window.clearTimeout(t);
  }, [q, search]);

  useEffect(() => {
    if (!orgId) return;
    let alive = true;
    setState({ status: "loading" });
    listTransactions(orgId, { status: status || undefined, q: search || undefined, page, pageSize: PAGE_SIZE }).then(
      (data) => { if (!alive) return; if (data.items.length === 0 && page > 1) setPage(1); else setState({ status: "ready", data }); },
      (e: unknown) => alive && setState({ status: "error", error: e instanceof Error ? e.message : "Could not load your transactions" }),
    );
    return () => { alive = false; };
  }, [orgId, status, search, page, tick]);

  const filtered = !!status || !!search;
  const clear = () => { setStatus(""); setQ(""); setSearch(""); setPage(1); };
  const data = state.status === "ready" ? state.data : null;
  const rows = data?.items ?? [];
  const from = data && data.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const to = data ? Math.min(data.page * data.pageSize, data.total) : 0;
  const lastPage = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <DashboardShell>
      <section className="rounded-2xl border border-border bg-white">
        <h1 className="border-b border-border px-5 py-5 text-xl font-medium sm:px-8">Transaction History</h1>

        <div className="p-4 sm:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <FilterSelect label="Status" value={status} options={FILTER_OPTIONS} onChange={(v) => { setStatus(v as HistoryStatus | ""); setPage(1); }} />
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

          {state.status === "loading" && <p role="status" aria-busy="true" className="m-0 mt-5 rounded-2xl border border-dashed border-border bg-muted/50 px-4 py-10 text-center text-sm text-muted-foreground">Loading your transactions…</p>}
          {state.status === "error" && (
            <div role="alert" className="mt-5 rounded-2xl border border-destructive/30 bg-destructive-soft px-4 py-6 text-center text-sm">
              <p className="m-0 font-medium text-destructive">We could not load your transactions.</p>
              <p className="m-0 mt-1 text-xs text-muted-foreground">{state.error}</p>
              <button type="button" onClick={() => setTick((t) => t + 1)} className="mt-3 inline-flex h-9 items-center rounded-xl border border-border bg-white px-4 text-sm font-medium hover:bg-accent">Try again</button>
            </div>
          )}

          {data && rows.length === 0 && (
            <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-border bg-muted/40 px-6 py-14 text-center">
              <span className="grid size-12 place-items-center rounded-full bg-accent text-primary" aria-hidden><Receipt className="size-6" /></span>
              {filtered ? (
                <>
                  <p className="m-0 mt-4 font-medium">No transactions match your filters</p>
                  <p className="m-0 mt-1 text-sm text-muted-foreground">Try another status or search term.</p>
                  <button type="button" onClick={clear} className="mt-4 inline-flex h-10 items-center rounded-full border border-border bg-white px-5 text-sm font-medium hover:bg-muted">Clear filters</button>
                </>
              ) : (
                <>
                  <p className="m-0 mt-4 font-medium">No transactions yet</p>
                  <p className="m-0 mt-1 max-w-sm text-sm text-muted-foreground">Your payments, invoices and bank transfers will appear here after your first order.</p>
                  <Link href="/products" className="mt-4 inline-flex h-10 items-center rounded-full bg-brand-gradient px-5 text-sm font-medium text-white hover:brightness-110">Browse products</Link>
                </>
              )}
            </div>
          )}

          {data && rows.length > 0 && (
            <>
              {/* Phones: one card per transaction */}
              <ul className="m-0 mt-5 list-none space-y-3 p-0 md:hidden">
                {rows.map((r) => {
                  const s = historyStatus(r.status);
                  return (
                    <li key={`${r.kind}:${r.id}`} className="rounded-2xl border border-border p-4">
                      <div className="flex items-start justify-between gap-3">
                        <DocNumber row={r} />
                        <Pill tone={s.tone}>{s.label}</Pill>
                      </div>
                      <p className="m-0 mt-3 font-medium">{r.product}</p>
                      <dl className="m-0 mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                        <dt className="text-muted-foreground">Amount</dt><dd className="m-0 text-right font-medium">{aed(r.amount, true)}</dd>
                        <dt className="text-muted-foreground">Date</dt><dd className="m-0 text-right">{dateLabel(r.date)}</dd>
                        <dt className="text-muted-foreground">Payment</dt><dd className="m-0 text-right">{payment(r.paymentMethod)}</dd>
                      </dl>
                      <div className="mt-3 border-t border-border pt-3"><Documents row={r} onOpen={setOpen} /></div>
                    </li>
                  );
                })}
              </ul>

              {/* Tablets and up: the table */}
              <div className="mt-5 hidden overflow-x-auto rounded-2xl border border-border md:block">
                <table className="w-full min-w-[860px] border-collapse text-[15px]">
                  <thead className="bg-muted">
                    <tr>
                      <th className={th}>Invoice</th>
                      <th className={th}>Status</th>
                      <th className={th}>Payment</th>
                      <th className={th}>Product</th>
                      <th className={th}>Date</th>
                      <th className={th}>Amount</th>
                      <th className={th}>Documents</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => {
                      const s = historyStatus(r.status);
                      return (
                        <tr key={`${r.kind}:${r.id}`} className="border-t border-border">
                          <td className={td}><DocNumber row={r} /></td>
                          <td className={td}><Pill tone={s.tone}>{s.label}</Pill></td>
                          <td className={td}>{payment(r.paymentMethod)}</td>
                          <td className={td}>{r.product}</td>
                          <td className={cn(td, "whitespace-nowrap")}>{dateLabel(r.date)}</td>
                          <td className={cn(td, "whitespace-nowrap")}>{aed(r.amount, true)}</td>
                          <td className={td}><Documents row={r} onOpen={setOpen} /></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {data.total > data.pageSize && (
                <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <p className="m-0 text-muted-foreground">Showing {from}–{to} of {data.total}</p>
                  <div className="flex items-center gap-2">
                    <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 font-medium hover:bg-muted disabled:opacity-50"><ChevronLeft className="size-4" aria-hidden /> Previous</button>
                    <span className="text-muted-foreground">Page {page} of {lastPage}</span>
                    <button type="button" disabled={page >= lastPage} onClick={() => setPage((p) => p + 1)} className="inline-flex h-9 items-center gap-1 rounded-full border border-border px-3 font-medium hover:bg-muted disabled:opacity-50">Next <ChevronRight className="size-4" aria-hidden /></button>
                  </div>
                </nav>
              )}
            </>
          )}
        </div>
      </section>
      <p className="mt-3 text-sm text-muted-foreground">Amounts are in AED, tax included.</p>
      {open && <DocumentModal doc={open.doc} proformaId={open.proformaId} onClose={() => setOpen(null)} />}
    </DashboardShell>
  );
}

/** A proforma or the tax invoice of a bank transfer in a popup: view it, download it as PDF (print), or download the uploaded receipt. */
function DocumentModal({ doc, proformaId, onClose }: { doc: "proforma" | "invoice"; proformaId: string; onClose: () => void }) {
  const [state, setState] = useState<{ status: "loading" } | { status: "ready"; p: Proforma } | { status: "error" }>({ status: "loading" });
  const close = useCallback(() => onClose(), [onClose]);
  useEffect(() => {
    let alive = true;
    getProforma(proformaId).then((p) => alive && setState({ status: "ready", p })).catch(() => alive && setState({ status: "error" }));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("keydown", onKey);
    return () => { alive = false; document.removeEventListener("keydown", onKey); };
  }, [proformaId, close]);

  const p = state.status === "ready" ? state.p : null;
  const asInvoice = doc === "invoice";
  const title = asInvoice ? (p?.invoice ? `Invoice ${p.invoice.number}` : "Invoice") : p ? `Proforma ${p.number}` : "Proforma";
  const btn = "inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-medium sm:px-5";
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 print:static print:block print:p-0">
      <button type="button" aria-label="Close" tabIndex={-1} className="absolute inset-0 bg-black/50 print:hidden" onClick={close} />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-card print:static print:max-h-none print:overflow-visible print:shadow-none">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5 print:hidden">
          <p className="m-0 font-medium">{title}</p>
          <div className="flex items-center gap-2">
            {asInvoice && p?.receipt && <button type="button" onClick={() => void downloadReceipt(p.id).catch(() => undefined)} className={cn(btn, "border border-border hover:bg-muted")}>Receipt</button>}
            {p && <button type="button" onClick={() => window.print()} className={cn(btn, "bg-brand-gradient text-white hover:brightness-110")}><Download className="size-4" aria-hidden /> Download PDF</button>}
            <button type="button" aria-label="Close document" onClick={close} className="grid size-9 place-items-center rounded-full hover:bg-muted"><X className="size-4" aria-hidden /></button>
          </div>
        </div>
        <div className="overflow-y-auto bg-muted/40 p-3 sm:p-6 print:overflow-visible print:bg-white print:p-0">
          {state.status === "loading" && <p role="status" className="m-0 py-16 text-center text-sm text-muted-foreground">Loading…</p>}
          {state.status === "error" && <p role="alert" className="m-0 py-16 text-center text-sm text-destructive">We could not load this document.</p>}
          {p && <ProformaDocument p={p} asInvoice={asInvoice} />}
        </div>
      </div>
    </div>
  );
}
