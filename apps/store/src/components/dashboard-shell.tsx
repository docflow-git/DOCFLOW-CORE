"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Bell, CreditCard, FileText, Gift, HelpCircle, LayoutGrid, LogOut, Menu, Package, Receipt, Search, Settings, User, Users, X, type LucideIcon } from "lucide-react";
import { cn } from "@docflow/ui";
import { getKeycloak } from "@/lib/keycloak";
import dashboardLogo from "@/assets/Dashboard.png";

type NavItem = { label: string; icon: LucideIcon; href?: string };
const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Main",
    items: [
      { label: "Overview", href: "/", icon: LayoutGrid },
      { label: "My Products", href: "/products", icon: Package },
      { label: "My Organizations", href: "/organizations", icon: Users },
    ],
  },
  {
    title: "Billing & Rewards",
    items: [
      { label: "Subscriptions", href: "/subscriptions", icon: CreditCard },
      { label: "Transactions", href: "/transaction-history", icon: Receipt },
      { label: "Invoices", href: "/invoices", icon: FileText },
      { label: "Cashback & Rewards", href: "/rewards", icon: Gift },
      { label: "Referral Program", href: "/refer-and-earn", icon: Users },
    ],
  },
  {
    title: "Account",
    items: [
      { label: "My Account", icon: User },
      { label: "Notifications", href: "/notifications", icon: Bell },
      { label: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

const itemClass = (active: boolean) =>
  cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors", active ? "bg-white/20 text-white" : "text-white/90 hover:bg-white/10 hover:text-white");

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div className="flex h-full flex-col bg-brand text-white">
      <div className="flex h-16 items-center px-6">
        <Link href="/" aria-label="DocFlow home" onClick={onNavigate}>
          <Image src={dashboardLogo} alt="DocFlow" priority className="h-8 w-auto" />
        </Link>
      </div>
      <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 pb-3">
        {NAV.map((group, gi) => (
          <div key={group.title} className={cn("py-3", gi > 0 && "border-t border-white/10")}>
            <p className="m-0 px-3 pb-2 text-xs font-bold uppercase tracking-wider text-white">{group.title}</p>
            <div className="flex flex-col gap-1">
              {group.items.map(({ label, href, icon: Icon }) => {
                const active = href !== undefined && pathname === href;
                const content = (<><Icon className="size-5" aria-hidden />{label}</>);
                return href ? (
                  <Link key={label} href={href} onClick={onNavigate} aria-current={active ? "page" : undefined} className={itemClass(active)}>{content}</Link>
                ) : (
                  <button key={label} type="button" onClick={() => void getKeycloak().accountManagement()} className={itemClass(false)}>{content}</button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="space-y-1 border-t border-white/10 p-3">
        <a href="mailto:support@docflow.ae" className={itemClass(false)}>
          <HelpCircle className="size-5" aria-hidden /> Help and support
        </a>
        <button type="button" onClick={() => void getKeycloak().logout({ redirectUri: window.location.origin })} className={itemClass(false)}>
          <LogOut className="size-5" aria-hidden /> Sign out
        </button>
      </div>
    </div>
  );
}

/** Sidebar + top bar around the customer pages (Dashboard, Transactions...). White page, dark sidebar. */
export function DashboardShell({ children }: { children: ReactNode }) {
  const t = getKeycloak().tokenParsed as { given_name?: string; name?: string; preferred_username?: string } | undefined;
  const name = t?.given_name ?? t?.name ?? t?.preferred_username ?? "there";
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-white">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 lg:block"><Sidebar /></aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64"><Sidebar onNavigate={() => setOpen(false)} /></aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-white/80 px-4 backdrop-blur-md sm:px-8">
          <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-xl hover:bg-accent lg:hidden">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <div className="relative hidden max-w-md flex-1 sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input type="search" placeholder="Search subscriptions, invoices..." aria-label="Search" className="h-10 w-full rounded-xl border border-border bg-white pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button type="button" aria-label="Notifications" className="relative grid size-10 place-items-center rounded-xl hover:bg-accent">
              <Bell className="size-5" aria-hidden />
              <span className="absolute right-2.5 top-2.5 size-2 rounded-full bg-primary" />
            </button>
            <button type="button" aria-label="Account details" title="Account details" onClick={() => void getKeycloak().accountManagement()} className="flex items-center gap-2 rounded-xl py-1 pl-1 pr-3 hover:bg-accent">
              <span className="grid size-9 place-items-center rounded-full bg-brand-gradient text-white"><User className="size-5" aria-hidden /></span>
              <span className="hidden text-sm font-medium sm:block">{name}</span>
            </button>
          </div>
        </header>
        <main className="space-y-6 px-4 pb-16 pt-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
