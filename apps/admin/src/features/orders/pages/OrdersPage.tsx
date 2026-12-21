import { useMemo, useState } from 'react';
import { RotateCcw, ShoppingCart } from 'lucide-react';
import { useCan } from '@/app/AdminMe';
import { AsyncBoundary, Badge, Button, Notice, PageHeader, Panel, ReadOnlyNote, SearchInput, Select, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { aedText, dateTimeText, humanise } from '@/shared/lib/money';
import { useAsync } from '@/shared/lib/useAsync';
import { listOrders, type OrderRow } from '../api';
import type { OrderDetail } from '../detail';
import { OrderDrawer } from '../components/OrderDrawer';
import { RefundDialog } from '../components/RefundDialog';

const statuses = ['paid', 'partially_paid', 'pending_payment', 'refunded', 'expired', 'cancelled', 'failed'];
const variant = (s: string) => (s === 'paid' ? 'success' : s === 'partially_paid' || s.startsWith('pending') ? 'warning' : s === 'failed' ? 'danger' : 'neutral') as 'success' | 'warning' | 'danger' | 'neutral';
export const canRefund = (status: string) => status === 'paid' || status === 'partially_paid';

/** Store orders. A paid order can be refunded once: the API returns the money (card) or records it (bank), issues a credit note and reverses the coupon use and rewards. */
export function OrdersPage() {
  const { manage } = useCan();
  const [status, setStatus] = useState('');
  const orders = useAsync(() => listOrders(status || undefined), [status]);
  const [q, setQ] = useState('');
  const [refunding, setRefunding] = useState<OrderDetail | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const rows = useMemo(() => {
    const n = q.trim().toLowerCase();
    return (orders.data ?? []).filter((o) => !n || o.reference.toLowerCase().includes(n) || o.organisation.toLowerCase().includes(n));
  }, [orders.data, q]);

  return (
    <>
      <PageHeader title="Orders" subtitle="Everything customers bought in the store, and refunds." />
      {!manage && <ReadOnlyNote />}
      {notice && <Notice kind="ok">{notice}</Notice>}
      <Panel title={`Orders${orders.data ? ` (${orders.data.length})` : ''}`} action={
        <div className="flex flex-wrap items-center gap-2"><SearchInput value={q} onChange={setQ} placeholder="Search reference or organisation…" />
          <div className="w-44"><Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{statuses.map((s) => <option key={s} value={s}>{humanise(s)}</option>)}</Select></div></div>}>
        <AsyncBoundary status={orders.status} error={orders.error} onRetry={orders.reload} isEmpty={!rows.length} emptyIcon={ShoppingCart} emptyText={q || status ? 'No orders match your filters.' : 'No orders yet.'}>
          <Table>
            <THead><Tr className="hover:bg-transparent"><Th className="pl-6">Order</Th><Th>Organisation</Th><Th>Method</Th><Th>Total</Th><Th>Status</Th><Th>Created</Th>{manage && <Th className="pr-6 text-right">Actions</Th>}</Tr></THead>
            <TBody>{rows.map((o) => (
              <Tr key={o.id}>
                <Td className="pl-6 font-mono text-xs"><button type="button" className="underline-offset-2 hover:underline" onClick={() => setViewing(o.id)}>{o.reference}</button></Td><Td>{o.organisation}</Td><Td>{o.paymentMethod ? humanise(o.paymentMethod) : '—'}</Td><Td>{aedText(o.total)}</Td>
                <Td><Badge variant={variant(o.status)}>{humanise(o.status)}</Badge></Td><Td className="whitespace-nowrap text-muted-foreground">{dateTimeText(o.createdAt)}</Td>
                {manage && <Td className="pr-6 text-right">{canRefund(o.status) && <Button size="sm" variant="outline" onClick={() => setViewing(o.id)}><RotateCcw className="h-4 w-4" /> Review &amp; refund</Button>}</Td>}
              </Tr>))}</TBody>
          </Table>
        </AsyncBoundary>
      </Panel>
      <OrderDrawer orderId={viewing} onClose={() => setViewing(null)} onRefund={(o) => setRefunding(o)} />
      <RefundDialog order={refunding} onClose={() => setRefunding(null)} onDone={(m) => { setNotice(m); setViewing(null); orders.reload(); }} />
    </>
  );
}
