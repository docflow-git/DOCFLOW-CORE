"use client";

import type { ReactNode } from "react";
import type { Loaded } from "@/lib/billing-data";

const btn = "inline-flex h-9 items-center justify-center rounded-xl border border-border bg-white px-4 text-sm font-medium hover:bg-accent";

/** Loading, error (with retry) and empty states around live data. `isEmpty` decides the empty state. */
export function DataState<T>({ state, isEmpty, empty, label, children }: {
  state: Loaded<T>;
  isEmpty?: (data: T) => boolean;
  empty: ReactNode;
  label: string;
  children: (data: T) => ReactNode;
}) {
  if (state.status === "loading") return <p role="status" aria-busy="true" className="m-0 rounded-2xl border border-dashed border-border bg-muted/50 px-4 py-8 text-center text-sm text-muted-foreground">Loading {label}…</p>;
  if (state.status === "error") {
    return (
      <div role="alert" className="rounded-2xl border border-destructive/30 bg-destructive-soft px-4 py-6 text-center text-sm">
        <p className="m-0 font-medium text-destructive">We could not load {label}.</p>
        <p className="m-0 mt-1 text-xs text-muted-foreground">{state.error}</p>
        <button type="button" onClick={state.reload} className={`${btn} mt-3`}>Try again</button>
      </div>
    );
  }
  if (isEmpty?.(state.data)) return <div className="rounded-2xl border border-dashed border-border bg-muted/50 px-4 py-8 text-center text-sm text-muted-foreground">{empty}</div>;
  return <>{children(state.data)}</>;
}

/** For information Core does not provide yet: says so instead of showing made-up numbers. */
export function NotAvailable({ children }: { children: ReactNode }) {
  return <p className="m-0 rounded-2xl border border-dashed border-border bg-muted/50 px-6 py-10 text-center text-sm text-muted-foreground">{children}</p>;
}
