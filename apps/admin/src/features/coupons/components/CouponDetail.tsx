import { useState } from 'react';
import { Download } from 'lucide-react';
import { Badge, Button, EmptyState, ErrorState, Field, Input, LoadingRows, Notice, Sheet, SheetContent, SheetDescription, SheetTitle } from '@/shared/ui';
import { dateText } from '@/shared/lib/money';
import { useAction, useAsync } from '@/shared/lib/useAsync';
import { generateCodes, listCodes, type Coupon, type GeneratedCode } from '../api';
import { discountText } from '../form';

const codeVariant = { unused: 'success', reserved: 'warning', used: 'neutral', void: 'neutral' } as const;

/** Side panel: the rules of one coupon and, for a coupon without its own code, the generated single-use codes. */
export function CouponDetail({ coupon, canManage, onClose, onChanged }: { coupon: Coupon | null; canManage: boolean; onClose: () => void; onChanged: () => void }) {
  const [count, setCount] = useState('50');
  const [made, setMade] = useState<string[] | null>(null);
  const gen = useAction();
  const hasCodes = !!coupon && !coupon.code;
  const codes = useAsync<GeneratedCode[]>(() => (hasCodes ? listCodes(coupon.id) : Promise.resolve([])), [coupon?.id, hasCodes]);

  if (!coupon) return null;
  const n = Number(count);
  const countOk = Number.isInteger(n) && n >= 1 && n <= 5000;
  const canGenerate = canManage && hasCodes && coupon.status !== 'archived';

  const generate = () => void gen.run(async () => {
    const r = await generateCodes(coupon.id, n);
    setMade(r.codes); codes.reload(); onChanged();
  });
  const csv = (rows: { code: string; status?: string }[]) => {
    const body = ['code,status', ...rows.map((r) => `${r.code},${r.status ?? 'unused'}`)].join('\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([body], { type: 'text/csv' })); a.download = `${coupon.name.replace(/\W+/g, '-')}-codes.csv`; a.click(); URL.revokeObjectURL(a.href);
  };

  const row = (k: string, v: string) => <div className="flex justify-between gap-4 text-sm"><dt className="text-muted-foreground">{k}</dt><dd className="text-right font-medium">{v}</dd></div>;
  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="max-w-lg overflow-y-auto">
        <SheetTitle className="text-lg font-semibold">{coupon.code ?? coupon.name}</SheetTitle>
        <SheetDescription className="text-sm text-muted-foreground">{coupon.name}{coupon.campaign_name ? ` · ${coupon.campaign_name}` : ''}</SheetDescription>
        <dl className="grid gap-2">
          {row('Status', coupon.status)}
          {row('Discount', discountText(coupon))}
          {row('Products', coupon.product_codes.length ? coupon.product_codes.join(', ') : 'All')}
          {row('Interval', coupon.billing_interval ?? 'Any')}
          {row('Customers', coupon.customer_type)}
          {row('Min order', coupon.min_order_amount ? `AED ${coupon.min_order_amount}` : 'None')}
          {row('Starts', dateText(coupon.starts_at))}
          {row('Ends', dateText(coupon.ends_at))}
          {row('Uses', `${coupon.redeemed ?? 0} used · ${coupon.reserved ?? 0} held${coupon.max_redemptions ? ` · limit ${coupon.max_redemptions}` : ''}`)}
        </dl>

        {hasCodes && (
          <section className="grid gap-3 border-t pt-4">
            <h3 className="text-sm font-semibold">Generated codes ({codes.data?.length ?? 0})</h3>
            {canGenerate && (
              <div className="flex items-end gap-2">
                <div className="w-32"><Field id="gen-count" label="How many" help="1 to 5000." error={!countOk && 'Between 1 and 5000.'}>
                  <Input id="gen-count" inputMode="numeric" value={count} onChange={(e) => setCount(e.target.value)} />
                </Field></div>
                <Button onClick={generate} disabled={!countOk || gen.pending} className="mb-6">{gen.pending ? 'Generating…' : 'Generate codes'}</Button>
              </div>
            )}
            {gen.error && <Notice kind="error">{gen.error}</Notice>}
            {made && <Notice kind="ok">{made.length} codes created. <button className="underline" onClick={() => csv(made.map((code) => ({ code })))}>Download this batch</button></Notice>}
            {codes.status === 'loading' ? <LoadingRows rows={3} />
              : codes.status === 'error' ? <ErrorState message={codes.error ?? 'Could not load codes'} onRetry={codes.reload} />
              : !codes.data?.length ? <EmptyState text="No codes yet. Generate a batch to publish this coupon." />
              : (
                <>
                  <Button variant="outline" size="sm" className="w-fit" onClick={() => csv(codes.data ?? [])}><Download className="h-4 w-4" /> Download all</Button>
                  <ul className="max-h-72 divide-y overflow-y-auto rounded-lg border text-sm">
                    {codes.data.map((c) => <li key={c.code} className="flex items-center justify-between px-3 py-1.5"><span className="font-mono">{c.code}</span><Badge variant={codeVariant[c.status]}>{c.status}</Badge></li>)}
                  </ul>
                </>
              )}
          </section>
        )}
      </SheetContent>
    </Sheet>
  );
}
