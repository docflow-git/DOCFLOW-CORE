import { useMemo, useState } from 'react';
import { Archive, FileEdit, Plus, Rocket, Tags } from 'lucide-react';
import { AsyncBoundary, Button, ConfirmDialog, PageHeader, Panel, SearchInput, Select, StatCard } from '@/shared/ui';
import { useList } from '@/app/useList';
import { useAppDispatch } from '@/app/store';
import { useAdminMe } from '@/app/AdminMe';
import { loadProducts } from '@/features/products/slice';
import { archivePlan, discardPlan, type Plan } from '../api';
import { loadPlans, patchPlans, removePlanLocal } from '../slice';
import { PlanDialog, type PlanDialogMode } from '../components/PlanDialog';
import { PlansTable } from '../components/PlansTable';
import { PublishPlanDialog } from '../components/PublishPlanDialog';

export function PlansPage() {
  const plans = useList('plans', loadPlans);
  const products = useList('products', loadProducts);
  const dispatch = useAppDispatch();
  const { me, status: meStatus } = useAdminMe();
  const [q, setQ] = useState('');
  const [product, setProduct] = useState('all');
  const [status, setStatus] = useState('all');
  const [dialog, setDialog] = useState<PlanDialogMode | null>(null);
  const [publishing, setPublishing] = useState<Plan | null>(null);
  const [archiving, setArchiving] = useState<Plan | null>(null);
  const [discarding, setDiscarding] = useState<Plan | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const names = useMemo(() => new Map(products.items.map((p) => [p.code, p.name])), [products.items]);
  const productName = (code: string) => names.get(code) ?? code;
  const rows = plans.items.filter((p) =>
    (product === 'all' || p.productCode === product) && (status === 'all' || p.status === status) &&
    `${p.name} ${p.code} ${productName(p.productCode)}`.toLowerCase().includes(q.toLowerCase()));
  const count = (s: Plan['status']) => plans.items.filter((p) => p.status === s).length;
  const noProducts = products.status === 'ready' && !products.items.some((p) => p.status !== 'retired');

  const confirmArchive = async () => {
    const p = archiving;
    setArchiving(null);
    if (!p) return;
    try { dispatch(patchPlans({ id: p.id, changes: await archivePlan(p.id) })); setNotice({ kind: 'ok', text: `${p.name} archived. It is no longer sold; current subscribers keep it.` }); }
    catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not archive the plan' }); }
  };

  const confirmDiscard = async () => {
    const p = discarding;
    setDiscarding(null);
    if (!p) return;
    try { await discardPlan(p.id); dispatch(removePlanLocal(p.id)); setNotice({ kind: 'ok', text: `Draft ${p.name} discarded.` }); }
    catch (e) { setNotice({ kind: 'error', text: e instanceof Error ? e.message : 'Could not discard the draft' }); }
  };

  const addButton = <Button onClick={() => setDialog({ kind: 'create' })} disabled={noProducts}><Plus className="h-4 w-4" /> Add plan</Button>;

  if (meStatus === 'ready' && !me?.roles.includes('platform_admin')) {
    return (
      <>
        <PageHeader title="Plans" subtitle="The prices and packages customers can buy for each product." />
        <Panel title="Platform admins only"><p className="px-6 py-8 text-sm text-muted-foreground">Plans are managed by platform admins. Your role (support) cannot view or change them.</p></Panel>
      </>
    );
  }

  return (
    <>
      <PageHeader title="Plans" subtitle="The prices and packages customers can buy for each product." action={addButton} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Plans" value={plans.items.length} hint="across all products" icon={Tags} loading={plans.status !== 'ready'} />
        <StatCard label="Live" value={count('active')} hint="on sale in the store" icon={Rocket} loading={plans.status !== 'ready'} />
        <StatCard label="Drafts" value={count('draft')} hint="not published yet" icon={FileEdit} loading={plans.status !== 'ready'} />
        <StatCard label="Archived" value={count('archived')} hint="no longer sold" icon={Archive} loading={plans.status !== 'ready'} />
      </div>

      {notice && (
        <p role={notice.kind === 'error' ? 'alert' : 'status'} className={notice.kind === 'error' ? 'rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 dark:border-red-400/30 dark:bg-red-400/15 dark:text-red-300' : 'rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-700 dark:border-green-400/30 dark:bg-green-400/15 dark:text-green-300'}>{notice.text}</p>
      )}
      {noProducts && <p className="rounded-lg border bg-muted px-4 py-2.5 text-sm text-muted-foreground">Plans belong to a product. Add a product first on the Products page.</p>}

      <Panel
        title={`All plans (${plans.items.length})`}
        action={
          <div className="flex flex-wrap gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search plans…" />
            <div className="w-44"><Select value={product} onChange={(e) => setProduct(e.target.value)} aria-label="Filter by product"><option value="all">All products</option>{products.items.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></div>
            <div className="w-36"><Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status"><option value="all">All statuses</option><option value="draft">Draft</option><option value="active">Live</option><option value="archived">Archived</option></Select></div>
          </div>
        }
      >
        <AsyncBoundary status={plans.status} error={plans.error} onRetry={plans.reload} isEmpty={!rows.length} emptyText={plans.items.length ? 'No plans match your filters.' : 'No plans yet. Add the first one to start selling a product.'} emptyIcon={Tags} emptyAction={!plans.items.length ? addButton : undefined}>
          <PlansTable rows={rows} productName={productName} onOpen={(p) => setDialog({ kind: p.status === 'archived' ? 'view' : 'edit', plan: p })} onPublish={setPublishing} onArchive={setArchiving} onDiscard={setDiscarding} />
        </AsyncBoundary>
      </Panel>

      {dialog && <PlanDialog key={dialog.kind === 'create' ? 'new' : `${dialog.kind}-${dialog.plan.id}`} mode={dialog} products={products.items} existingCodes={plans.items.map((p) => p.code)} onClose={() => setDialog(null)} />}
      {publishing && <PublishPlanDialog plan={publishing} productName={productName(publishing.productCode)} onClose={() => setPublishing(null)} />}
      <ConfirmDialog
        open={!!archiving}
        onOpenChange={(o) => { if (!o) setArchiving(null); }}
        title="Archive this plan?"
        description={`${archiving?.name ?? 'This plan'} will stop being sold. Customers who already have it are not affected. An archived plan cannot be made live again.`}
        confirmLabel="Archive"
        destructive
        onConfirm={() => void confirmArchive()}
      />
      <ConfirmDialog
        open={!!discarding}
        onOpenChange={(o) => { if (!o) setDiscarding(null); }}
        title="Discard this draft?"
        description={`${discarding?.name ?? 'This draft'} will be removed from the list. Its code stays reserved. Live plans cannot be discarded; archive them instead.`}
        confirmLabel="Discard"
        destructive
        onConfirm={() => void confirmDiscard()}
      />
    </>
  );
}
