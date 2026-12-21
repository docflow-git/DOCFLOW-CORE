import { useEffect, useState } from 'react';
import { Download, Eye, FileText, ShieldAlert } from 'lucide-react';
import { useAdminMe } from '@/app/AdminMe';
import { getBillingSettings } from '@/features/billing-settings/api';
import { ActionDialog, Badge, Button, ErrorState, Field, Input, LoadingRows, Notice, Sheet, SheetContent, SheetDescription, SheetTitle } from '@/shared/ui';
import { aedText, dateText, dateTimeText, humanise } from '@/shared/lib/money';
import { useAction, useAsync } from '@/shared/lib/useAsync';
import { approveTransfer, downloadReceipt, getDetail, rejectTransfer, resolveException, type Receipt } from '../api';
import { approveCheck, needsSecondApproval } from '../rules';
import { statusLabel, statusVariant } from '../format';

/** The receipt, fetched with the staff token and shown from a temporary in-memory URL (never a public link). */
function ReceiptViewer({ receipt }: { receipt: Receipt }) {
  const [url, setUrl] = useState<string | null>(null);
  const { pending, error, run } = useAction();
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { setUrl(null); }, [receipt.id]);
  const isImage = receipt.contentType.startsWith('image/');
  const view = () => void run(async () => { const { blob } = await downloadReceipt(receipt.id); setUrl(URL.createObjectURL(blob)); });
  const save = () => void run(async () => {
    const { blob, name } = await downloadReceipt(receipt.id);
    const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = name; a.click(); URL.revokeObjectURL(u);
  });
  return (
    <div className="grid gap-2 rounded-lg border p-3 text-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><p className="flex items-center gap-2 font-medium"><FileText className="h-4 w-4 shrink-0" /><span className="truncate">{receipt.originalName}</span></p>
          <p className="text-xs text-muted-foreground">{(receipt.sizeBytes / 1024).toFixed(0)} KB · uploaded {dateTimeText(receipt.uploadedAt)}</p></div>
        <Badge variant={receipt.scanStatus === 'clean' ? 'success' : receipt.scanStatus === 'failed' ? 'danger' : 'warning'}>Scan: {receipt.scanStatus}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">Customer states: {aedText(receipt.claimedAmount)}{receipt.claimedReference ? ` · ref ${receipt.claimedReference}` : ' · no reference'}{receipt.payerName ? ` · payer ${receipt.payerName}` : ''}. This is a claim, not proof: check the bank statement.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={view} disabled={pending}><Eye className="h-4 w-4" /> {pending ? 'Loading…' : url ? 'Reload' : 'View receipt'}</Button>
        <Button size="sm" variant="outline" onClick={save} disabled={pending}><Download className="h-4 w-4" /> Download</Button>
      </div>
      {error && <Notice kind="error">{error}</Notice>}
      {url && (isImage
        ? <img src={url} alt={`Receipt ${receipt.originalName}`} className="max-h-96 w-full rounded border object-contain" />
        : <iframe src={url} title={`Receipt ${receipt.originalName}`} sandbox="" className="h-96 w-full rounded border" />)}
    </div>
  );
}

interface Props { id: string | null; canDecide: boolean; onClose: () => void; onChanged: (message: string) => void }

