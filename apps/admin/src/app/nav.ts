import { Building2, CreditCard, Landmark, LayoutTemplate, Puzzle, ShoppingCart, SlidersHorizontal, Wallet, TicketPercent, LayoutDashboard, Mail, Package, Receipt, ScrollText, Settings, Tags, Users, type LucideIcon } from 'lucide-react';

/** The KYB app (KYB_WEB_URL in infra/keycloak/env). Its /platform screens sign in with the same staff realm: no second sign-in. */
export const KYB_WEB_URL = (import.meta.env.VITE_KYB_WEB_URL ?? 'http://localhost:5174').replace(/\/+$/, '');

export interface NavItem {
  label: string;
  /** In-app route, or for `external` items a full address (opened in a new tab). */
  to: string;
  icon: LucideIcon;
  /** Hidden from other roles (the API enforces it as well). */
  needs?: 'platform_admin';
  /** Another DocFlow app: opens `to` in a new tab. */
  external?: true;
}
export const navSections: { title: string; items: NavItem[] }[] = [
  { title: 'Overview', items: [{ label: 'Dashboard', to: '/', icon: LayoutDashboard }] },
  {
    title: 'Customers',
    items: [
      { label: 'Users', to: '/users', icon: Users },
      { label: 'Organisations', to: '/organisations', icon: Building2 },
      { label: 'Subscriptions', to: '/subscriptions', icon: CreditCard },
    ],
  },
  {
    title: 'Billing',
    items: [
      { label: 'Products', to: '/products', icon: Package },
      { label: 'Plans', to: '/plans', icon: Tags, needs: 'platform_admin' },
      { label: 'Transactions', to: '/transactions', icon: Receipt },
      { label: 'Bank transfers', to: '/bank-transfers', icon: Landmark },
      { label: 'Coupons', to: '/coupons', icon: TicketPercent },
      { label: 'Modules', to: '/modules', icon: Puzzle },
      { label: 'Orders', to: '/orders', icon: ShoppingCart },
      { label: 'Wallets', to: '/wallets', icon: Wallet },
      { label: 'Billing settings', to: '/billing-settings', icon: SlidersHorizontal },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Outbox', to: '/outbox', icon: Mail },
      { label: 'Audit log', to: '/audit-log', icon: ScrollText },
    ],
  },
  {
    title: 'Products',
    // Visible to all staff for now; KYB itself requires the kyb-platform:admin client role.
    items: [{ label: 'KYB templates', to: `${KYB_WEB_URL}/platform/`, icon: LayoutTemplate, external: true }],
  },
  { title: 'Admin', items: [{ label: 'Settings', to: '/settings', icon: Settings }] },
];
export const allNav = navSections.flatMap((s) => s.items);

/** Sections with the items this role may open; empty sections are dropped. */
export const navFor = (roles: string[]) =>
  navSections.map((s) => ({ ...s, items: s.items.filter((i) => !i.needs || roles.includes(i.needs)) })).filter((s) => s.items.length);
