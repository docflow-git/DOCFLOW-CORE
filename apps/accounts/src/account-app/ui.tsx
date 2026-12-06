import type { ReactNode } from "react";
import { cn } from "@docflow/ui";

export function PageHeader({ title, description }: { title: string; description: string }) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-medium tracking-tight text-foreground">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </header>
  );
}

export function Panel({ title, description, action, children, className }: { title?: string; description?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("overflow-hidden rounded-2xl border border-border bg-card shadow-sm", className)}>
      {(title || action) && (
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-5">
          <div>
            {title && <h2 className="text-lg font-medium text-foreground">{title}</h2>}
            {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-xl border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive">
      {children}
    </p>
  );
}

export function Loading() {
  return <div aria-busy="true" className="h-48 animate-pulse rounded-2xl border border-border bg-muted" />;
}

export const formatDate = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
