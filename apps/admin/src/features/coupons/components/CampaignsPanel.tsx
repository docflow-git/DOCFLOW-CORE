import { useState } from 'react';
import { Archive, Megaphone, Plus } from 'lucide-react';
import { ActionDialog, AsyncBoundary, Badge, Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Field, Input, Notice, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { aedText, dateText } from '@/shared/lib/money';
import { useAction, type AsyncState } from '@/shared/lib/useAsync';
import { archiveCampaign, createCampaign, type Campaign } from '../api';
import { dubaiEnd, dubaiStart } from '../form';

const CODE = /^[a-z0-9][a-z0-9_-]{1,60}$/;

function NewCampaign({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: (m: string) => void }) {
  const [f, setF] = useState({ code: '', name: '', description: '', startsAt: '', endsAt: '' });
  const [touched, setTouched] = useState(false);
  const { pending, error, run } = useAction();
  const errs = {
    code: CODE.test(f.code) ? '' : 'Lower case letters, digits, - or _ (2–61 characters).',
    name: f.name.trim().length >= 2 ? '' : 'At least 2 characters.',
    endsAt: f.startsAt && f.endsAt && f.endsAt < f.startsAt ? 'Ends before it starts.' : '',
  };
  const submit = () => {
    setTouched(true);
    if (Object.values(errs).some(Boolean)) return;
    void run(async () => {
      await createCampaign({ code: f.code, name: f.name.trim(), ...(f.description.trim() ? { description: f.description.trim() } : {}), ...(f.startsAt ? { startsAt: dubaiStart(f.startsAt) } : {}), ...(f.endsAt ? { endsAt: dubaiEnd(f.endsAt) } : {}) });
      setF({ code: '', name: '', description: '', startsAt: '', endsAt: '' }); setTouched(false);
      onSaved(`Campaign ${f.name.trim()} created.`);
    });
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>New campaign</DialogTitle><DialogDescription>A campaign groups coupons so you can see what the offer cost and how often it was used.</DialogDescription></DialogHeader>
        <div className="grid gap-3">
          <Field id="cg-code" label="Campaign code" help="Permanent. For example black-friday-2026." error={touched && errs.code}><Input id="cg-code" className="font-mono" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toLowerCase() })} /></Field>
          <Field id="cg-name" label="Name" help="Shown to staff." error={touched && errs.name}><Input id="cg-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field id="cg-desc" label="Description" help="Optional."><Input id="cg-desc" maxLength={300} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field id="cg-start" label="Starts" help="Optional. Dubai time."><Input id="cg-start" type="date" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} /></Field>
            <Field id="cg-end" label="Ends" help="Optional." error={touched && errs.endsAt}><Input id="cg-end" type="date" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} /></Field>
          </div>
          {error && <Notice kind="error">{error}</Notice>}
        </div>
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button><Button onClick={submit} disabled={pending}>{pending ? 'Creating…' : 'Create campaign'}</Button></div>
      </DialogContent>
    </Dialog>
  );
}

export function CampaignsPanel({ state, canManage, onChanged }: { state: AsyncState<Campaign[]> & { reload: () => void }; canManage: boolean; onChanged: (message: string) => void }) {
  const [creating, setCreating] = useState(false);
  const [archiving, setArchiving] = useState<Campaign | null>(null);
  const rows = state.data ?? [];
  return (
    <>
      {canManage && <div className="flex justify-end border-b px-6 py-3"><Button size="sm" onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New campaign</Button></div>}
      <AsyncBoundary status={state.status} error={state.error} onRetry={state.reload} isEmpty={!rows.length} emptyIcon={Megaphone} emptyText="No campaigns yet.">
        <Table>
          <THead><Tr className="hover:bg-transparent"><Th className="pl-6">Campaign</Th><Th>Status</Th><Th>Coupons</Th><Th>Redemptions</Th><Th>Discount given</Th><Th>Runs</Th>{canManage && <Th className="pr-6 text-right">Actions</Th>}</Tr></THead>
          <TBody>
            {rows.map((c) => (
              <Tr key={c.id}>
                <Td className="pl-6"><p className="font-medium">{c.name}</p><p className="font-mono text-xs text-muted-foreground">{c.code}</p></Td>
                <Td><Badge variant={c.status === 'active' ? 'success' : 'neutral'}>{c.status === 'active' ? 'Active' : 'Archived'}</Badge></Td>
                <Td>{c.coupons}</Td><Td>{c.redemptions}</Td><Td>{aedText(c.discount_given)}</Td>
                <Td className="whitespace-nowrap text-muted-foreground">{c.starts_at || c.ends_at ? `${dateText(c.starts_at)} → ${dateText(c.ends_at)}` : 'Always'}</Td>
                {canManage && <Td className="pr-6 text-right">{c.status === 'active' && <Button variant="ghost" size="icon" aria-label={`Archive ${c.name}`} onClick={() => setArchiving(c)}><Archive className="h-4 w-4" /></Button>}</Td>}
              </Tr>
            ))}
          </TBody>
        </Table>
      </AsyncBoundary>
      <NewCampaign open={creating} onClose={() => setCreating(false)} onSaved={(m) => { setCreating(false); onChanged(m); }} />
      <ActionDialog open={!!archiving} onClose={() => setArchiving(null)} title={`Archive ${archiving?.name ?? ''}?`} destructive confirmLabel="Archive campaign"
        description="The campaign stops being offered for new coupons. Its coupons and their history are not changed."
        onConfirm={async () => { if (archiving) { await archiveCampaign(archiving.id); onChanged(`Campaign ${archiving.name} archived.`); } }} />
    </>
  );
}
