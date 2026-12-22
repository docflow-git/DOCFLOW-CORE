import { RotateCcw } from 'lucide-react';
import { useCan } from '@/app/AdminMe';
import { Badge, Button, ErrorState, LoadingRows, Notice, Sheet, SheetContent, SheetDescription, SheetTitle, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { aedText, dateTimeText, humanise } from '@/shared/lib/money';
import { useAsync } from '@/shared/lib/useAsync';
import { getOrder } from '../api';
import { itemLabel, refundAllowed, refundedTotal, totalsConsistent, type OrderDetail } from '../detail';

const Row = ({ k, v }: { k: string; v: string }) => <div className="flex justify-between text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="tabular-nums">{v}</dd></div>;

/** Order detail from GET /admin/billing/orders/:id. Refund opens the line-by-line dialog in the page. */
export function OrderDrawer({ orderId, onClose, onRefund }: { orderId: string | null; onClose: () => void; onRefund: (o: OrderDetail) => void }) {
  const { manage } = useCan();
  const d = useAsync(() => (orderId ? getOrder(orderId) : Promise.resolve(null)), [orderId]);
  const o = d.data;
  return (
    <Sheet open={!!orderId} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="max-w-2xl overflow-y-auto">
        <SheetTitle>Order {o?.reference ?? ''}</SheetTitle>
        <SheetDescription>{o ? `${o.organisation} · ${humanise(o.status)}` : 'Loading order…'}</SheetDescription>
        {d.status === 'loading' && !o && <LoadingRows />}
        {d.status === 'error' && <ErrorState message={d.error ?? 'Could not load the order.'} onRetry={d.reload} />}
        {o && (
          <div className="grid gap-5">
            <div className="flex items-center gap-2"><Badge variant="neutral">{humanise(o.status)}</Badge><span className="text-sm text-muted-foreground">{o.paymentMethod ? humanise(o.paymentMethod) : 'No payment method'} · {dateTimeText(o.createdAt)}</span>
              {refundAllowed(manage, o) && <Button size="sm" variant="outline" className="ml-auto" onClick={() => onRefund(o)}><RotateCcw className="h-4 w-4" /> Refund</Button>}</div>
            {!totalsConsistent(o) && <Notice kind="error">The order totals do not add up. Check before refunding.</Notice>}
            <Table>
              <THead><Tr className="hover:bg-transparent"><Th>Item</Th><Th>Net</Th><Th>VAT</Th><Th>Total</Th><Th>Status</Th></Tr></THead>
              <TBody>{o.items.map((i, n) => (
                <Tr key={i.id ?? n}><Td>{itemLabel(i)}{i.failureReason && <div className="text-xs text-destructive">{i.failureReason}</div>}</Td>
                  <Td>{aedText(i.net)}{Number(i.discount) > 0 && <div className="text-xs text-muted-foreground">−{aedText(i.discount)} discount</div>}</Td><Td>{aedText(i.vat)}</Td><Td>{aedText(i.total)}</Td><Td>{humanise(i.status)}</Td></Tr>))}</TBody>
            </Table>
            <dl className="grid gap-1 border-t pt-3">
              <Row k="Subtotal" v={aedText(o.subtotal)} />
              <Row k={`Discount${o.couponCode || o.couponName ? ` (${o.couponCode ?? o.couponName})` : ''}`} v={`−${aedText(o.discountTotal)}`} />
              <Row k={`VAT (${Number(o.vatRate) <= 1 ? Number(o.vatRate) * 100 : Number(o.vatRate)}%)`} v={aedText(o.vatTotal)} />
              <Row k="Total" v={aedText(o.total)} /><Row k="Wallet applied" v={aedText(o.walletApplied)} /><Row k="Due now" v={aedText(o.dueNow)} />
              {o.creditNotes.length > 0 && <Row k="Refunded (credit notes)" v={aedText(refundedTotal(o))} />}
            </dl>
            {o.transactions.length > 0 && <section><h3 className="mb-1 text-sm font-semibold">Transactions</h3><ul className="text-sm">{o.transactions.map((t) => <li key={t.id}>{o.currency ?? 'AED'} {aedText(t.amountPaid)} · {humanise(t.status)}{t.invoiceNumber ? ` · ${t.invoiceNumber}` : ''}</li>)}</ul></section>}
            {o.creditNotes.length > 0 && <section><h3 className="mb-1 text-sm font-semibold">Credit notes</h3><ul className="text-sm">{o.creditNotes.map((c) => <li key={c.number}>{c.number} · {aedText(c.amount)} · {dateTimeText(c.createdAt)}</li>)}</ul></section>}
            <section><h3 className="mb-1 text-sm font-semibold">History</h3>
              {o.audit.length === 0 ? <p className="text-sm text-muted-foreground">No history yet.</p> : <ul className="text-sm">{o.audit.map((a, n) => <li key={n}>{dateTimeText(a.createdAt)} · {humanise(a.action.replace(/\./g, '_'))} ({a.actorType}){a.reason ? ` — ${a.reason}` : ''}</li>)}</ul>}</section>
          </div>)}
      </SheetContent>
    </Sheet>
  );
}
