import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Hourglass, Landmark, SearchCheck } from 'lucide-react';
import { useCan } from '@/app/AdminMe';
import { cn } from '@/shared/lib/cn';
import { EmptyState, PageHeader, Panel, SearchInput, StatCard } from '@/shared/ui';
import { BankTransfersTable } from '../components/BankTransfersTable';
import { ReviewSheet, type ApproveInput } from '../components/ReviewSheet';
import { aed2, isOverdue, sampleTransfers, type BankTransfer, type TransferStatus } from '../data';

type Tab = TransferStatus | 'all';
const tabs: { key: Tab; label: string }[] = [
  { key: 'review', label: 'Needs review' },
  { key: 'awaiting', label: 'Awaiting payment' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'all', label: 'All' },
];
const emptyText: Record<Tab, string> = {
  review: 'Nothing to review. Transfers customers report as paid show up here.',
  awaiting: 'No proforma invoices are waiting for payment.',
  approved: 'No approved transfers yet.',
  rejected: 'No rejected transfers.',
  all: 'No bank transfers yet.',
};

/**
 * Finance checks bank-transfer orders against the bank statement and approves them (activating the products) or rejects them.
 * UI only for now: the data is sample data and every decision lives in page state until the API exists.
 */
export function BankTransfersPage() {
  const { manage } = useCan();
  const [rows, setRows] = useState<BankTransfer[]>(sampleTransfers);
  const [tab, setTab] = useState<Tab>('review');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const count = (s: TransferStatus) => rows.filter((r) => r.status === s).length;
  const overdue = rows.filter(isOverdue);
  const thisMonth = rows.filter((r) => r.status === 'approved' && r.decision && new Date(r.decision.at).getMonth() === new Date().getMonth());
  const outstanding = rows.filter((r) => r.status === 'awaiting' || r.status === 'review').reduce((s, r) => s + r.total, 0);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows
      .filter((r) => tab === 'all' || r.status === tab)
      .filter((r) => !needle || [r.proforma, r.orderNumber, r.organisation.name, r.organisation.publicCode, r.billingEmail].some((v) => v.toLowerCase().includes(needle)))
      // Oldest first while open: the longest-waiting customer is handled first.
      .sort((a, b) => (tab === 'review' || tab === 'awaiting' ? a.issuedAt.localeCompare(b.issuedAt) : b.issuedAt.localeCompare(a.issuedAt)));
  }, [rows, tab, q]);

  const flash = (text: string) => { setNotice(text); window.setTimeout(() => setNotice(null), 4000); };
  const update = (id: string, patch: Partial<BankTransfer>) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const approve = (t: BankTransfer, i: ApproveInput) => {
    update(t.id, { status: 'approved', decision: { by: 'You', at: new Date().toISOString(), amountReceived: i.amountReceived, bankReference: i.bankReference, valueDate: i.valueDate, note: i.note || undefined } });
    setOpenId(null);
    flash(`${t.proforma} approved. ${t.organisation.name} now has access.`);
  };
  const reject = (t: BankTransfer, reason: string, note: string) => {
    update(t.id, { status: 'rejected', decision: { by: 'You', at: new Date().toISOString(), reason, note: note || undefined } });
    setOpenId(null);
    flash(`${t.proforma} rejected. The customer was told why.`);
  };
  const remind = (t: BankTransfer) => flash(`Reminder sent to ${t.billingEmail}.`);

  const opened = rows.find((r) => r.id === openId) ?? null;

  return (
    <>
      <PageHeader title="Bank transfers" subtitle="Match bank-transfer orders against the statement, then approve to activate them or reject." />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Needs review" value={count('review')} hint="customer reported as paid" icon={SearchCheck} />
        <StatCard label="Awaiting payment" value={count('awaiting')} hint={`${overdue.length} overdue`} icon={Hourglass} />
        <StatCard label="Outstanding" value={aed2(outstanding)} hint="open proforma invoices" icon={Landmark} />
        <StatCard label="Approved this month" value={thisMonth.length} hint={aed2(thisMonth.reduce((s, r) => s + (r.decision?.amountReceived ?? r.total), 0))} icon={CheckCircle2} />
      </div>

      {notice && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800 dark:border-green-400/30 dark:bg-green-400/15 dark:text-green-200">
          <CheckCircle2 className="h-4 w-4" aria-hidden /> {notice}
        </p>
      )}

      <Panel
        title="Transfers"
        action={<SearchInput value={q} onChange={setQ} placeholder="Search proforma, order, organisation…" />}
      >
        <div role="tablist" aria-label="Filter by status" className="flex gap-1 overflow-x-auto border-b px-4">
          {tabs.map(({ key, label }) => {
            const n = key === 'all' ? rows.length : count(key);
            const active = tab === key;
            return (
              <button
                key={key} type="button" role="tab" aria-selected={active} onClick={() => setTab(key)}
                className={cn('-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-3 py-3 text-sm font-medium transition-colors',
                  active ? 'border-brand text-ink' : 'border-transparent text-muted-foreground hover:text-ink')}
              >
                {label}
                <span className={cn('rounded-full px-2 py-0.5 text-xs', active ? 'bg-brand-soft text-brand' : 'bg-muted text-muted-foreground')}>{n}</span>
              </button>
            );
          })}
        </div>
        {visible.length
          ? <BankTransfersTable rows={visible} onOpen={(t) => setOpenId(t.id)} />
          : <EmptyState icon={q ? SearchCheck : Clock} text={q ? 'No transfers match your search.' : emptyText[tab]} />}
      </Panel>

      <ReviewSheet transfer={opened} canDecide={manage} onClose={() => setOpenId(null)} onApprove={approve} onReject={reject} onRemind={remind} />
    </>
  );
}
