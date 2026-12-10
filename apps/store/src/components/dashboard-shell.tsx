"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Bell, Building2, Check, ChevronDown, CreditCard, FileText, Gift, HelpCircle, LayoutGrid, LogOut, Menu, Package, Plus, Receipt, Search, Settings, ShoppingCart, User, Users, X, type LucideIcon } from "lucide-react";
import { cn } from "@docflow/ui";
import { getKeycloak } from "@/lib/keycloak";
import { cartCount, useCart } from "@/lib/cart";
import { orgInitials, selectOrg, useOrganisations, useSelectedOrg } from "@/lib/orgs";
import dashboardLogo from "@/assets/My_DocFlow.png";

type NavItem = { label: string; icon: LucideIcon; href?: string };
const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: "Main",
    items: [
      { label: "Overview", href: "/", icon: LayoutGrid },
      { label: "My Products", href: "/products", icon: Package },
      { label: "My Organizations", href: "/organizations", icon: Building2 },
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
      <div className="flex h-20 items-center px-6">
        <Link href="/" aria-label="My DocFlow home" onClick={onNavigate} className="flex w-full items-center">
          <Image src={dashboardLogo} alt="My DocFlow" priority className="h-auto w-full" />
        </Link>
      </div>
      <nav aria-label="Dashboard" className="flex-1 overflow-y-auto px-3 pb-3">
        {NAV.map((group, gi) => (
          <div key={group.title} className={cn("py-3", gi > 0 && "border-t border-white/10")}>
            <p className="m-0 px-3 pb-2 text-xs font-bold uppercase tracking-wider text-white">{group.title}</p>
            <div className="flex flex-col gap-1">
              {group.items.map(({ label, href, icon: Icon }) => {
                const active = href !== undefined && (pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)));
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

/** Organization switcher in the top bar: products, subscriptions, billing and invoices follow the selected organization. */
function OrgSwitcher() {
  const orgs = useOrganisations();
  const selected = useSelectedOrg();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const badge = (name: string) => <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent text-xs font-medium text-primary">{orgInitials(name)}</span>;

  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex h-12 items-center gap-2.5 rounded-xl border border-border bg-white py-1 pl-1.5 pr-3 text-left hover:bg-muted">
        {badge(selected)}
        <span className="hidden min-w-0 sm:block">
          <span className="block text-[11px] leading-tight text-muted-foreground">Organization</span>
          <span className="block max-w-44 truncate text-sm font-medium leading-tight">{selected}</span>
        </span>
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-2 w-80 rounded-2xl border border-border bg-white p-2 shadow-card">
          <p className="m-0 px-2 pb-1 pt-2 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Your organizations</p>
          <ul role="listbox" aria-label="Your organizations" className="m-0 list-none p-0">
            {orgs.map((o) => (
              <li key={o.name}>
                <button type="button" role="option" aria-selected={o.name === selected} onClick={() => { selectOrg(o.name); setOpen(false); }} className={cn("flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-muted", o.name === selected && "bg-muted")}>
                  {badge(o.name)}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{o.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{o.detail}</span>
                  </span>
                  {o.name === selected && <Check className="size-4 text-foreground" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-2 border-t border-border pt-2">
            <Link href="/organisations/new" className="flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-medium text-primary hover:bg-muted"><Plus className="size-4" aria-hidden /> Add organization</Link>
            <Link href="/organizations" className="flex items-center gap-2 rounded-xl px-2 py-2 text-sm font-medium hover:bg-muted"><Building2 className="size-4" aria-hidden /> Manage organizations</Link>
            <p className="m-0 px-2 pb-1 pt-2 text-xs text-muted-foreground">Products, subscriptions, billing, usage limits and invoices follow the organization you select.</p>
          </div>
        </div>
      )}
    </div>
  );
}

/** Sidebar + top bar around the customer pages (Dashboard, Transactions...). White page, dark sidebar. */
export function DashboardShell({ children }: { children: ReactNode }) {
  const t = getKeycloak().tokenParsed as { given_name?: string; name?: string; preferred_username?: string } | undefined;
  const name = t?.given_name ?? t?.name ?? t?.preferred_username ?? "there";
  const [open, setOpen] = useState(false);
  const inCart = cartCount(useCart());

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
        <header className="sticky top-0 z-30 flex h-[4.5rem] items-center gap-3 border-b border-border bg-white/80 px-4 backdrop-blur-md sm:px-8">
          <button type="button" aria-label="Open menu" onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-xl hover:bg-accent lg:hidden">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <OrgSwitcher />
          <div className="relative hidden max-w-sm flex-1 md:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input type="search" placeholder="Search products, invoices..." aria-label="Search" className="h-10 w-full rounded-xl border border-border bg-white pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring" />
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/products/cart" aria-label={`Cart, ${inCart} item${inCart === 1 ? "" : "s"}`} className="relative grid size-10 place-items-center rounded-xl hover:bg-accent">
              <ShoppingCart className="size-5" aria-hidden />
              {inCart > 0 && <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-medium leading-4 text-primary-foreground">{inCart}</span>}
            </Link>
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
