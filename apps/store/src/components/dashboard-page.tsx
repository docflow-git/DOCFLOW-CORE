"use client";

import type { ReactNode } from "react";
import { DashboardShell } from "./dashboard-shell";

/** A titled white card inside the dashboard layout. */
export function DashboardPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <DashboardShell>
      <section className="rounded-2xl border border-border bg-white">
        <h1 className="m-0 border-b border-border px-6 py-5 text-xl font-medium sm:px-8">{title}</h1>
        <div className="p-6 sm:p-8">{children}</div>
      </section>
    </DashboardShell>
  );
}
