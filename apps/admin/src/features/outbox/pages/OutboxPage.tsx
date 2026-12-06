import { useCallback, useEffect, useState } from 'react';
import { Mail } from 'lucide-react';
import { AsyncBoundary, Button, Input, PageHeader, Panel, SearchInput, Select } from '@/shared/ui';
import { cn } from '@/shared/lib/cn';
import { emptyFilters, listEmailKinds, listEmails, PAGE_SIZE, type EmailFilters, type EmailItem, type EmailPage } from '../api';
import { kindLabel, statusLabel } from '../format';
import { EmailPanel } from '../components/EmailPanel';
import { EmailsTable } from '../components/EmailsTable';

type Load = { status: 'idle' | 'loading' | 'ready' | 'error'; data?: EmailPage; error?: string };
const statusTabs = [['', 'All'], ['pending', statusLabel.pending], ['sent', statusLabel.sent], ['failed', statusLabel.failed]] as const;

/** Emails the platform has to send (or has sent). Filtering and paging happen on the server: the table only grows. */
export function OutboxPage() {
  const [filters, setFilters] = useState<EmailFilters>(emptyFilters);
  const [applied, setApplied] = useState<EmailFilters>(emptyFilters); // `filters` with the search box debounced
  const [page, setPage] = useState(1);
  const [load, setLoad] = useState<Load>({ status: 'idle' });
  const [kinds, setKinds] = useState<string[]>([]);
  const [open, setOpen] = useState<EmailItem | null>(null);

  useEffect(() => { listEmailKinds().then(setKinds).catch(() => setKinds([])); }, []);

  useEffect(() => {
    const t = setTimeout(() => { setApplied(filters); setPage(1); }, filters.q === applied.q ? 0 : 350);
    return () => clearTimeout(t);
  }, [filters]); // eslint-disable-line react-hooks/exhaustive-deps

  const fetchPage = useCallback(() => {
    let stale = false;
    setLoad((l) => ({ status: 'loading', data: l.data }));
    listEmails(applied, page)
      .then((data) => { if (!stale) setLoad({ status: 'ready', data }); })
      .catch((e) => { if (!stale) setLoad({ status: 'error', error: e instanceof Error ? e.message : 'Could not load the outbox' }); });
    return () => { stale = true; };
  }, [applied, page]);
  useEffect(() => fetchPage(), [fetchPage]);

  const set = (patch: Partial<EmailFilters>) => setFilters((f) => ({ ...f, ...patch }));
  const data = load.data;
  const filtered = Object.values(applied).some(Boolean);
  const status = load.status === 'loading' && data ? 'ready' : load.status; // keep the old page on screen while the next loads

  return (
    <>
      <PageHeader title="Outbox" subtitle="Emails DocFlow sends to customers, and whether they arrived." />
      <Panel
        title={`Emails${data ? ` (${data.total.toLocaleString('en-US')})` : ''}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-md border p-0.5" role="group" aria-label="Filter by status">
              {statusTabs.map(([value, label]) => (
                <button
                  key={label}
                  aria-pressed={filters.status === value}
                  onClick={() => set({ status: value })}
                  className={cn(
                    'rounded px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                    filters.status === value ? 'bg-brand-soft text-brand dark:bg-[rgb(110_82_190)] dark:text-white' : 'text-muted-foreground hover:bg-muted',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <SearchInput value={filters.q} onChange={(q) => set({ q })} placeholder="Search email or organisation…" />
            <div className="w-44"><Select value={filters.kind} onChange={(e) => set({ kind: e.target.value })} aria-label="Filter by type">
              <option value="">All types</option>
              {kinds.map((k) => <option key={k} value={k}>{kindLabel(k)}</option>)}
            </Select></div>
            <Input type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} aria-label="From date" className="w-40" />
            <Input type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} aria-label="To date" className="w-40" />
            {filtered && <Button variant="ghost" size="sm" onClick={() => setFilters(emptyFilters)}>Clear</Button>}
          </div>
        }
      >
        <AsyncBoundary status={status} error={load.error} onRetry={fetchPage} isEmpty={!data?.items.length} emptyText={filtered ? 'No emails match your filters.' : 'No emails have been queued yet.'} emptyIcon={Mail}>
          {data && <EmailsTable rows={data.items} onOpen={setOpen} />}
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

      <EmailPanel email={open} onClose={() => setOpen(null)} onChanged={fetchPage} />
    </>
  );
}
