import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { AsyncBoundary, Badge, Button, EmptyState, Input, Notice, Select, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { moneyError } from '../form';
import { aedText } from '@/shared/lib/money';
import { useAction, useAsync } from '@/shared/lib/useAsync';
import { listFamilies, listPlanExtras, setPlanExtra, type Availability, type PlanExtra } from '../api';

/** One row: what this plan family gets for one item (Included / Paid with its own price / Not available). Saved row by row. */
function Row({ productCode, family, e, canManage, onSaved }: { productCode: string; family: string; e: PlanExtra; canManage: boolean; onSaved: () => void }) {
  const [av, setAv] = useState<Availability>(e.availability);
  const [pm, setPm] = useState(e.priceMonthly ?? '');
  const [py, setPy] = useState(e.priceYearly ?? '');
  const { pending, error, run } = useAction();
  useEffect(() => { setAv(e.availability); setPm(e.priceMonthly ?? ''); setPy(e.priceYearly ?? ''); }, [e]);
  const errs = av === 'paid' ? [moneyError(pm, false), moneyError(py, false)].filter(Boolean) : [];
  const dirty = av !== e.availability || (av === 'paid' && (pm !== (e.priceMonthly ?? '') || py !== (e.priceYearly ?? '')));
  const save = () => void run(async () => {
    await setPlanExtra({ productCode, planFamilyCode: family, extraId: e.extraId, availability: av, ...(av === 'paid' ? { priceMonthly: pm.trim() || null, priceYearly: py.trim() || null } : {}) });
    onSaved();
  });
  return (
    <Tr>
      <Td className="pl-6"><p className="font-medium">{e.name}</p><p className="text-xs text-muted-foreground">{e.kind === 'module' ? 'Module' : 'Add-on'} · default {aedText(e.defaultPriceMonthly)}/mo{e.defaultPriceYearly ? ` · ${aedText(e.defaultPriceYearly)}/yr` : ''}</p></Td>
      <Td><div className="w-40"><Select value={av} disabled={!canManage || pending} aria-label={`${e.name} availability`} onChange={(x) => setAv(x.target.value as Availability)}><option value="included">Included</option><option value="paid">Paid</option><option value="unavailable">Not available</option></Select></div></Td>
      <Td>{av === 'paid' ? <div className="flex gap-2"><Input className="w-28" inputMode="decimal" placeholder="Monthly" aria-label={`${e.name} monthly price`} disabled={!canManage || pending} value={pm} onChange={(x) => setPm(x.target.value)} /><Input className="w-28" inputMode="decimal" placeholder="Yearly" aria-label={`${e.name} yearly price`} disabled={!canManage || pending} value={py} onChange={(x) => setPy(x.target.value)} /></div> : <span className="text-muted-foreground">—</span>}
        {av === 'paid' && !pm && !py && <p className="mt-1 text-xs text-muted-foreground">Empty uses the default price.</p>}
        {errs.length > 0 && <p className="mt-1 text-xs text-destructive">{errs[0]}</p>}{error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}</Td>
      {canManage && <Td className="pr-6 text-right"><Button size="sm" variant="outline" disabled={!dirty || pending || errs.length > 0} onClick={save}>{pending ? 'Saving…' : 'Save'}</Button></Td>}
    </Tr>
  );
}

export function PlanMatrix({ productCode, canManage }: { productCode: string; canManage: boolean }) {
  const families = useAsync(() => listFamilies(productCode), [productCode]);
  const [family, setFamily] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => { setFamily(''); setSaved(null); }, [productCode]);
  const current = family || families.data?.[0]?.familyCode || '';
  const items = useAsync(() => (current ? listPlanExtras(productCode, current) : Promise.resolve([])), [productCode, current]);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b px-6 py-3">
        <label htmlFor="pm-family" className="text-sm text-muted-foreground">Plan</label>
        <div className="w-64"><Select id="pm-family" value={current} onChange={(e) => { setFamily(e.target.value); setSaved(null); }} disabled={!families.data?.length}>
          {families.data?.map((f) => <option key={f.familyCode} value={f.familyCode}>{f.name}{f.onSale ? '' : ' (not on sale)'}</option>)}</Select></div>
        {families.data?.find((f) => f.familyCode === current) && <Badge variant="neutral">{aedText(families.data.find((f) => f.familyCode === current)!.monthlyPrice)}/mo</Badge>}
        {saved && <Notice kind="ok">{saved}</Notice>}
      </div>
      {families.status === 'ready' && !families.data?.length ? <EmptyState icon={Layers} text="This product has no plans yet. Create plans first." /> : (
        <AsyncBoundary status={families.status === 'ready' ? items.status : families.status} error={families.error ?? items.error} onRetry={families.status === 'error' ? families.reload : items.reload}
          isEmpty={!items.data?.length} emptyIcon={Layers} emptyText="No published or draft modules or add-ons for this product yet.">
          <Table>
            <THead><Tr className="hover:bg-transparent"><Th className="pl-6">Item</Th><Th>On this plan</Th><Th>Plan price (AED)</Th>{canManage && <Th className="pr-6 text-right">Save</Th>}</Tr></THead>
            <TBody>{items.data?.map((e) => <Row key={`${current}-${e.extraId}`} productCode={productCode} family={current} e={e} canManage={canManage} onSaved={() => { setSaved(`${e.name} updated for this plan.`); items.reload(); }} />)}</TBody>
          </Table>
        </AsyncBoundary>
      )}
    </>
  );
}
