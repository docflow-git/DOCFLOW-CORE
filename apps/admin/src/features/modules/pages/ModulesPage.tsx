import { useState } from 'react';
import { Archive, ArchiveRestore, Pencil, Plus, Puzzle, Send } from 'lucide-react';
import { useCan } from '@/app/AdminMe';
import { useList } from '@/app/useList';
import { loadProducts } from '@/features/products/slice';
import { ActionDialog, AsyncBoundary, Badge, Button, Notice, PageHeader, Panel, ReadOnlyNote, Select, Table, TBody, Td, Th, THead, Tabs, Tr } from '@/shared/ui';
import { aedText } from '@/shared/lib/money';
import { useAsync } from '@/shared/lib/useAsync';
import { archiveExtra, listExtras, publishExtra, restoreExtra, type Extra } from '../api';
import { ExtraDialog } from '../components/ExtraDialog';
import { PlanMatrix } from '../components/PlanMatrix';

const kindLabel = { module: 'Module', addon: 'Add-on', one_time_fee: 'One-time fee' } as const;
const variant = { draft: 'warning', active: 'success', archived: 'neutral' } as const;

/** Modules, add-ons and fees per product, and what each plan gets of them. Archive only, no delete; an archived item can be restored to draft. */
type StatusAction = 'publish' | 'archive' | 'restore';
const ACTION = {
  publish: { title: 'Publish', done: 'published', description: 'It becomes available in the store for the plans you enable it on.', run: publishExtra },
  archive: { title: 'Archive', done: 'archived', description: 'It is no longer offered to new customers. Subscriptions that already have it keep it. You can restore it later.', run: archiveExtra },
  restore: { title: 'Restore', done: 'restored to draft', description: 'It goes back to draft. It is not in the store until you publish it again. Its plan settings are kept.', run: restoreExtra },
} as const;
export function ModulesPage() {
  const { manage } = useCan();
  const products = useList('products', loadProducts);
  const [picked, setPicked] = useState('');
  const productCode = picked || products.items[0]?.code || '';
  const [tab, setTab] = useState<'items' | 'plans'>('items');
  const extras = useAsync(() => (productCode ? listExtras(productCode) : Promise.resolve([])), [productCode]);
  const [dialog, setDialog] = useState<{ kind: 'create' } | { kind: 'edit'; extra: Extra } | null>(null);
  const [confirm, setConfirm] = useState<{ extra: Extra; action: StatusAction } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const flash = (t: string) => { setNotice(t); window.setTimeout(() => setNotice(null), 5000); };
  const rows = extras.data ?? [];

  return (
    <>
      <PageHeader title="Modules and add-ons" subtitle="What each product sells besides its plans, and which plans include or charge for it."
        action={manage && tab === 'items' && productCode && <Button onClick={() => setDialog({ kind: 'create' })}><Plus className="h-4 w-4" /> New item</Button>} />
      {!manage && <ReadOnlyNote />}
      {notice && <Notice kind="ok">{notice}</Notice>}
      <Panel title="Catalogue" action={
        <div className="w-56"><Select aria-label="Product" value={productCode} onChange={(e) => setPicked(e.target.value)} disabled={!products.items.length}>
          {products.items.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></div>}>
        <Tabs label="Items or plans" value={tab} onChange={setTab} tabs={[{ key: 'items', label: 'Items', count: rows.length }, { key: 'plans', label: 'Per plan' }]} />
        {!productCode ? <AsyncBoundary status={products.status} error={products.error} onRetry={products.reload} isEmpty emptyText="No products yet." emptyIcon={Puzzle}><span /></AsyncBoundary>
          : tab === 'plans' ? <PlanMatrix productCode={productCode} canManage={manage} /> : (
          <AsyncBoundary status={extras.status} error={extras.error} onRetry={extras.reload} isEmpty={!rows.length} emptyIcon={Puzzle} emptyText="No modules, add-ons or fees for this product yet."
            emptyAction={manage && <Button size="sm" onClick={() => setDialog({ kind: 'create' })}><Plus className="h-4 w-4" /> New item</Button>}>
            <Table>
              <THead><Tr className="hover:bg-transparent"><Th className="pl-6">Item</Th><Th>Kind</Th><Th>Monthly</Th><Th>Yearly</Th><Th>Status</Th>{manage && <Th className="pr-6 text-right">Actions</Th>}</Tr></THead>
              <TBody>{rows.map((x) => (
                <Tr key={x.id}>
                  <Td className="pl-6"><p className="font-medium">{x.name}</p><p className="font-mono text-xs text-muted-foreground">{x.code}</p></Td>
                  <Td>{kindLabel[x.kind]}</Td><Td>{aedText(x.priceMonthly)}</Td><Td>{x.priceYearly ? aedText(x.priceYearly) : 'No yearly option'}</Td>
                  <Td><Badge variant={variant[x.status]}>{x.status === 'active' ? 'Published' : x.status === 'draft' ? 'Draft' : 'Archived'}</Badge></Td>
                  {manage && <Td className="pr-6"><div className="flex justify-end gap-1">
                    {x.status !== 'archived' && <Button variant="ghost" size="icon" aria-label={`Edit ${x.name}`} onClick={() => setDialog({ kind: 'edit', extra: x })}><Pencil className="h-4 w-4" /></Button>}
                    {x.status === 'draft' && <Button variant="ghost" size="icon" aria-label={`Publish ${x.name}`} onClick={() => setConfirm({ extra: x, action: 'publish' })}><Send className="h-4 w-4" /></Button>}
                    {x.status === 'archived' && <Button variant="ghost" size="icon" aria-label={`Restore ${x.name}`} title="Restore to draft" onClick={() => setConfirm({ extra: x, action: 'restore' })}><ArchiveRestore className="h-4 w-4" /></Button>}
                    {x.status !== 'archived' && <Button variant="ghost" size="icon" aria-label={`Archive ${x.name}`} onClick={() => setConfirm({ extra: x, action: 'archive' })}><Archive className="h-4 w-4" /></Button>}
                  </div></Td>}
                </Tr>))}</TBody>
            </Table>
          </AsyncBoundary>)}
      </Panel>
      <ExtraDialog productCode={productCode} mode={dialog} onClose={() => setDialog(null)} onSaved={(m) => { setDialog(null); extras.reload(); flash(m); }} />
      <ActionDialog open={!!confirm} onClose={() => setConfirm(null)} destructive={confirm?.action === 'archive'}
        title={`${confirm ? ACTION[confirm.action].title : ''} ${confirm?.extra.name ?? ''}?`} confirmLabel={confirm ? ACTION[confirm.action].title : ''}
        description={confirm ? ACTION[confirm.action].description : ''}
        onConfirm={async () => { if (!confirm) return; await ACTION[confirm.action].run(confirm.extra.id); extras.reload(); flash(`${confirm.extra.name} ${ACTION[confirm.action].done}.`); }} />
    </>
  );
}
