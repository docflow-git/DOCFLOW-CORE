import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from './AppLayout';
import { ComingSoonPage } from './ComingSoonPage';
import { DashboardPage } from '@/features/dashboard';
import { OrganisationsPage } from '@/features/organisations';
import { UsersPage } from '@/features/users';
import { SubscriptionsPage } from '@/features/subscriptions';
import { PlansPage } from '@/features/plans';
import { SettingsPage } from '@/features/settings';
import { ProductsPage } from '@/features/products';
import { AuditLogPage } from '@/features/audit-log';
import { OutboxPage } from '@/features/outbox';
import { TransactionsPage } from '@/features/transactions';
import { BankTransfersPage } from '@/features/bank-transfers';
import { CouponsPage } from '@/features/coupons';

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/organisations', element: <OrganisationsPage /> },
      { path: '/users', element: <UsersPage /> },
      { path: '/subscriptions', element: <SubscriptionsPage /> },
      { path: '/products', element: <ProductsPage /> },
      { path: '/plans', element: <PlansPage /> },
      { path: '/transactions', element: <TransactionsPage /> },
      { path: '/bank-transfers', element: <BankTransfersPage /> },
      { path: '/coupons', element: <CouponsPage /> },
      { path: '/outbox', element: <OutboxPage /> },
      { path: '/audit-log', element: <AuditLogPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '*', element: <ComingSoonPage /> },
    ],
  },
]);
