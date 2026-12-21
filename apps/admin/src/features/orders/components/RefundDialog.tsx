import { useEffect, useState } from 'react';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, Notice } from '@/shared/ui';
import { aedText } from '@/shared/lib/money';
import { useAction } from '@/shared/lib/useAsync';
import { useCan } from '@/app/AdminMe';
import { refundOrder } from '../api';
import { itemLabel, reasonValid, refundAllowed, refundBreakdown, totalsConsistent, type OrderDetail } from '../detail';

/** Full refund, shown line by line: card money goes back through Stripe, wallet credit returns to the wallet. Platform admin only. */
export function RefundDialog({ order, onClose, onDone }: { order: OrderDetail | null; onClose: () => void; onDone: (message: string) => void }) {
  const { manage } = useCan();
  const [reason, setReason] = useState('');
  const { pending, error, run, clearError } = useAction();
  useEffect(() => { if (order) { setReason(''); clearError(); } }, [order?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!order) return null;
  const b = refundBreakdown(order);
  const ok = refundAllowed(manage, order) && reasonValid(reason) && !pending;
  const go = () => void run(async () => {
    const r = await refundOrder(order.id, reason.trim());
    onDone(r.duplicate ? `${order.reference} was already refunded.` : `${order.reference} refunded. A credit note was issued.`);
    onClose();
  });
  return (
    <Dialog open onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader><DialogTitle>Refund order {order.reference}?</DialogTitle>
          <DialogDescription>The whole order is refunded, line by line. A credit note is issued, the subscription is cancelled and the coupon use is reversed. This cannot be undone.</DialogDescription></DialogHeader>
        <ul className="grid gap-1 text-sm">{order.items.map((i, n) => (
          <li key={i.id ?? n} className="flex justify-between gap-3"><span>{itemLabel(i)}</span>
            <span className="tabular-nums">{aedText(i.total)}{Number(i.walletApplied) > 0 && <span className="text-xs text-muted-foreground"> (wallet {aedText(i.walletApplied)})</span>}</span></li>))}</ul>
        <dl className="grid gap-1 border-t pt-3 text-sm">
          <div className="flex justify-between"><dt>Order total</dt><dd className="tabular-nums">{aedText(order.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Back to card / bank</dt><dd className="tabular-nums">{aedText(b.charged)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Back to wallet</dt><dd className="tabular-nums">{aedText(b.wallet)}</dd></div>
        </dl>
        {(!b.matchesTotal || !totalsConsistent(order)) && <Notice kind="error">The line amounts do not add up to the order total. Check with finance before refunding.</Notice>}
        {!manage && <Notice kind="error">Only a platform admin can refund an order.</Notice>}
        <Field id="refund-reason" label="Reason" help="Required. At least 3 characters. Kept in the audit log.">
          <textarea id="refund-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} disabled={!manage}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </Field>
        {error && <Notice kind="error">{error}</Notice>}
        <DialogFooter><Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button>
          <Button variant="destructive" onClick={go} disabled={!ok}>{pending ? 'Working…' : 'Refund order'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
