import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { Badge, EmptyState, Notice, Select } from '@/shared/ui';
import { aedText } from '@/shared/lib/money';
import { useAsync } from '@/shared/lib/useAsync';
import { listFamilies } from '../api';
import { PlanExtrasList } from './PlanExtrasList';

export function PlanMatrix({ productCode, canManage }: { productCode: string; canManage: boolean }) {
  const families = useAsync(() => listFamilies(productCode), [productCode]);
  const [family, setFamily] = useState('');
  const [saved, setSaved] = useState<string | null>(null);
  useEffect(() => { setFamily(''); setSaved(null); }, [productCode]);
  const current = family || families.data?.[0]?.familyCode || '';
  const fam = families.data?.find((f) => f.familyCode === current);
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b px-6 py-3">
        <label htmlFor="pm-family" className="text-sm text-muted-foreground">Plan</label>
        <div className="w-64"><Select id="pm-family" value={current} onChange={(e) => { setFamily(e.target.value); setSaved(null); }} disabled={!families.data?.length}>
          {families.data?.map((f) => <option key={f.familyCode} value={f.familyCode}>{f.name}{f.onSale ? '' : ' (not on sale)'}</option>)}</Select></div>
        {fam && <Badge variant="neutral">{aedText(fam.monthlyPrice)}/mo</Badge>}
        {saved && <Notice kind="ok">{saved}</Notice>}
      </div>
      {families.status === 'ready' && !families.data?.length
        ? <EmptyState icon={Layers} text="This product has no plans yet. Create plans first." />
        : <PlanExtrasList productCode={productCode} family={current} canManage={canManage} onSaved={(n) => setSaved(`${n} updated for this plan.`)} />}
    </>
  );
}
