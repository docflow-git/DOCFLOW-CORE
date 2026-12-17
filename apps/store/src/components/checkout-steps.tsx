"use client";

import { ArrowLeft, Check } from "lucide-react";
import { cn } from "@docflow/ui";

export const CHECKOUT_STEPS = ["Plan", "Payment"] as const;

/**
 * Sub-bar under the navbar: back link on the left, Plan > Payment progress in the middle. `backHref`: where Back goes (the
 * product's app on the first step); without it, the previous page.
 */
export function CheckoutSteps({ current, backLabel, backHref }: { current: number; backLabel: string; backHref?: string }) {
  return (
    <div className="sticky top-15 z-40 border-b border-border bg-accent/60 backdrop-blur-md">
      <div className="relative mx-auto flex h-14 max-w-7xl items-center px-4 sm:px-8">
        <button
          type="button"
          onClick={() => (backHref ? window.location.assign(backHref) : window.history.back())}
          className="group flex items-center gap-2 rounded-lg py-1.5 pr-2 text-sm font-medium text-foreground outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden />
          <span className="hidden sm:inline">{backLabel}</span>
          <span className="sm:hidden">Back</span>
        </button>

        <ol aria-label="Checkout progress" className="absolute left-1/2 flex -translate-x-1/2 items-center">
          {CHECKOUT_STEPS.map((label, i) => {
            const done = i < current;
            const active = i === current;
            return (
              <li key={label} aria-current={active ? "step" : undefined} className="flex items-center">
                {i > 0 && <span className={cn("mx-2 h-px w-6 sm:mx-3 sm:w-14", i <= current ? "bg-primary" : "bg-border")} aria-hidden />}
                <span className="flex items-center gap-2">
                  <span
                    className={cn(
                      "grid size-6 place-items-center rounded-full border-2 text-white transition-colors",
                      active && "border-primary bg-primary ring-4 ring-primary/20",
                      done && "border-primary bg-primary",
                      !active && !done && "border-input bg-transparent"
                    )}
                  >
                    {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : active ? <span className="size-2 rounded-full bg-white" /> : null}
                  </span>
                  <span className={cn("hidden text-sm sm:inline", active ? "font-semibold text-foreground" : done ? "font-medium text-foreground" : "text-muted-foreground")}>
                    {label}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
