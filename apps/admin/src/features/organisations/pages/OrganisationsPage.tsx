import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { AsyncBoundary, Badge, PageHeader, Panel, SearchInput, Select, Sheet, SheetContent, SheetDescription, SheetTitle } from '@/shared/ui';
import { useList } from '@/app/useList';
import type { Organisation } from '@/shared/lib/mock-data';
import { loadOrganisations } from '../slice';
import { OrganisationsTable } from '../components/OrganisationsTable';
import { OrganisationMembersTab } from '../components/OrganisationMembersTab';

export function OrganisationsPage() {
  const orgs = useList('organisations', loadOrganisations);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Organisation | null>(null);
  const [tab, setTab] = useState<'details' | 'members'>('details');
  const open = (o: Organisation) => { setTab('details'); setSelected(o); };
  const [product, setProduct] = useState('');
  const productOptions = [...new Map(orgs.items.flatMap((o) => [...(o.firstProduct ? [o.firstProduct] : []), ...o.products]).map((p) => [p.code, p.name])).entries()];
  const rows = orgs.items.filter(
    (o) => `${o.name} ${o.code} ${o.owner} ${o.ownerEmail} ${o.id} ${o.ownerId}`.toLowerCase().includes(q.toLowerCase()) && (!product || o.productCodes.includes(product)),
  );

  return (
    <>
      <PageHeader title="Organisations" subtitle="Companies registered on DocFlow." />
      <Panel title={`All organisations (${orgs.items.length})`} action={
        <div className="flex items-center gap-2">
          <div className="w-44"><Select value={product} onChange={(e) => setProduct(e.target.value)} aria-label="Filter by product">
            <option value="">All products</option>
            {productOptions.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </Select></div>
          <SearchInput value={q} onChange={setQ} placeholder="Search organisations…" />
        </div>}>
        <AsyncBoundary {...orgs} onRetry={orgs.reload} isEmpty={!rows.length} emptyText={orgs.items.length ? 'No organisations match your search.' : 'No organisations yet.'} emptyIcon={Building2}>
          <OrganisationsTable rows={rows} onView={open} />
        </AsyncBoundary>
      </Panel>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        {/* One fixed width for both tabs, so the panel does not jump when switching. */}
        <SheetContent className="max-w-3xl overflow-y-auto">
          {selected && (
            <>
              <SheetTitle className="text-lg font-semibold">{selected.name}</SheetTitle>
              <SheetDescription className="font-mono text-xs text-muted-foreground">{selected.code}</SheetDescription>
              <div role="tablist" aria-label="Organisation" className="flex gap-1 border-b">
                {(['details', 'members'] as const).map((t) => (
                  <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                    className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${tab === t ? 'border-brand text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>
                    {t === 'details' ? 'Details' : 'Members'}
                  </button>
                ))}
              </div>
              {tab === 'members' ? (
                <OrganisationMembersTab
                  orgId={selected.id}
                  productNames={Object.fromEntries([...(selected.firstProduct ? [selected.firstProduct] : []), ...selected.products].map((p) => [p.code, p.name]))}
                />
              ) : (
              <dl className="grid grid-cols-2 gap-4 text-sm">
                {[['Owner', selected.owner], ['Owner email', selected.ownerEmail], ['Organisation ID', selected.id], ['User ID', selected.ownerId], ['Created', selected.created], ['First product', selected.firstProduct?.name ?? '—'], ['Subscribed products', selected.products.map((p) => p.name).join(', ') || '—'], ['Subscriptions', `${selected.activeSubscriptions} active`]].map(([k, v]) => (
                  <div key={String(k)}><dt className="text-xs uppercase tracking-wide text-muted-foreground">{k}</dt><dd className="mt-0.5 break-all font-medium">{v}</dd></div>
                ))}
                <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">TRN</dt><dd className="mt-1"><Badge variant={selected.trnVerified ? 'success' : 'warning'}>{selected.trnVerified ? 'Verified' : 'Pending'}</Badge></dd></div>
                <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Status</dt><dd className="mt-1"><Badge variant={selected.status === 'active' ? 'success' : 'danger'}>{selected.status === 'active' ? 'Active' : selected.status === 'closed' ? 'Closed' : 'Suspended'}</Badge></dd></div>
              </dl>
              )}
            </>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
