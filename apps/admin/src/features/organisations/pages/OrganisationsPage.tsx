import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { AsyncBoundary, Badge, ConfirmDialog, PageHeader, Panel, SearchInput, Sheet, SheetContent, SheetDescription, SheetTitle } from '@/shared/ui';
import { useAppDispatch } from '@/app/store';
import { useList } from '@/app/useList';
import type { Organisation } from '@/shared/lib/mock-data';
import { loadOrganisations, patchOrganisations } from '../slice';
import { OrganisationsTable } from '../components/OrganisationsTable';

export function OrganisationsPage() {
  const dispatch = useAppDispatch();
  const orgs = useList('organisations', loadOrganisations);
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Organisation | null>(null);
  const [toToggle, setToToggle] = useState<Organisation | null>(null);
  const rows = orgs.items.filter((o) => `${o.name} ${o.code} ${o.owner}`.toLowerCase().includes(q.toLowerCase()));
  const suspending = toToggle?.status === 'active';

  return (
    <>
      <PageHeader title="Organisations" subtitle="Companies registered on DocFlow." />
      <Panel title={`All organisations (${orgs.items.length})`} action={<SearchInput value={q} onChange={setQ} placeholder="Search organisations…" />}>
        <AsyncBoundary {...orgs} onRetry={orgs.reload} isEmpty={!rows.length} emptyText={orgs.items.length ? 'No organisations match your search.' : 'No organisations yet.'} emptyIcon={Building2}>
          <OrganisationsTable rows={rows} onView={setSelected} onToggleSuspend={setToToggle} />
        </AsyncBoundary>
      </Panel>

      <Sheet open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <SheetContent>
          {selected && (
            <>
              <SheetTitle className="text-lg font-semibold">{selected.name}</SheetTitle>
              <SheetDescription className="font-mono text-xs text-muted-foreground">{selected.code}</SheetDescription>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                {[['Owner', selected.owner], ['Created', selected.created], ['Users', selected.users], ['Products', selected.products]].map(([k, v]) => (
                  <div key={String(k)}><dt className="text-xs uppercase tracking-wide text-muted-foreground">{k}</dt><dd className="mt-0.5 font-medium">{v}</dd></div>
                ))}
                <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">TRN</dt><dd className="mt-1"><Badge variant={selected.trnVerified ? 'success' : 'warning'}>{selected.trnVerified ? 'Verified' : 'Pending'}</Badge></dd></div>
                <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Status</dt><dd className="mt-1"><Badge variant={selected.status === 'active' ? 'success' : 'danger'}>{selected.status === 'active' ? 'Active' : 'Suspended'}</Badge></dd></div>
              </dl>
            </>
          )}
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={!!toToggle}
        onOpenChange={(o) => !o && setToToggle(null)}
        title={suspending ? `Suspend ${toToggle?.name}?` : `Reactivate ${toToggle?.name}?`}
        description={suspending ? 'Their users lose access to every DocFlow product until you reactivate them.' : 'Their users regain access to their products.'}
        confirmLabel={suspending ? 'Suspend' : 'Reactivate'}
        destructive={suspending}
        onConfirm={() => toToggle && dispatch(patchOrganisations({ id: toToggle.id, changes: { status: suspending ? 'suspended' : 'active' } }))}
      />
    </>
  );
}
