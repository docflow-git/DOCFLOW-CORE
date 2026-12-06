"use client";

import type { ReactNode } from "react";
import { ChevronDown, User } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const triggerClass =
  "group flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground/80 outline-none transition-colors hover:bg-accent hover:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring";

function NavMenu({ label, items }: { label: string; items: string[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={triggerClass}>
        {label}
        <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        {items.map((item) => (
          <DropdownMenuItem key={item}>{item}</DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Sticky glass top bar: product logo + "Store" on the left, menus and avatar on the right. */
export function StoreNavbar({ logo }: { logo: ReactNode }) {
  return (
    <header className="sticky top-0 z-50 flex h-15 items-center justify-between border-b border-border bg-white/80 px-3 text-foreground shadow-sm backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3.5">
        {logo}
        <span className="hidden border-l border-border pl-3.5 text-[17px] font-semibold tracking-wide sm:block">Store</span>
      </div>
      <nav aria-label="Main" className="flex items-center gap-1.5">
        <NavMenu label="Your Store Details" items={["Subscription", "Billing"]} />
        <NavMenu label="Help" items={["Documentation", "Contact support"]} />
        <button
          aria-label="Account"
          className="ml-2 grid size-9 place-items-center overflow-hidden rounded-full border-2 border-accent bg-brand-gradient text-white outline-none transition hover:scale-105 hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <User className="size-5" aria-hidden />
        </button>
      </nav>
    </header>
  );
}
