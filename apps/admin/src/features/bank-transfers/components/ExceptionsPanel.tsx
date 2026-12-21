import { useState } from 'react';
import { Plus, ShieldCheck } from 'lucide-react';
import { ActionDialog, AsyncBoundary, Badge, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Field, Input, Notice, Select, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { aedText, dateTimeText, humanise } from '@/shared/lib/money';
import { useAction, useAsync } from '@/shared/lib/useAsync';
import { listExceptions, logUnmatched, resolveException, type FinanceException } from '../api';

function LogUnmatched({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ amount: '', reference: '', note: '' });
  const [touched, setTouched] = useState(false);
  const { pending, error, run } = useAction();
  const errs = { amount: /^\d+(\.\d{1,2})?$/.test(f.amount) ? '' : 'An amount like 1250.00.', note: f.note.trim().length >= 3 ? '' : 'At least 3 characters.' };
  const submit = () => {
    setTouched(true);
    if (errs.amount || errs.note) return;
    void run(async () => { await logUnmatched({ claimedAmount: f.amount, ...(f.reference.trim() ? { reference: f.reference.trim() } : {}), note: f.note.trim() }); setF({ amount: '', reference: '', note: '' }); setTouched(false); onSaved(); });
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Log an unmatched payment</DialogTitle><DialogDescription>Money on the bank statement that no proforma explains.</DialogDescription></DialogHeader>
        <Field id="um-amount" label="Amount (AED)" help="As on the statement." error={touched && errs.amount}><Input id="um-amount" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field id="um-ref" label="Reference" help="Optional."><Input id="um-ref" maxLength={60} value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
        <Field id="um-note" label="Note" help="Required." error={touched && errs.note}><Input id="um-note" maxLength={500} value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button><Button onClick={submit} disabled={pending}>{pending ? 'Saving…' : 'Log payment'}</Button></div>
      </DialogContent>
    </Dialog>
  );
}

/** Mismatches finance must settle before a transfer can be approved: under/over payment, missing reference, failed scan, unmatched money. */
export function ExceptionsPanel({ canManage, onChanged, onOpenProforma }: { canManage: boolean; onChanged: (m: string) => void; onOpenProforma: (id: string) => void }) {
  const [status, setStatus] = useState<'open' | 'resolved'>('open');
  const list = useAsync(() => listExceptions(status), [status]);
  const [resolving, setResolving] = useState<FinanceException | null>(null);
  const [logging, setLogging] = useState(false);
  const rows = list.data ?? [];
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-6 py-3">
        <div className="w-40"><Select value={status} onChange={(e) => setStatus(e.target.value as 'open' | 'resolved')} aria-label="Exception status"><option value="open">Open</option><option value="resolved">Resolved</option></Select></div>
        {canManage && <Button size="sm" onClick={() => setLogging(true)}><Plus className="h-4 w-4" /> Log unmatched payment</Button>}
      </div>
      <AsyncBoundary status={list.status} error={list.error} onRetry={list.reload} isEmpty={!rows.length} emptyIcon={ShieldCheck} emptyText={status === 'open' ? 'No open exceptions. Every receipt matches its proforma.' : 'No resolved exceptions yet.'}>
        <Table>
          <THead><Tr className="hover:bg-transparent"><Th className="pl-6">Type</Th><Th>Proforma</Th><Th>Claimed</Th><Th>Expected</Th><Th>Reference</Th><Th>Raised</Th><Th>Note</Th>{canManage && status === 'open' && <Th className="pr-6 text-right">Actions</Th>}</Tr></THead>
          <TBody>
            {rows.map((e) => (
              <Tr key={e.id}>
                <Td className="pl-6"><Badge variant={e.status === 'open' ? 'warning' : 'neutral'}>{humanise(e.type)}</Badge></Td>
                <Td>{e.proformaId ? <button className="font-medium underline-offset-2 hover:underline" onClick={() => onOpenProforma(e.proformaId!)}>{e.number}</button> : <span className="text-muted-foreground">None</span>}</Td>
                <Td>{aedText(e.claimedAmount)}</Td><Td>{aedText(e.expectedAmount)}</Td><Td className="font-mono text-xs">{e.reference ?? '—'}</Td>
                <Td className="whitespace-nowrap text-muted-foreground">{dateTimeText(e.createdAt)}</Td><Td className="max-w-56 truncate text-muted-foreground" title={e.note ?? ''}>{e.note ?? '—'}</Td>
                {canManage && status === 'open' && <Td className="pr-6 text-right"><Button size="sm" variant="outline" onClick={() => setResolving(e)}>Resolve</Button></Td>}
              </Tr>
            ))}
          </TBody>
        </Table>
      </AsyncBoundary>
      <LogUnmatched open={logging} onClose={() => setLogging(false)} onSaved={() => { setLogging(false); list.reload(); onChanged('Unmatched payment logged.'); }} />
      <ActionDialog open={!!resolving} onClose={() => setResolving(null)} title="Resolve exception" confirmLabel="Mark resolved" description={resolving ? `${humanise(resolving.type)}${resolving.number ? ` on ${resolving.number}` : ''}. Record how it was settled; it is kept in the audit log.` : ''}
        reason={{ label: 'Resolution note', help: 'Required. At least 3 characters.', minLength: 3 }}
        onConfirm={async (n) => { if (resolving) { await resolveException(resolving.id, n); list.reload(); onChanged('Exception resolved.'); } }} />
    </>
  );
}
