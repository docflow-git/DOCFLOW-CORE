import { useCallback, useEffect, useState } from 'react';
import { Receipt } from 'lucide-react';
import { AsyncBoundary, Button, Input, PageHeader, Panel, SearchInput, Select } from '@/shared/ui';
import { emptyFilters, listTransactions, PAGE_SIZE, type TransactionFilters, type TransactionPage } from '../api';
import { statusLabel, TransactionsTable } from '../components/TransactionsTable';

type Load = { status: 'idle' | 'loading' | 'ready' | 'error'; data?: TransactionPage; error?: string };

/** Server-side filtering and paging, like the audit log: the list only grows. */
export function TransactionsPage() {
  const [filters, setFilters] = useState<TransactionFilters>(emptyFilters);
  const [applied, setApplied] = useState<TransactionFilters>(emptyFilters); // `filters` with the search box debounced
  const [page, setPage] = useState(1);
  const [load, setLoad] = useState<Load>({ status: 'idle' });

  // Wait for a pause in typing before asking the API.
  useEffect(() => {
    const t = setTimeout(() => { setApplied(filters); setPage(1); }, filters.q === applied.q ? 0 : 350);
    return () => clearTimeout(t);
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchPage = useCallback(() => {
    let stale = false;
    setLoad((l) => ({ status: 'loading', data: l.data }));
    listTransactions(applied, page)
      .then((data) => { if (!stale) setLoad({ status: 'ready', data }); })
      .catch((e) => { if (!stale) setLoad({ status: 'error', error: e instanceof Error ? e.message : 'Could not load transactions' }); });
    return () => { stale = true; };
  }, [applied, page]);
  useEffect(() => fetchPage(), [fetchPage]);

  const set = (patch: Partial<TransactionFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const data = load.data;
  const filtered = Object.values(applied).some(Boolean);
  const status = load.status === 'loading' && data ? 'ready' : load.status; // keep the old page visible while the next loads

  return (
    <>
      <PageHeader title="Transactions" subtitle="Every subscription invoice and whether it was paid." />
      <Panel
        title={`All transactions${data ? ` (${data.total.toLocaleString('en-US')})` : ''}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={filters.q} onChange={(q) => set({ q })} placeholder="Search invoices…" />
            <div className="w-36"><Select value={filters.status} onChange={(e) => set({ status: e.target.value })} aria-label="Filter by status">
              <option value="">All statuses</option>
              {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select></div>
            <Input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} aria-label="From date" className="w-40" />
            <Input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} aria-label="To date" className="w-40" />
            {filtered && <Button variant="ghost" size="sm" onClick={() => setFilters(emptyFilters)}>Clear</Button>}
          </div>
        }
      >
        <AsyncBoundary status={status} error={load.error} onRetry={fetchPage} isEmpty={!data?.items.length} emptyText={filtered ? 'No transactions match your filters.' : 'No transactions yet.'} emptyIcon={Receipt}>
          {data && <TransactionsTable rows={data.items} />}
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
