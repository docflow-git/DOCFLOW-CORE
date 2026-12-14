"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronDown, User } from "lucide-react";
import { getKeycloak } from "@/lib/keycloak";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const triggerClass =
  "group flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-foreground/80 outline-none transition-colors hover:bg-accent hover:text-accent-foreground data-[state=open]:bg-accent data-[state=open]:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Items with an `href` open a page (`external` ones in a new tab, mailto: in the mail app).
 * The others are not built yet, so choosing one does nothing for now.
 */
type MenuItem = { label: string; href?: string; external?: boolean };
type MenuEntry = MenuItem | "separator";
const STORE_DETAILS: MenuEntry[] = [
  { label: "Payment Method", href: "/subscriptions" },
  { label: "Billing Details" },
  { label: "Notification Recipients" },
  { label: "Tag Your Partner" },
  { label: "Transaction History", href: "/transaction-history" },
  { label: "Refer and Earn", href: "/refer-and-earn" },
  { label: "Subscription Balance" },
];

/** The pages on docflow.ae are the same ones the footer links to, except Help Document and Refund Policy: confirm those two URLs. */
const HELP: MenuEntry[] = [
  { label: "Help Document", href: "https://www.docflow.ae/faqs", external: true },
  "separator",
  { label: "Privacy Policy", href: "https://www.docflow.ae/privacy-policy", external: true },
  { label: "Security Policy", href: "https://docflow.ae/security", external: true },
  { label: "Terms of Service", href: "https://www.docflow.ae/terms-conditions", external: true },
  { label: "Refund Policy", href: "https://docflow.ae/refund", external: true },
  "separator",
  { label: "Write to Us", href: "mailto:support@docflow.ae" },
];

function NavMenu({ label, items }: { label: string; items: MenuEntry[] }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={triggerClass}>
        {label}
        <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-64">
        {items.map((item, i) => {
          if (item === "separator") return <DropdownMenuSeparator key={`sep-${i}`} />;
          if (item.href && (item.external || item.href.startsWith("mailto:"))) {
            return (
              <DropdownMenuItem key={item.label} asChild className="px-4 text-[15px]">
                <a href={item.href} {...(item.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {item.label}
                </a>
              </DropdownMenuItem>
            );
          }
          return item.href ? (
            <DropdownMenuItem key={item.label} asChild className="px-4 text-[15px]">
              <Link href={item.href}>{item.label}</Link>
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem key={item.label} className="px-4 text-[15px]">
              {item.label}
            </DropdownMenuItem>
          );
        })}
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
        <NavMenu label="Your Store Details" items={STORE_DETAILS} />
        <NavMenu label="Help" items={HELP} />
        <button
          type="button"
          aria-label="Account details"
          title="Account details"
          onClick={() => void getKeycloak().accountManagement()}
          className="ml-2 grid size-9 place-items-center overflow-hidden rounded-full border-2 border-accent bg-brand-gradient text-white outline-none transition hover:scale-105 hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <User className="size-5" aria-hidden />
        </button>
      </nav>
    </header>
  );
}
