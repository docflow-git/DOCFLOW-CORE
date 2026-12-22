import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useCan } from '@/app/AdminMe';
import { AsyncBoundary, Button, Field, Input, Notice, PageHeader, Panel, ReadOnlyNote, Section, Switch } from '@/shared/ui';
import { useAction, useAsync } from '@/shared/lib/useAsync';
import { getBillingSettings, patchBillingSettings, type BillingSettings, type SettingsPatch } from '../api';
import { ProformaPreview } from '../components/ProformaPreview';
import { bytesToMb, mbToBytes, MB, percentToRate, rateToPercent } from '../form';

interface F { vat: string; validity: string; grace: string; threshold: string; maxMb: string; ttl: string; workspace: boolean; bank: { k: string; v: string }[] }
const fromSettings = (s: BillingSettings): F => ({
  vat: rateToPercent(s.vatRate), validity: String(s.proformaValidityDays), grace: String(s.gracePeriodDays), threshold: s.secondApprovalThreshold ?? '',
  maxMb: bytesToMb(s.receiptMaxBytes), ttl: String(s.quoteTtlMinutes), workspace: s.workspaceChargingEnabled,
  bank: Object.entries(s.bankDetails).map(([k, v]) => ({ k, v: String(v ?? '') })),
});
const int = (v: string, min: number, max: number) => /^\d+$/.test(v) && Number(v) >= min && Number(v) <= max;

