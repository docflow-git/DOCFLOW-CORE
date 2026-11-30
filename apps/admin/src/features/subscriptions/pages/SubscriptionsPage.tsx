import { useState } from 'react';
import { CreditCard } from 'lucide-react';
import { AsyncBoundary, PageHeader, Panel, SearchInput, Select } from '@/shared/ui';
import { useList } from '@/app/useList';
import { loadSubscriptions } from '../slice';
import { SubscriptionsTable, productName, statusLabel } from '../components/SubscriptionsTable';

export function SubscriptionsPage() {
  const subs = useList('subscriptions', loadSubscriptions);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');
  const rows = subs.items.filter((s) => (status === 'all' || s.status === status) && `${s.org} ${productName(s.product)} ${s.plan}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <PageHeader title="Subscriptions" subtitle="Who is subscribed to what, and what it earns each month." />
      <Panel
        title={`All subscriptions (${subs.items.length})`}
        action={
          <div className="flex flex-wrap gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search subscriptions…" />
            <div className="w-40"><Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
              <option value="all">All statuses</option>
              {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select></div>
          </div>
        }
      >
        <AsyncBoundary {...subs} onRetry={subs.reload} isEmpty={!rows.length} emptyText={subs.items.length ? 'No subscriptions match your filters.' : 'No subscriptions yet.'} emptyIcon={CreditCard}>
          <SubscriptionsTable rows={rows} />
        </AsyncBoundary>
      </Panel>
    </>
  );
}
