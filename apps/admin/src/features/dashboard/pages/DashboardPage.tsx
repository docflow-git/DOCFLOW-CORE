import { Link } from 'react-router-dom';
import { Building2, CreditCard, Package, Users, Wallet } from 'lucide-react';
import { AsyncBoundary, PageHeader, Panel, StatCard } from '@/shared/ui';
import { aed, num } from '@/shared/lib/format';
import { useList } from '@/app/useList';
import { loadProducts } from '@/features/products/slice';
import { loadOrganisations } from '@/features/organisations/slice';
import { useUsers } from '@/features/users/useUsers';
import { loadSubscriptions } from '@/features/subscriptions/slice';
import { ProductsTable } from '@/features/products/components/ProductsTable';
import { useProductStats } from '@/features/products/components/useProductStats';
import { OrganisationsTable } from '@/features/organisations/components/OrganisationsTable';
import { UsersTable } from '@/features/users/components/UsersTable';
import { SubscriptionsTable } from '@/features/subscriptions/components/SubscriptionsTable';

const ViewAll = ({ to }: { to: string }) => <Link to={to} className="text-sm font-medium text-brand hover:underline">View all</Link>;

export function DashboardPage() {
  const products = useList('products', loadProducts);
  const orgs = useList('organisations', loadOrganisations);
  const users = useUsers({ q: '', page: 1, limit: 5 });
  const subs = useList('subscriptions', loadSubscriptions);
  const stats = useProductStats(products.items, subs.items);
  const loading = [products, orgs, subs].some((s) => s.status === 'idle' || s.status === 'loading') || (users.status === 'loading' && !users.data);
  const live = products.items.filter((p) => p.status === 'active').length;

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Products, customers and revenue across DocFlow." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Products" value={products.items.length} hint={`${live} live`} icon={Package} loading={loading} />
        <StatCard label="Organisations" value={num(orgs.items.length)} hint={`${orgs.items.filter((o) => o.status === 'active').length} active`} icon={Building2} loading={loading} />
        <StatCard label="Users" value={num(users.data?.total ?? 0)} hint="signed up to DocFlow" icon={Users} loading={loading} />
        <StatCard label="Subscribers" value={stats.subscribers} hint="active, trialing and past due" icon={CreditCard} loading={loading} />
        <StatCard label="Monthly revenue" value={aed(stats.mrr)} hint={`${aed(stats.mrr * 12)} per year`} icon={Wallet} loading={loading} />
      </div>

      <Panel title="Products & revenue" action={<ViewAll to="/products" />}>
        <AsyncBoundary status={products.status === 'ready' ? subs.status : products.status} error={products.error ?? subs.error} onRetry={() => { products.reload(); subs.reload(); }} isEmpty={!products.items.length} emptyText="No products yet." emptyIcon={Package}>
          <ProductsTable rows={stats.rows} totalMrr={stats.mrr} totalSubscribers={stats.subscribers} />
        </AsyncBoundary>
      </Panel>

      <Panel title="Subscriptions" action={<ViewAll to="/subscriptions" />}>
        <AsyncBoundary {...subs} onRetry={subs.reload} isEmpty={!subs.items.length} emptyText="No subscriptions yet." emptyIcon={CreditCard}>
          <SubscriptionsTable rows={subs.items} />
        </AsyncBoundary>
      </Panel>

      <div className="grid grid-cols-1 gap-6 2xl:grid-cols-2">
        <Panel title="Organisations" action={<ViewAll to="/organisations" />}>
          <AsyncBoundary {...orgs} onRetry={orgs.reload} isEmpty={!orgs.items.length} emptyText="No organisations yet." emptyIcon={Building2}>
            <OrganisationsTable rows={orgs.items.slice(0, 5)} />
          </AsyncBoundary>
        </Panel>
        <Panel title="Users" action={<ViewAll to="/users" />}>
          <AsyncBoundary status={users.status === 'loading' && users.data ? 'ready' : users.status} error={users.error} onRetry={users.reload} isEmpty={!users.data?.items.length} emptyText="No users yet." emptyIcon={Users}>
            <UsersTable rows={users.data?.items ?? []} compact />
          </AsyncBoundary>
        </Panel>
      </div>
    </>
  );
}
