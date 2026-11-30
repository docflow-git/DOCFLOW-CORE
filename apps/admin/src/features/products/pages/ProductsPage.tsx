import { useMemo, useState } from 'react';
import { Package, Plus } from 'lucide-react';
import { AsyncBoundary, Button, PageHeader, Panel } from '@/shared/ui';
import { useList } from '@/app/useList';
import { loadProducts } from '../slice';
import { loadSubscriptions } from '@/features/subscriptions/slice';
import { loadPlans } from '@/features/plans/slice';
import { useCan } from '@/app/AdminMe';
import { ProductDialog } from '../components/ProductDialog';
import { ProductsTable, type PlanCount } from '../components/ProductsTable';
import { useProductStats } from '../components/useProductStats';
import type { Product } from '../api';

export function ProductsPage() {
  const products = useList('products', loadProducts);
  const subs = useList('subscriptions', loadSubscriptions);
  const plans = useList('plans', loadPlans);
  const { manage } = useCan();
  const stats = useProductStats(products.items, subs.items);
  // Plans API is platform_admin only: if it fails (or is still loading) the column shows "—" / nothing, the page keeps working.
  const planCounts = useMemo(() => {
    if (plans.status !== 'ready') return null;
    const m = new Map<string, PlanCount>();
    for (const p of plans.items) {
      const c = m.get(p.productCode) ?? { total: 0, live: 0, draft: 0, archived: 0 };
      c.total += 1;
      if (p.status === 'active') c.live += 1;
      else if (p.status === 'draft') c.draft += 1;
      else if (p.status === 'archived') c.archived += 1;
      m.set(p.productCode, c);
    }
    return m;
  }, [plans.items, plans.status]);
  const status = products.status === 'ready' ? subs.status : products.status;
  const [dialog, setDialog] = useState<{ product?: Product } | null>(null);
  const addButton = !manage ? undefined : <Button onClick={() => setDialog({})}><Plus className="h-4 w-4" /> Add product</Button>;
  return (
    <>
      <PageHeader title="Products" subtitle="What DocFlow sells, and how each product is performing." action={addButton} />
      <Panel title="All products">
        <AsyncBoundary status={status} error={products.error ?? subs.error} onRetry={() => { products.reload(); subs.reload(); }} isEmpty={!products.items.length} emptyText="No products yet." emptyIcon={Package} emptyAction={addButton}>
          <ProductsTable rows={stats.rows} totalMrr={stats.mrr} totalSubscribers={stats.subscribers} onEdit={manage ? (p) => setDialog({ product: p }) : undefined} planCounts={planCounts} />
        </AsyncBoundary>
      </Panel>
      {dialog && (
        <ProductDialog
          key={dialog.product?.code ?? 'new'}
          open
          onOpenChange={(o) => { if (!o) setDialog(null); }}
          product={dialog.product}
          existingCodes={products.items.map((p) => p.code)}
        />
      )}
    </>
  );
}
