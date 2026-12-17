import { useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Download, FileText, Mail, XCircle } from 'lucide-react';
import {
  Badge, Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, Input, Select,
  Sheet, SheetContent, SheetDescription, SheetTitle,
} from '@/shared/ui';
import { aed2, day, isOverdue, rejectReasons, statusLabel, statusVariant, type BankTransfer } from '../data';

const DOCFLOW_BANK = { name: 'Cloud Consulting L.L.C-FZ', bank: 'WIO Bank PJSC', iban: 'AE830860000009596510246' };
const textarea = 'flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';
const today = () => new Date().toISOString().slice(0, 10);

export interface ApproveInput { amountReceived: number; bankReference: string; valueDate: string; note: string }

interface Props {
  transfer: BankTransfer | null;
  canDecide: boolean;
  onClose: () => void;
  onApprove: (t: BankTransfer, input: ApproveInput) => void;
  onReject: (t: BankTransfer, reason: string, note: string) => void;
  onRemind: (t: BankTransfer) => void;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}
const Row = ({ k, v, strong }: { k: string; v: ReactNode; strong?: boolean }) => (
  <div className="flex justify-between gap-4 text-sm"><span className="text-muted-foreground">{k}</span><span className={strong ? 'text-right font-semibold' : 'text-right'}>{v}</span></div>
);