export function ReviewSheet({ id, canDecide, onClose, onChanged }: Props) {
  const { me } = useAdminMe();
  const detail = useAsync(() => (id ? getDetail(id) : Promise.reject(new Error('none'))), [id]);
  const settings = useAsync(getBillingSettings, []);
  const [amount, setAmount] = useState('');
  const [refMatched, setRefMatched] = useState(false);
  const [credit, setCredit] = useState(false);
  const [comment, setComment] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [resolving, setResolving] = useState<string | null>(null);
  const approve = useAction();
  const d = detail.data;

  useEffect(() => { if (d) { setAmount(d.amount_due); setRefMatched(false); setCredit(false); setComment(''); approve.clearError(); } }, [d?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!id) return null;

  const receipt = d?.receipts[0];
  const threshold = settings.data?.secondApprovalThreshold ?? null;
  const second = d ? needsSecondApproval(d.amount_due, threshold) : false;
  const first = d?.decisions.find((x) => x.decision === 'approve');
  const iApprovedFirst = !!me && !!first && first.actor === me.sub && d?.status === 'awaiting_second_approval';
  const check = d ? approveCheck({ status: d.status, amountDue: d.amount_due, confirmed: amount, referenceMatched: refMatched, creditExcess: credit, openExceptions: d.exceptions.filter((e) => e.status === 'open').length, scanStatus: receipt?.scanStatus ?? null, iApprovedFirst }) : null;
  const actionable = !!d && ['receipt_submitted', 'awaiting_second_approval'].includes(d.status);
  const canReject = !!d && ['open', 'receipt_submitted', 'awaiting_second_approval'].includes(d.status);

  const doApprove = () => void approve.run(async () => {
    const r = await approveTransfer(id, { amountConfirmed: amount, referenceMatched: refMatched, creditExcess: credit, ...(comment.trim() ? { comment: comment.trim() } : {}) });
    onChanged(r.status === 'approved' ? `${d?.number} approved. Products are now open.` : `${d?.number}: first approval recorded. A different approver must confirm.`);
  });

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="max-w-xl overflow-y-auto">
        <SheetTitle className="text-lg font-semibold">{d?.number ?? 'Bank transfer'}</SheetTitle>
        <SheetDescription className="text-sm text-muted-foreground">Check the receipt against the bank statement, then approve or reject.</SheetDescription>
        {detail.status === 'loading' && !d ? <LoadingRows rows={6} />
          : detail.status === 'error' ? <ErrorState message={detail.error ?? 'Could not load this transfer'} onRetry={detail.reload} />
          : d && check && (
          <div className="grid gap-4">
            <dl className="grid gap-1.5 text-sm">
              {([['Organisation', d.organisation], ['Payment reference', d.public_ref], ['Amount due', aedText(d.amount_due)], ['of which VAT', aedText(d.vat_amount)], ['Valid until', dateText(d.valid_until)]] as const).map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4"><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></div>))}
              <div className="flex justify-between gap-4"><dt className="text-muted-foreground">Status</dt><dd><Badge variant={statusVariant[d.status]}>{statusLabel[d.status]}</Badge></dd></div>
            </dl>
            {d.lines.length > 0 && <ul className="divide-y rounded-lg border text-sm">{d.lines.map((l, i) => <li key={i} className="flex justify-between px-3 py-1.5"><span>{l.description}</span><span>{aedText(l.total)}</span></li>)}</ul>}

            {second && <Notice kind="info">This amount is at or above AED {threshold}. It needs <b>two different approvers</b>.{d.status === 'awaiting_second_approval' ? ' The first approval is recorded; a second person must confirm.' : ' Your approval will be the first.'}</Notice>}

            <section className="grid gap-2"><h3 className="text-sm font-semibold">Receipt</h3>
              {d.receipts.length ? d.receipts.map((r) => <ReceiptViewer key={r.id} receipt={r} />) : <p className="text-sm text-muted-foreground">No receipt uploaded yet.</p>}
            </section>

            {d.exceptions.length > 0 && (
              <section className="grid gap-2"><h3 className="flex items-center gap-2 text-sm font-semibold"><ShieldAlert className="h-4 w-4" /> Exceptions</h3>
                <ul className="divide-y rounded-lg border text-sm">{d.exceptions.map((e) => (
                  <li key={e.id} className="flex items-center justify-between gap-2 px-3 py-2">
                    <div><p className="font-medium">{humanise(e.type)} <Badge variant={e.status === 'open' ? 'warning' : 'neutral'}>{e.status}</Badge></p>
                      <p className="text-xs text-muted-foreground">Claimed {aedText(e.claimedAmount)} · expected {aedText(e.expectedAmount)}{e.note ? ` · ${e.note}` : ''}</p></div>
                    {canDecide && e.status === 'open' && <Button size="sm" variant="outline" onClick={() => setResolving(e.id)}>Resolve</Button>}
                  </li>))}</ul></section>
            )}

            {d.decisions.length > 0 && (
              <section className="grid gap-1"><h3 className="text-sm font-semibold">Decisions</h3>
                <ul className="text-sm">{d.decisions.map((x, i) => <li key={i} className="text-muted-foreground">{humanise(x.decision)} · {dateTimeText(x.createdAt)}{x.actor === me?.sub ? ' · you' : ''}{x.comment ? ` · “${x.comment}”` : ''}</li>)}</ul></section>
            )}

            {canDecide && actionable && (
              <section className="grid gap-3 border-t pt-4"><h3 className="text-sm font-semibold">Decision</h3>
                <Field id="ap-amount" label="Amount that reached the bank (AED)" help="From the bank statement, not the customer’s claim.">
                  <Input id="ap-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </Field>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[rgb(var(--brand))]" checked={refMatched} onChange={(e) => setRefMatched(e.target.checked)} /> The payment reference {d.public_ref} matches the bank statement</label>
                {check.excess && <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[rgb(var(--brand))]" checked={credit} onChange={(e) => setCredit(e.target.checked)} /> Credit the excess to the customer’s wallet</label>}
                <Field id="ap-comment" label="Comment" help="Optional for approval. Kept in the audit log."><Input id="ap-comment" maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} /></Field>
                {check.blocked && <p className="text-xs text-muted-foreground" role="note">{check.blocked}</p>}
                {approve.error && <Notice kind="error">{approve.error}</Notice>}
                <div className="flex justify-end gap-2">
                  <Button variant="destructive" onClick={() => setRejecting(true)} disabled={approve.pending || !canReject}>Reject</Button>
                  <Button onClick={doApprove} disabled={approve.pending || !!check.blocked}>{approve.pending ? 'Approving…' : second && d.status !== 'awaiting_second_approval' ? 'Give first approval' : second ? 'Give second approval' : 'Approve'}</Button>
                </div>
              </section>
            )}
            {canDecide && !actionable && canReject && <Button variant="destructive" className="w-fit" onClick={() => setRejecting(true)}>Reject</Button>}
            {!canDecide && <Notice kind="info">Read-only. Approving or rejecting needs the platform admin role.</Notice>}
          </div>
        )}
        <ActionDialog open={rejecting} onClose={() => setRejecting(false)} title={`Reject ${d?.number ?? ''}?`} destructive confirmLabel="Reject transfer"
          description="The customer is emailed your comment and can upload a new receipt while the proforma is valid. Their products stay closed."
          reason={{ label: 'Comment for the customer', help: 'Required. At least 3 characters. The customer will read it.', minLength: 3 }}
          onConfirm={async (c) => { await rejectTransfer(id, c); onChanged(`${d?.number} rejected. The customer was told why.`); }} />
        <ActionDialog open={!!resolving} onClose={() => setResolving(null)} title="Resolve exception" confirmLabel="Mark resolved"
          description="Record how this was settled. It is kept in the audit log."
          reason={{ label: 'Resolution note', help: 'Required. At least 3 characters.', minLength: 3 }}
          onConfirm={async (n) => { if (resolving) { await resolveException(resolving, n); detail.reload(); } }} />
      </SheetContent>
    </Sheet>
  );
}
