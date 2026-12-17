import { Building2, CreditCard, Landmark, TicketPercent, LayoutDashboard, Mail, Package, Receipt, ScrollText, Settings, Tags, Users, type LucideIcon } from 'lucide-react';

export interface NavItem { label: string; to: string; icon: LucideIcon; /** Hidden from other roles (the API enforces it as well). */ needs?: 'platform_admin' }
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
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Outbox', to: '/outbox', icon: Mail },
      { label: 'Audit log', to: '/audit-log', icon: ScrollText },
    ],
  },
  { title: 'Admin', items: [{ label: 'Settings', to: '/settings', icon: Settings }] },
];
export const allNav = navSections.flatMap((s) => s.items);

/** Sections with the items this role may open; empty sections are dropped. */
export const navFor = (roles: string[]) =>
  navSections.map((s) => ({ ...s, items: s.items.filter((i) => !i.needs || roles.includes(i.needs)) })).filter((s) => s.items.length);
