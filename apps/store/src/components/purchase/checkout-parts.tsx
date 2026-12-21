"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@docflow/ui";
import type { Quote } from "@/lib/billing-api";
import { aed, isZero, ratePercent } from "@/lib/format";
import { btnOutline, btnPrimary, Panel } from "./ui";

export const STEPS = ["Cart", "Review and pay", "Payment", "Done"];
export const MY_PRODUCTS = { label: "My Products", href: "/products" };

export function Row({ label, value, strong, className }: { label: ReactNode; value: ReactNode; strong?: boolean; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 text-sm", className)}>
      <span className={strong ? "font-medium" : "text-muted-foreground"}>{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}

export function EmptyCart() {
  return (
    <Panel title="Your cart is empty">
      <p className="m-0 mb-4 text-sm text-muted-foreground">Open a product in My Products to add it to your cart.</p>
      <Link href="/products" className={btnPrimary}>Go to My Products</Link>
    </Panel>
  );
}

export function LoadingBlock({ children }: { children: ReactNode }) {
  return <p role="status" aria-busy="true" className="m-0 rounded-2xl border border-dashed border-border bg-muted/50 px-4 py-10 text-center text-sm text-muted-foreground">{children}</p>;
}

export function ErrorBlock({ title, message, onRetry, children }: { title: string; message?: string; onRetry?: () => void; children?: ReactNode }) {
  return (
    <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive-soft px-4 py-8 text-center text-sm">
      <p className="m-0 font-medium text-destructive">{title}</p>
      {message && <p className="m-0 mt-1 text-xs text-muted-foreground">{message}</p>}
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        {onRetry && <button type="button" onClick={onRetry} className={btnOutline}>Try again</button>}
        {children}
      </div>
    </div>
  );
}

/** Core's totals for a quote, line for line. Nothing here is calculated in the browser. */
export function QuoteTotals({ quote }: { quote: Quote }) {
  return (
    <>
      <div className="space-y-2.5">
        <Row label="Subtotal" value={aed(quote.subtotal, true)} />
        {!isZero(quote.discount) && <Row label={quote.coupon ? `Discount · ${quote.coupon.name}` : "Discount"} value={`− ${aed(quote.discount, true)}`} />}
        <Row label={`VAT${ratePercent(quote.vatRate) ? ` (${ratePercent(quote.vatRate)})` : ""}`} value={aed(quote.vat, true)} />
        <Row label="Total" value={aed(quote.total, true)} />
        {!isZero(quote.walletApplied) && <Row label="Wallet credit" value={`− ${aed(quote.walletApplied, true)}`} />}
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4 border-t border-border pt-4">
        <span className="text-sm font-medium">Due today</span>
        <span className="text-2xl font-medium">{aed(quote.dueNow, true)}</span>
      </div>
    </>
  );
}
