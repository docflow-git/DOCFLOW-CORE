import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { AsyncBoundary, Button, PageHeader, Panel, SearchInput } from '@/shared/ui';
import { num } from '@/shared/lib/format';
import { UserPanel } from '../components/UserPanel';
import { UsersTable } from '../components/UsersTable';
import type { AdminUser } from '../api';
import { useUsers } from '../useUsers';

const LIMIT = 20;

export function UsersPage() {
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminUser | null>(null);

  // Search the server 300 ms after typing stops, and go back to page 1 for each new search.
  useEffect(() => {
    const t = setTimeout(() => { setQ(input); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [input]);

  const users = useUsers({ q, page, limit: LIMIT });
  const data = users.data;
  const from = data && data.total ? (data.page - 1) * data.limit + 1 : 0;
  const to = data ? Math.min(data.page * data.limit, data.total) : 0;

  return (
    <>
      <PageHeader title="Users" subtitle="Customers who signed up to DocFlow, newest first. They appear here after their first visit to the store." />
      <Panel
        title={`All users${data ? ` (${num(data.total)})` : ''}`}
        action={<SearchInput value={input} onChange={setInput} placeholder="Search name or email…" />}
      >
        <AsyncBoundary
          status={users.status === 'loading' && data ? 'ready' : users.status}
          error={users.error}
          onRetry={users.reload}
          isEmpty={!data?.items.length}
          emptyText={q ? 'No users match your search.' : 'No users yet. They appear after their first visit to the store.'}
          emptyIcon={Users}
        >
          <div className={users.status === 'loading' ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <UsersTable rows={data?.items ?? []} onView={setSelected} />
          </div>
          {data && data.total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-3 text-sm text-muted-foreground">
              <span>Showing {from}–{to} of {num(data.total)}</span>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}><ChevronLeft className="h-4 w-4" /> Previous</Button>
                <span>Page {data.page} of {data.totalPages}</span>
                <Button variant="outline" size="sm" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
        </AsyncBoundary>
      </Panel>
      <UserPanel user={selected} onClose={() => setSelected(null)} />
    </>
  );
}