/** Rates and rules the admin changes without a release. Only platform admins can save; every save is audited by the API. */
export function BillingSettingsPage() {
  const { manage } = useCan();
  const settings = useAsync(getBillingSettings, []);
  const [f, setF] = useState<F | null>(null);
  const [touched, setTouched] = useState(false);
  const [saved, setSaved] = useState(false);
  const save = useAction();
  useEffect(() => { if (settings.data) setF(fromSettings(settings.data)); }, [settings.data]);

  const s = settings.data;
  const errors: Record<string, string> = !f ? {} : {
    ...(percentToRate(f.vat) === null ? { vat: 'A percentage from 0 to 99.99, like 5.' } : {}),
    ...(int(f.validity, 1, 90) ? {} : { validity: 'Whole days, 1 to 90.' }),
    ...(int(f.grace, 0, 90) ? {} : { grace: 'Whole days, 0 to 90.' }),
    ...(f.threshold === '' || /^\d+(\.\d{1,2})?$/.test(f.threshold) ? {} : { threshold: 'An amount like 5000 or 5000.00, or empty for none.' }),
    ...(Number(f.maxMb) >= 1 / 1024 * 1 && mbToBytes(f.maxMb) >= 1024 && mbToBytes(f.maxMb) <= 20 * MB ? {} : { maxMb: 'Between 0.01 and 20 MB.' }),
    ...(int(f.ttl, 1, 1440) ? {} : { ttl: 'Whole minutes, 1 to 1440.' }),
    ...(f.bank.some((r) => !r.k.trim() || r.v.length > 200) || new Set(f.bank.map((r) => r.k.trim())).size !== f.bank.length ? { bank: 'Every line needs a unique label and a value up to 200 characters.' } : {}),
  };
  const show = (k: string) => touched && errors[k];

  const submit = () => {
    if (!f || !s) return;
    setTouched(true); setSaved(false);
    if (Object.keys(errors).length) return;
    // Send only what changed.
    const cur = fromSettings(s); const p: SettingsPatch = {};
    if (f.vat !== cur.vat) p.vatRate = percentToRate(f.vat)!;
    if (f.validity !== cur.validity) p.proformaValidityDays = Number(f.validity);
    if (f.grace !== cur.grace) p.gracePeriodDays = Number(f.grace);
    if (f.threshold !== cur.threshold) p.secondApprovalThreshold = f.threshold === '' ? null : f.threshold;
    if (f.maxMb !== cur.maxMb) p.receiptMaxBytes = mbToBytes(f.maxMb);
    if (f.ttl !== cur.ttl) p.quoteTtlMinutes = Number(f.ttl);
    if (f.workspace !== cur.workspace) p.workspaceChargingEnabled = f.workspace;
    if (JSON.stringify(f.bank) !== JSON.stringify(cur.bank)) p.bankDetails = Object.fromEntries(f.bank.map((r) => [r.k.trim(), r.v]));
    if (!Object.keys(p).length) return setSaved(true);
    void save.run(async () => { await patchBillingSettings(p); setSaved(true); settings.reload(); });
  };
  const dirty = !!f && !!s && JSON.stringify(f) !== JSON.stringify(fromSettings(s));
  const ro = !manage || save.pending;

  return (
    <>
      <PageHeader title="Billing settings" subtitle="VAT, bank-transfer rules and limits. Changes apply to new orders; existing orders keep the rate they were quoted." />
      {!manage && <ReadOnlyNote />}
      {saved && !dirty && <Notice kind="ok">Settings saved.</Notice>}
      {save.error && <Notice kind="error">{save.error}</Notice>}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <Panel title="Configuration">
        <AsyncBoundary status={settings.status} error={settings.error} onRetry={settings.reload} isEmpty={!f} emptyText="No settings found.">
          {f && s && (
            <form className="grid gap-8 p-6" onSubmit={(e) => { e.preventDefault(); submit(); }}>
              <Section title="Tax" description="Applied to every new quote. Stored as a rate, not in code.">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field id="bs-vat" label="VAT rate (%)" help={`Stored as ${percentToRate(f.vat) ?? '—'}.`} error={show('vat')}><Input id="bs-vat" inputMode="decimal" disabled={ro} value={f.vat} onChange={(e) => setF({ ...f, vat: e.target.value })} /></Field>
                  <Field id="bs-wv" label="Wallet top-up VAT" help="Set by the system."><Input id="bs-wv" disabled value={s.walletVatTreatment.replace(/_/g, ' ')} readOnly /></Field>
                </div>
              </Section>
              <Section title="Bank transfer" description="Proforma validity, late payment and when a second approver is needed.">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field id="bs-val" label="Proforma valid for (days)" help="1 to 90." error={show('validity')}><Input id="bs-val" inputMode="numeric" disabled={ro} value={f.validity} onChange={(e) => setF({ ...f, validity: e.target.value })} /></Field>
                  <Field id="bs-grace" label="Grace period (days)" help="After the due date, before products are restricted." error={show('grace')}><Input id="bs-grace" inputMode="numeric" disabled={ro} value={f.grace} onChange={(e) => setF({ ...f, grace: e.target.value })} /></Field>
                  <Field id="bs-thr" label="Second approver from (AED)" help="Amounts at or above need two different approvers. Empty: never." error={show('threshold')}><Input id="bs-thr" inputMode="decimal" disabled={ro} placeholder="No threshold" value={f.threshold} onChange={(e) => setF({ ...f, threshold: e.target.value })} /></Field>
                  <Field id="bs-mb" label="Largest receipt (MB)" help="Upload limit for receipts." error={show('maxMb')}><Input id="bs-mb" inputMode="decimal" disabled={ro} value={f.maxMb} onChange={(e) => setF({ ...f, maxMb: e.target.value })} /></Field>
                  <Field id="bs-fin" label="Finance email" help="Not editable here yet: the API does not expose it."><Input id="bs-fin" disabled readOnly placeholder="Managed by the API owner" /></Field>
                </div>
              </Section>
              <Section title="Checkout" description="How long a quote stays valid and whether wallets can be charged per workspace.">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field id="bs-ttl" label="Quote valid for (minutes)" help="1 to 1440." error={show('ttl')}><Input id="bs-ttl" inputMode="numeric" disabled={ro} value={f.ttl} onChange={(e) => setF({ ...f, ttl: e.target.value })} /></Field>
                </div>
                <div className="flex items-center gap-3 text-sm"><Switch checked={f.workspace} disabled={ro} onChange={(v) => setF({ ...f, workspace: v })} label="Workspace charging" /> Charge per workspace</div>
              </Section>
              <Section title="Bank account shown on proformas" description="Customers see these lines on the proforma they pay against. Lines labelled Company, Address and TRN form the issuer block at the top of the proforma; every other line (Account name, Bank, IBAN, SWIFT…) is shown as a bank line. The preview on the right updates as you type. Do not enter anything private.">
                <div className="grid gap-2">
                  {f.bank.map((r, i) => (
                    <div key={i} className="flex gap-2">
                      <Input aria-label="Label" placeholder="Label (IBAN, Bank…)" disabled={ro} value={r.k} onChange={(e) => setF({ ...f, bank: f.bank.map((x, j) => (j === i ? { ...x, k: e.target.value } : x)) })} className="w-48" />
                      <Input aria-label="Value" placeholder="Value" maxLength={200} disabled={ro} value={r.v} onChange={(e) => setF({ ...f, bank: f.bank.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)) })} />
                      {manage && <Button type="button" variant="ghost" size="icon" aria-label="Remove line" disabled={ro} onClick={() => setF({ ...f, bank: f.bank.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></Button>}
                    </div>
                  ))}
                  {!f.bank.length && <p className="text-sm text-muted-foreground">No bank details yet. Bank transfer is unavailable to customers until you add them.</p>}
                  {manage && <Button type="button" variant="outline" size="sm" className="w-fit" disabled={ro} onClick={() => setF({ ...f, bank: [...f.bank, { k: '', v: '' }] })}><Plus className="h-4 w-4" /> Add line</Button>}
                  {show('bank') && <p className="text-xs text-destructive">{errors.bank}</p>}
                </div>
              </Section>
              {manage && <div className="flex justify-end gap-2 border-t pt-4"><Button type="button" variant="outline" disabled={!dirty || save.pending} onClick={() => { setF(fromSettings(s)); setTouched(false); }}>Reset</Button><Button type="submit" disabled={!dirty || save.pending}>{save.pending ? 'Saving…' : 'Save settings'}</Button></div>}
            </form>
          )}
        </AsyncBoundary>
      </Panel>
      {f && <div className="xl:sticky xl:top-6"><ProformaPreview vat={f.vat} validityDays={f.validity} bank={f.bank} /></div>}
      </div>
    </>
  );
}
