import { useMemo, useState } from 'react';
import { CheckCircle2, Clock, Hourglass, Landmark, SearchCheck } from 'lucide-react';
import { useCan } from '@/app/AdminMe';
import { AsyncBoundary, Badge, Button, Notice, PageHeader, Panel, ReadOnlyNote, SearchInput, StatCard, Table, TBody, Td, Th, THead, Tabs, Tr } from '@/shared/ui';
import { aedText, dateText } from '@/shared/lib/money';
import { useAsync } from '@/shared/lib/useAsync';
import { listQueue, type ProformaStatus } from '../api';
import { ExceptionsPanel } from '../components/ExceptionsPanel';
import { ReviewSheet } from '../components/ReviewSheet';
import { statusLabel, statusVariant } from '../format';

type Tab = ProformaStatus | 'all' | 'exceptions';
const tabs: { key: Tab; label: string }[] = [
  { key: 'receipt_submitted', label: 'Needs review' }, { key: 'awaiting_second_approval', label: 'Second approval' }, { key: 'open', label: 'Awaiting payment' },
  { key: 'approved', label: 'Approved' }, { key: 'rejected', label: 'Rejected' }, { key: 'expired', label: 'Expired' }, { key: 'all', label: 'All' }, { key: 'exceptions', label: 'Exceptions' },
];
const emptyText: Record<Exclude<Tab, 'exceptions'>, string> = {
  receipt_submitted: 'Nothing to review. Receipts customers upload show up here.', awaiting_second_approval: 'No transfer is waiting for a second approver.',
  open: 'No proforma is waiting for payment.', approved: 'No approved transfers yet.', rejected: 'No rejected transfers.', expired: 'No expired proformas.', all: 'No bank transfers yet.',
};

/** Finance checks each receipt against the bank statement, then approves (opening the products) or rejects with a reason. */
export function BankTransfersPage() {
  const { manage } = useCan();
  const queue = useAsync(() => listQueue(), []);
  const [tab, setTab] = useState<Tab>('receipt_submitted');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rows = queue.data ?? [];
  const count = (s: ProformaStatus) => rows.filter((r) => r.status === s).length;
  const flash = (t: string) => { setNotice(t); window.setTimeout(() => setNotice(null), 6000); };

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((r) => tab === 'all' || r.status === tab)
      .filter((r) => !needle || [r.number, r.reference, r.organisation].some((v) => v.toLowerCase().includes(needle)));
  }, [rows, tab, q]);
  const outstanding = rows.filter((r) => r.status === 'open' || r.status === 'receipt_submitted' || r.status === 'awaiting_second_approval').reduce((s, r) => s + Math.round(Number(r.amountDue) * 100), 0) / 100;

  return (
    <>
      <PageHeader title="Bank transfers" subtitle="Match each receipt against the bank statement, then approve to open the products or reject with a reason." />
      {!manage && <ReadOnlyNote />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Needs review" value={count('receipt_submitted')} hint="receipt uploaded" icon={SearchCheck} />
        <StatCard label="Second approval" value={count('awaiting_second_approval')} hint="large amounts" icon={CheckCircle2} />
        <StatCard label="Awaiting payment" value={count('open')} hint="proforma issued" icon={Hourglass} />
        <StatCard label="Outstanding" value={aedText(outstanding)} hint="not yet confirmed" icon={Landmark} />
      </div>
      {notice && <Notice kind="ok">{notice}</Notice>}
      <Panel title="Transfers" action={tab !== 'exceptions' ? <SearchInput value={q} onChange={setQ} placeholder="Search proforma, reference, organisation…" /> : undefined}>
        <Tabs label="Filter by status" value={tab} onChange={setTab} tabs={tabs.map((t) => ({ ...t, count: t.key === 'exceptions' ? undefined : t.key === 'all' ? rows.length : count(t.key) }))} />
        {tab === 'exceptions' ? <ExceptionsPanel canManage={manage} onChanged={flash} onOpenProforma={setOpenId} /> : (
          <AsyncBoundary status={queue.status} error={queue.error} onRetry={queue.reload} isEmpty={!visible.length} emptyIcon={q ? SearchCheck : Clock} emptyText={q ? 'No transfers match your search.' : emptyText[tab]}>
            <Table>
              <THead><Tr className="hover:bg-transparent"><Th className="pl-6">Proforma</Th><Th>Organisation</Th><Th>Amount</Th><Th>Status</Th><Th>Receipt</Th><Th>Valid until</Th><Th className="pr-6 text-right">Actions</Th></Tr></THead>
              <TBody>
                {visible.map((r) => (
                  <Tr key={r.id}>
                    <Td className="pl-6"><p className="font-medium">{r.number}</p><p className="font-mono text-xs text-muted-foreground">{r.reference}</p></Td>
                    <Td>{r.organisation}</Td><Td>{aedText(r.amountDue)}</Td>
                    <Td><Badge variant={statusVariant[r.status]}>{statusLabel[r.status]}</Badge>{r.openExceptions > 0 && <Badge variant="warning" className="ml-1">{r.openExceptions} exception{r.openExceptions > 1 ? 's' : ''}</Badge>}</Td>
                    <Td className="text-muted-foreground">{r.receipt ? `Claims ${aedText(r.receipt.claimedAmount)}` : 'None yet'}</Td>
                    <Td className="whitespace-nowrap text-muted-foreground">{dateText(r.validUntil)}</Td>
                    <Td className="pr-6 text-right"><Button size="sm" variant={r.status === 'receipt_submitted' || r.status === 'awaiting_second_approval' ? 'default' : 'outline'} onClick={() => setOpenId(r.id)}>{manage && (r.status === 'receipt_submitted' || r.status === 'awaiting_second_approval') ? 'Review' : 'View'}</Button></Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </AsyncBoundary>
        )}
      </Panel>
      <ReviewSheet id={openId} canDecide={manage} onClose={() => setOpenId(null)} onChanged={(m) => { setOpenId(null); queue.reload(); flash(m); }} />
    </>
  );
}
