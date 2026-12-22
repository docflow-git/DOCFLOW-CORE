import { useState } from 'react';
import { Wallet } from 'lucide-react';
import { useCan } from '@/app/AdminMe';
import { useList } from '@/app/useList';
import { loadOrganisations } from '@/features/organisations/slice';
import { AsyncBoundary, Button, EmptyState, Field, Input, Notice, PageHeader, Panel, ReadOnlyNote, Select, StatCard, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { aedText, dateTimeText, humanise } from '@/shared/lib/money';
import { useAction, useAsync } from '@/shared/lib/useAsync';
import { adjustWallet, getWallet } from '../api';

const AMOUNT = /^-?\d+(\.\d{1,2})?$/;

/** The wallet is an append-only ledger. Staff add or remove credit with a reason; the API refuses a debit that would go below what is reserved. */
export function WalletsPage() {
  const { manage } = useCan();
  const orgs = useList('organisations', loadOrganisations);
  const [orgId, setOrgId] = useState('');
  const wallet = useAsync(() => (orgId ? getWallet(orgId) : Promise.resolve(null)), [orgId]);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const [done, setDone] = useState<string | null>(null);
  const adj = useAction();

  const errs = { amount: AMOUNT.test(amount) && Number(amount) !== 0 ? '' : 'A signed amount like 50 or -25.50 (not zero).', reason: reason.trim().length >= 3 ? '' : 'A reason is required (at least 3 characters).' };
  const submit = () => {
    setTouched(true); setDone(null);
    if (errs.amount || errs.reason) return;
    void adj.run(async () => {
      // The same key is reused if this attempt fails, so a retry can never apply twice.
      const r = await adjustWallet(orgId, { amount, reason: reason.trim(), key });
      setDone(r.duplicate ? 'This adjustment was already applied.' : `Wallet adjusted. New balance ${aedText(r.balance)}.`);
      setAmount(''); setReason(''); setTouched(false); setKey(crypto.randomUUID()); wallet.reload();
    });
  };
  const w = wallet.data;

  return (
    <>
      <PageHeader title="Wallets" subtitle="Customer credit from rewards, refunds and adjustments." />
      {!manage && <ReadOnlyNote />}
      <Panel title="Organisation" action={
        <div className="w-72"><Select aria-label="Organisation" value={orgId} onChange={(e) => { setOrgId(e.target.value); setDone(null); adj.clearError(); setKey(crypto.randomUUID()); }} disabled={orgs.status !== 'ready'}>
          <option value="">{orgs.status === 'loading' || orgs.status === 'idle' ? 'Loading organisations…' : 'Choose an organisation'}</option>{orgs.items.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></div>}>
        {orgs.status === 'error' ? <AsyncBoundary status="error" error={orgs.error} onRetry={orgs.reload} isEmpty={false} emptyText=""><span /></AsyncBoundary>
          : !orgId ? <EmptyState icon={Wallet} text="Choose an organisation to see its wallet." />
          : <AsyncBoundary status={wallet.status} error={wallet.error} onRetry={wallet.reload} isEmpty={!w} emptyText="No wallet data.">
            {w && (
              <div className="grid gap-6 p-6">
                <div className="grid gap-4 sm:grid-cols-3">
                  <StatCard label="Balance" value={aedText(w.balance)} hint="all credit" icon={Wallet} />
                  <StatCard label="Reserved" value={aedText(w.reserved)} hint="held for open orders" icon={Wallet} />
                  <StatCard label="Available" value={aedText(w.available)} hint="can be spent now" icon={Wallet} />
                </div>
                {manage && (
                  <form className="grid gap-3 rounded-lg border p-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
                    <h3 className="text-sm font-semibold">Adjust wallet</h3>
                    <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
                      <Field id="wa-amount" label="Amount (AED)" help="Positive adds, negative removes." error={touched && errs.amount}><Input id="wa-amount" inputMode="decimal" disabled={adj.pending} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
                      <Field id="wa-reason" label="Reason" help="Required. Kept in the audit log." error={touched && errs.reason}><Input id="wa-reason" maxLength={500} disabled={adj.pending} value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
                    </div>
                    {adj.error && <Notice kind="error">{adj.error}</Notice>}
                    {done && <Notice kind="ok">{done}</Notice>}
                    <Button type="submit" className="w-fit" disabled={adj.pending}>{adj.pending ? 'Applying…' : 'Apply adjustment'}</Button>
                  </form>
                )}
                {w.entries.length ? (
                  <Table>
                    <THead><Tr className="hover:bg-transparent"><Th>When</Th><Th>Type</Th><Th>Amount</Th><Th>Reason</Th></Tr></THead>
                    <TBody>{w.entries.map((e) => <Tr key={e.id}><Td className="whitespace-nowrap text-muted-foreground">{dateTimeText(e.createdAt)}</Td><Td>{humanise(e.type)}</Td><Td className={Number(e.amount) < 0 ? 'text-destructive' : ''}>{aedText(e.amount)}</Td><Td className="text-muted-foreground">{e.reason ?? '—'}</Td></Tr>)}</TBody>
                  </Table>
                ) : <EmptyState icon={Wallet} text="No wallet activity yet." />}
              </div>
            )}
          </AsyncBoundary>}
      </Panel>
    </>
  );
}