/** Side panel: order, what the customer reported, and (for open transfers) the approve / reject form. */
export function ReviewSheet({ transfer: t, canDecide, onClose, onApprove, onReject, onRemind }: Props) {
  const [amount, setAmount] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [valueDate, setValueDate] = useState(today());
  const [note, setNote] = useState('');
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState(rejectReasons[0]);
  const [rejectNote, setRejectNote] = useState('');

  // Fresh form for each transfer opened.
  useEffect(() => {
    if (!t) return;
    setAmount(t.total.toFixed(2)); setBankRef(''); setValueDate(today()); setNote('');
    setReason(rejectReasons[0]); setRejectNote('');
  }, [t?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!t) return null;
  const open = t.status === 'awaiting' || t.status === 'review';
  const received = Number(amount);
  const amountValid = amount.trim() !== '' && Number.isFinite(received) && received > 0;
  const diff = amountValid ? Math.round((received - t.total) * 100) / 100 : 0;
  const canApprove = amountValid && bankRef.trim().length >= 3 && !!valueDate && diff >= 0;
  const overdue = isOverdue(t);
  const refMismatch = t.customerClaim && t.customerClaim.reference.trim().toUpperCase() !== t.proforma;

  return (
    <>
      <Sheet open onOpenChange={(o) => !o && onClose()}>
        <SheetContent className="max-w-xl gap-6 overflow-y-auto">
          <div className="pr-8">
            <div className="flex flex-wrap items-center gap-2">
              <SheetTitle className="text-lg font-semibold text-ink">{t.proforma}</SheetTitle>
              <Badge variant={overdue ? 'danger' : statusVariant[t.status]}>{overdue ? 'Overdue' : statusLabel[t.status]}</Badge>
            </div>
            <SheetDescription className="mt-1 text-sm text-muted-foreground">
              Order {t.orderNumber} · {t.organisation.name} · issued {day(t.issuedAt)}, due {day(t.dueAt)}
            </SheetDescription>
          </div>

          <Block title="Order">
            <div className="rounded-lg border">
              {t.lines.map((l) => (
                <div key={`${l.product}-${l.plan}`} className="flex justify-between gap-4 border-b px-4 py-2.5 text-sm last:border-0">
                  <div><p className="font-medium">{l.product} · {l.plan}</p><p className="text-xs text-muted-foreground">{l.seats} seat{l.seats === 1 ? '' : 's'} · billed {l.interval === 'year' ? 'yearly' : 'monthly'}</p></div>
                  <span>{aed2(l.amount)}</span>
                </div>
              ))}
            </div>
            <div className="grid gap-1 px-1">
              <Row k="Subtotal" v={aed2(t.subtotal)} />
              <Row k="VAT 5%" v={aed2(t.vat)} />
              <Row k="Total due" v={aed2(t.total)} strong />
            </div>
          </Block>

          <Block title="Bill to">
            <Row k="Organisation" v={`${t.organisation.name} (${t.organisation.publicCode})`} />
            <Row k="TRN" v={t.organisation.trn ?? <span className="text-muted-foreground">Not registered</span>} />
            <Row k="Billing email" v={t.billingEmail} />
          </Block>

          <Block title="Expected payment">
            <div className="grid gap-1 rounded-lg bg-muted/60 p-3">
              <Row k="Into" v={`${DOCFLOW_BANK.bank} · ${DOCFLOW_BANK.iban}`} />
              <Row k="Reference" v={<span className="font-mono">{t.proforma}</span>} />
              <Row k="Amount" v={aed2(t.total)} strong />
            </div>
          </Block>

          <Block title="Reported by customer">
            {t.customerClaim ? (
              <div className="grid gap-1">
                <Row k="Paid on" v={day(t.customerClaim.paidOn)} />
                <Row k="From bank" v={t.customerClaim.senderBank} />
                <Row k="Reference used" v={<span className="font-mono">{t.customerClaim.reference}</span>} />
                <Row k="Proof" v={t.customerClaim.proofFile
                  ? <button type="button" className="inline-flex items-center gap-1 font-medium text-brand hover:underline"><FileText className="h-3.5 w-3.5" aria-hidden />{t.customerClaim.proofFile}</button>
                  : <span className="text-muted-foreground">None attached</span>} />
                {refMismatch && (
                  <p className="mt-2 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> The customer did not quote {t.proforma}. Search the statement by amount and organisation name.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing yet. The customer has not reported a payment.</p>
            )}
          </Block>

          {t.decision && (
            <Block title={t.status === 'approved' ? 'Approval' : 'Rejection'}>
              <div className="grid gap-1">
                <Row k="By" v={`${t.decision.by} · ${day(t.decision.at)}`} />
                {t.decision.amountReceived != null && <Row k="Received" v={aed2(t.decision.amountReceived)} strong />}
                {t.decision.bankReference && <Row k="Bank reference" v={<span className="font-mono">{t.decision.bankReference}</span>} />}
                {t.decision.valueDate && <Row k="Value date" v={day(t.decision.valueDate)} />}
                {t.decision.reason && <Row k="Reason" v={t.decision.reason} />}
                {t.decision.note && <p className="mt-1 rounded-md bg-muted/60 p-2.5 text-sm">{t.decision.note}</p>}
              </div>
            </Block>
          )}

          {open && canDecide && (
            <Block title="Verify funds">
              <p className="text-xs text-muted-foreground">Match the credit on the bank statement, then record it. Approving activates the products for the organisation.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field id="bt-amount" label="Amount received (AED)" help="As credited, after bank charges." error={amountValid && diff < 0 && `Short by ${aed2(-diff)}. Reject, or ask the customer to pay the rest.`}>
                  <Input id="bt-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
                </Field>
                <Field id="bt-date" label="Value date" help="Date the funds arrived.">
                  <Input id="bt-date" type="date" max={today()} value={valueDate} onChange={(e) => setValueDate(e.target.value)} />
                </Field>
              </div>
              <Field id="bt-ref" label="Bank transaction reference" help="From the statement line, so the payment can be traced.">
                <Input id="bt-ref" value={bankRef} onChange={(e) => setBankRef(e.target.value)} placeholder="e.g. WIO-TRX-882193" />
              </Field>
              {amountValid && diff > 0 && <p className="text-xs text-amber-700 dark:text-amber-300">Overpaid by {aed2(diff)}. It will be noted on the record.</p>}
              <Field id="bt-note" label="Internal note (optional)" help="Only staff see this.">
                <textarea id="bt-note" className={textarea} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
            </Block>
          )}

          <div className="mt-auto flex flex-wrap justify-end gap-2 border-t pt-4">
            <Button variant="outline" size="sm"><Download className="h-4 w-4" /> Proforma PDF</Button>
            {open && canDecide && (
              <>
                {t.status === 'awaiting' && <Button variant="outline" size="sm" onClick={() => onRemind(t)}><Mail className="h-4 w-4" /> Send reminder</Button>}
                <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setRejectOpen(true)}><XCircle className="h-4 w-4" /> Reject</Button>
                <Button size="sm" disabled={!canApprove} onClick={() => setConfirmApprove(true)}><CheckCircle2 className="h-4 w-4" /> Approve & activate</Button>
              </>
            )}
          </div>
          {open && !canDecide && <p className="-mt-3 text-right text-xs text-muted-foreground">Only platform admins can approve or reject transfers.</p>}
        </SheetContent>
      </Sheet>

      <Dialog open={confirmApprove} onOpenChange={setConfirmApprove}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Approve {t.proforma}?</DialogTitle>
            <DialogDescription>
              {aed2(received || 0)} received from {t.organisation.name}. {t.lines.map((l) => l.product).join(', ')} will be activated now, and a tax invoice will be emailed to {t.billingEmail}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmApprove(false)}>Cancel</Button>
            <Button onClick={() => { setConfirmApprove(false); onApprove(t, { amountReceived: received, bankReference: bankRef.trim(), valueDate, note: note.trim() }); }}>Approve & activate</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject {t.proforma}?</DialogTitle>
            <DialogDescription>The order is cancelled and nothing is activated. The customer is emailed the reason.</DialogDescription>
          </DialogHeader>
          <Field id="bt-reason" label="Reason" help="Shown to the customer.">
            <Select id="bt-reason" value={reason} onChange={(e) => setReason(e.target.value)}>
              {rejectReasons.map((r) => <option key={r}>{r}</option>)}
            </Select>
          </Field>
          <Field id="bt-reject-note" label={reason === 'Other' ? 'Details' : 'Details (optional)'} help="Also shown to the customer." error={reason === 'Other' && !rejectNote.trim() && 'Say why.'}>
            <textarea id="bt-reject-note" className={textarea} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
          </Field>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>Cancel</Button>
            <Button variant="destructive" disabled={reason === 'Other' && !rejectNote.trim()} onClick={() => { setRejectOpen(false); onReject(t, reason, rejectNote.trim()); }}>Reject transfer</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
