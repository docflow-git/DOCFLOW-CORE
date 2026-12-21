import { useEffect, useState } from 'react';
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Field, Input, Notice, Select } from '@/shared/ui';
import { useAction } from '@/shared/lib/useAsync';
import { createExtra, updateExtra, type Extra, type ExtraKind } from '../api';
import { CODE, moneyError, parseUnlocks, unlocksText } from '../form';

interface F { code: string; kind: ExtraKind; name: string; description: string; unlocks: string; priceMonthly: string; priceYearly: string; unit: string; maxQuantity: string; sortOrder: string }
const blank: F = { code: '', kind: 'module', name: '', description: '', unlocks: '', priceMonthly: '0', priceYearly: '', unit: '', maxQuantity: '', sortOrder: '100' };

export function ExtraDialog({ productCode, mode, onClose, onSaved }: { productCode: string; mode: { kind: 'create' } | { kind: 'edit'; extra: Extra } | null; onClose: () => void; onSaved: (m: string) => void }) {
  const [f, setF] = useState<F>(blank);
  const [touched, setTouched] = useState(false);
  const { pending, error, run, clearError } = useAction();
  useEffect(() => {
    if (!mode) return;
    setTouched(false); clearError();
    if (mode.kind === 'create') return setF(blank);
    const e = mode.extra;
    setF({ code: e.code, kind: e.kind, name: e.name, description: e.description ?? '', unlocks: unlocksText(e.unlocks), priceMonthly: e.priceMonthly, priceYearly: e.priceYearly ?? '', unit: e.unit ?? '', maxQuantity: e.maxQuantity ? String(e.maxQuantity) : '', sortOrder: String(e.sortOrder) });
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!mode) return null;
  const edit = mode.kind === 'edit';
  // the code can change only while the item is a draft (the API enforces it as well)
  const codeEditable = !edit || mode.extra.status === 'draft';
  const unlocks = parseUnlocks(f.unlocks);
  const mq = f.maxQuantity.trim() === '' ? null : Number(f.maxQuantity);
  const errors: Record<string, string> = {
    ...(!codeEditable || CODE.test(f.code) ? {} : { code: 'Lower case letters, digits and _ (starts with a letter).' }),
    ...(f.name.trim().length >= 2 ? {} : { name: 'At least 2 characters.' }),
    ...(moneyError(f.priceMonthly) ? { priceMonthly: moneyError(f.priceMonthly) } : {}),
    ...(moneyError(f.priceYearly, false) ? { priceYearly: moneyError(f.priceYearly, false) } : {}),
    ...(unlocks.error ? { unlocks: unlocks.error } : {}),
    ...(mq !== null && (!Number.isInteger(mq) || mq < 1) ? { maxQuantity: 'At least 1, or leave empty.' } : {}),
    ...(Number.isInteger(Number(f.sortOrder)) && Number(f.sortOrder) >= 0 ? {} : { sortOrder: 'A whole number, 0 or more.' }),
  };
  const show = (k: string) => touched && errors[k];
  const submit = () => {
    setTouched(true);
    if (Object.keys(errors).length) return;
    const common = { name: f.name.trim(), description: f.description.trim() || undefined, unlocks: unlocks.value, priceMonthly: f.priceMonthly.trim(), priceYearly: f.priceYearly.trim() || null, unit: f.unit.trim() || undefined, maxQuantity: mq, sortOrder: Number(f.sortOrder) };
    void run(async () => {
      if (edit) await updateExtra(mode.extra.id, codeEditable && f.code !== mode.extra.code ? { ...common, code: f.code } : common); else await createExtra({ productCode, code: f.code, kind: f.kind, ...common });
      onSaved(`${f.name.trim()} saved. A new price applies to new purchases only.`);
    });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>{edit ? `Edit ${mode.extra.name}` : 'New module, add-on or fee'}</DialogTitle><DialogDescription>{edit ? `${codeEditable ? 'Kind is fixed. The code can change while this is a draft.' : 'Code and kind are fixed.'} Price changes apply to new purchases only: existing subscriptions keep their price.` : 'It starts as a draft. Publish it to offer it in the store.'}</DialogDescription></DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="ex-kind" label="Kind" help="Module and add-on can be set per plan."><Select id="ex-kind" disabled={edit} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as ExtraKind })}><option value="module">Module</option><option value="addon">Add-on</option><option value="one_time_fee">One-time fee</option></Select></Field>
          <Field id="ex-code" label="Code" help={codeEditable && edit ? 'Editable while this is a draft.' : 'Permanent identifier.'} error={show('code')}><Input id="ex-code" className="font-mono" disabled={!codeEditable} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toLowerCase() })} /></Field>
          <Field id="ex-name" label="Name" help="Shown to customers." error={show('name')}><Input id="ex-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field id="ex-desc" label="Description" help="Optional, up to 300 characters."><Input id="ex-desc" maxLength={300} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <Field id="ex-pm" label="Monthly price (AED)" help="Default price. 0 for free." error={show('priceMonthly')}><Input id="ex-pm" inputMode="decimal" value={f.priceMonthly} onChange={(e) => setF({ ...f, priceMonthly: e.target.value })} /></Field>
          <Field id="ex-py" label="Yearly price (AED)" help="Empty: no yearly option." error={show('priceYearly')}><Input id="ex-py" inputMode="decimal" value={f.priceYearly} onChange={(e) => setF({ ...f, priceYearly: e.target.value })} /></Field>
          <Field id="ex-unit" label="Unit" help="For example seat, report."><Input id="ex-unit" maxLength={30} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} /></Field>
          <Field id="ex-maxq" label="Max quantity" help="Empty: no limit." error={show('maxQuantity')}><Input id="ex-maxq" inputMode="numeric" value={f.maxQuantity} onChange={(e) => setF({ ...f, maxQuantity: e.target.value })} /></Field>
          <Field id="ex-sort" label="Sort order" help="Lower shows first." error={show('sortOrder')}><Input id="ex-sort" inputMode="numeric" value={f.sortOrder} onChange={(e) => setF({ ...f, sortOrder: e.target.value })} /></Field>
        </div>
        <Field id="ex-unlocks" label="What it unlocks" help="One per line as name=value, for example seats=5 or reports=true." error={show('unlocks')}>
          <textarea id="ex-unlocks" rows={3} value={f.unlocks} onChange={(e) => setF({ ...f, unlocks: e.target.value })} className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" />
        </Field>
        {error && <Notice kind="error">{error}</Notice>}
        <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose} disabled={pending}>Cancel</Button><Button onClick={submit} disabled={pending}>{pending ? 'Saving…' : 'Save'}</Button></div>
      </DialogContent>
    </Dialog>
  );
}
