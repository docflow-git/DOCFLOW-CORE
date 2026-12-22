import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { AsyncBoundary, Button, Input, Select, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { aedText } from '@/shared/lib/money';
import { useAction, useAsync } from '@/shared/lib/useAsync';
import { moneyError, parseUnlocks, unlocksText } from '../form';
import { listPlanExtras, setPlanExtra, type Availability, type PlanExtra } from '../api';

const textarea = 'w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';

/**
 * One item on one plan family: Included / Paid (own price) / Not available, and what it unlocks on THIS plan.
 * Empty features means the item's own "What it unlocks" applies. Saved row by row.
 */
function Row({ productCode, family, e, canManage, onSaved }: { productCode: string; family: string; e: PlanExtra; canManage: boolean; onSaved: (name: string) => void }) {
  const [av, setAv] = useState<Availability>(e.availability);
  const [pm, setPm] = useState(e.priceMonthly ?? '');
  const [py, setPy] = useState(e.priceYearly ?? '');
  const [ft, setFt] = useState(e.features ? unlocksText(e.features) : '');
  const { pending, error, run } = useAction();
  useEffect(() => { setAv(e.availability); setPm(e.priceMonthly ?? ''); setPy(e.priceYearly ?? ''); setFt(e.features ? unlocksText(e.features) : ''); }, [e]);
  const on = av !== 'unavailable';
  const parsed = parseUnlocks(ft);
  const errs = [...(av === 'paid' ? [moneyError(pm, false), moneyError(py, false)] : []), ...(on && parsed.error ? [parsed.error] : [])].filter(Boolean);
  const savedFt = e.features ? unlocksText(e.features) : '';
  const dirty = av !== e.availability
    || (av === 'paid' && (pm !== (e.priceMonthly ?? '') || py !== (e.priceYearly ?? '')))
    || (on && ft.trim() !== savedFt.trim());
  const save = () => void run(async () => {
    const features = ft.trim() ? parsed.value : null;
    await setPlanExtra({ productCode, planFamilyCode: family, extraId: e.extraId, availability: av, ...(av === 'paid' ? { priceMonthly: pm.trim() || null, priceYearly: py.trim() || null } : {}), ...(on ? { features } : {}) });
    onSaved(e.name);
  });
  const defaults = unlocksText(e.defaultUnlocks ?? {});
  return (
    <Tr>
      <Td className="pl-6 align-top"><p className="font-medium">{e.name}</p><p className="text-xs text-muted-foreground">{e.kind === 'module' ? 'Module' : 'Add-on'} · default {aedText(e.defaultPriceMonthly)}/mo{e.defaultPriceYearly ? ` · ${aedText(e.defaultPriceYearly)}/yr` : ''}</p></Td>
      <Td className="align-top"><div className="w-40"><Select value={av} disabled={!canManage || pending} aria-label={`${e.name} availability`} onChange={(x) => setAv(x.target.value as Availability)}><option value="included">Included</option><option value="paid">Paid</option><option value="unavailable">Not available</option></Select></div></Td>
      <Td className="align-top">{av === 'paid' ? <div className="flex gap-2"><Input className="w-28" inputMode="decimal" placeholder="Monthly" aria-label={`${e.name} monthly price`} disabled={!canManage || pending} value={pm} onChange={(x) => setPm(x.target.value)} /><Input className="w-28" inputMode="decimal" placeholder="Yearly" aria-label={`${e.name} yearly price`} disabled={!canManage || pending} value={py} onChange={(x) => setPy(x.target.value)} /></div> : <span className="text-muted-foreground">—</span>}
        {av === 'paid' && !pm && !py && <p className="mt-1 text-xs text-muted-foreground">Empty uses the default price.</p>}</Td>
      <Td className="align-top">{on ? (
        <div className="w-56">
          <textarea rows={3} className={textarea} spellCheck={false} aria-label={`${e.name} features on this plan`} disabled={!canManage || pending} value={ft} placeholder={defaults || 'tasks=true\nprojects=10'} onChange={(x) => setFt(x.target.value)} />
          <p className="mt-1 text-xs text-muted-foreground">{ft.trim() ? 'Only for this plan.' : defaults ? 'Empty uses the module’s own features.' : 'One per line as name=value.'}</p>
        </div>
      ) : <span className="text-muted-foreground">—</span>}
        {errs.length > 0 && <p className="mt-1 text-xs text-destructive">{errs[0]}</p>}{error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}</Td>
      {canManage && <Td className="pr-6 text-right align-top"><Button type="button" size="sm" variant="outline" disabled={!dirty || pending || errs.length > 0} onClick={save}>{pending ? 'Saving…' : 'Save'}</Button></Td>}
    </Tr>
  );
}

/** Every module and add-on of a product, as set on one plan family. Used on the Modules page (Per plan) and inside a plan's edit dialog. */
export function PlanExtrasList({ productCode, family, canManage, onSaved }: { productCode: string; family: string; canManage: boolean; onSaved?: (name: string) => void }) {
  const items = useAsync(() => (family ? listPlanExtras(productCode, family) : Promise.resolve([])), [productCode, family]);
  return (
    <AsyncBoundary status={items.status} error={items.error} onRetry={items.reload}
      isEmpty={!items.data?.length} emptyIcon={Layers} emptyText="No published or draft modules or add-ons for this product yet. Add them on the Modules page.">
      <Table>
        <THead><Tr className="hover:bg-transparent"><Th className="pl-6">Item</Th><Th>On this plan</Th><Th>Plan price (AED)</Th><Th>Features on this plan</Th>{canManage && <Th className="pr-6 text-right">Save</Th>}</Tr></THead>
        <TBody>{items.data?.map((e) => <Row key={`${family}-${e.extraId}`} productCode={productCode} family={family} e={e} canManage={canManage} onSaved={(n) => { onSaved?.(n); items.reload(); }} />)}</TBody>
      </Table>
    </AsyncBoundary>
  );
}
