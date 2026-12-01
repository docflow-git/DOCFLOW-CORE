import { useCallback, useEffect, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { AsyncBoundary, Button, Input, PageHeader, Panel, SearchInput, Select } from '@/shared/ui';
import { emptyFilters, listAuditActions, listAuditLog, PAGE_SIZE, type AuditFilters, type AuditPage } from '../api';
import { actorLabel, AuditLogTable } from '../components/AuditLogTable';

type Load = { status: 'idle' | 'loading' | 'ready' | 'error'; data?: AuditPage; error?: string };
const targetTypes = ['organisation', 'subscription', 'plan', 'product', 'user', 'email'] as const;

/** Server-side filtering and paging: the log grows without limit, so the browser never holds all of it. */
export function AuditLogPage() {
  const [filters, setFilters] = useState<AuditFilters>(emptyFilters);
  const [applied, setApplied] = useState<AuditFilters>(emptyFilters); // `filters` with the search box debounced
  const [page, setPage] = useState(1);
  const [load, setLoad] = useState<Load>({ status: 'idle' });
  const [actions, setActions] = useState<string[]>([]);

  useEffect(() => { listAuditActions().then(setActions).catch(() => setActions([])); }, []);

  // Wait for a pause in typing before asking the API.
  useEffect(() => {
    const t = setTimeout(() => { setApplied(filters); setPage(1); }, filters.q === applied.q ? 0 : 350);
    return () => clearTimeout(t);
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchPage = useCallback(() => {
    let stale = false;
    setLoad((l) => ({ status: 'loading', data: l.data }));
    listAuditLog(applied, page)
      .then((data) => { if (!stale) setLoad({ status: 'ready', data }); })
      .catch((e) => { if (!stale) setLoad({ status: 'error', error: e instanceof Error ? e.message : 'Could not load the audit log' }); });
    return () => { stale = true; };
  }, [applied, page]);
  useEffect(() => fetchPage(), [fetchPage]);

  const set = (patch: Partial<AuditFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const data = load.data;
  const filtered = Object.values(applied).some(Boolean);
  // Keep showing the previous page while the next one loads, so the table does not flash.
  const status = load.status === 'loading' && data ? 'ready' : load.status;

  return (
    <>
      <PageHeader title="Audit log" subtitle="Who did what, and when. History can't be edited or deleted." />
      <Panel
        title={`Events${data ? ` (${data.total.toLocaleString('en-US')})` : ''}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={filters.q} onChange={(q) => set({ q })} placeholder="Search events…" />
            <div className="w-44"><Select value={filters.action} onChange={(e) => set({ action: e.target.value })} aria-label="Filter by action">
              <option value="">All actions</option>
              {actions.map((a) => <option key={a} value={a}>{a}</option>)}
            </Select></div>
            <div className="w-36"><Select value={filters.actorType} onChange={(e) => set({ actorType: e.target.value })} aria-label="Filter by actor">
              <option value="">All actors</option>
              {Object.entries(actorLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select></div>
            <div className="w-40"><Select value={filters.targetType} onChange={(e) => set({ targetType: e.target.value })} aria-label="Filter by target">
              <option value="">All targets</option>
              {targetTypes.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
            </Select></div>
            <Input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} aria-label="From date" className="w-40" />
            <Input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} aria-label="To date" className="w-40" />
            {filtered && <Button variant="ghost" size="sm" onClick={() => setFilters(emptyFilters)}>Clear</Button>}
          </div>
        }
      >
        <AsyncBoundary status={status} error={load.error} onRetry={fetchPage} isEmpty={!data?.items.length} emptyText={filtered ? 'No events match your filters.' : 'No events yet.'} emptyIcon={ScrollText}>
          {data && <AuditLogTable rows={data.items} />}
        </AsyncBoundary>
        {data && data.total > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t px-6 py-3 text-sm text-muted-foreground">
            <span>Page {data.page} of {data.totalPages}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || load.status === 'loading'} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button variant="outline" size="sm" disabled={page >= data.totalPages || load.status === 'loading'} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </Panel>
    </>
  );
}
