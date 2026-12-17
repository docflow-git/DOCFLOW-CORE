import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/shared/lib/cn';
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Field, Input, Select } from '@/shared/ui';
import { customerSentence, type Coupon, type CouponInput, type Duration, type PlanScope } from '../data';

const blank: CouponInput = {
  code: '', name: '', kind: 'percent', value: 20, duration: 'once', months: 3, product: null, plans: 'all',
  newCustomersOnly: false, maxUses: null, perOrgLimit: 1, startsAt: null, endsAt: null,
};

/** create: empty form · edit: a draft (everything) or a live coupon (only name, limits and end date: Stripe can't change the discount) · duplicate: copy with a new code */
export type CouponDialogMode = { kind: 'create' } | { kind: 'edit'; coupon: Coupon } | { kind: 'duplicate'; coupon: Coupon };

interface Props {
  mode: CouponDialogMode | null;
  products: { code: string; name: string }[];
  takenCodes: string[];
  productName: (code: string) => string;
  onClose: () => void;
  onSave: (input: CouponInput, publish: boolean) => void;
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t pt-4 first:border-0 first:pt-0">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {children}
    </section>
  );
}

const toNum = (v: string) => (v.trim() === '' ? null : Number(v));

export function CouponDialog({ mode, products, takenCodes, productName, onClose, onSave }: Props) {
  const [f, setF] = useState<CouponInput>(blank);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!mode) return;
    setTouched(false);
    if (mode.kind === 'create') return setF(blank);
    const { id: _id, used: _u, discountThisMonth: _d, usedThisMonth: _m, state: _s, ...rest } = mode.coupon;
    setF(mode.kind === 'duplicate' ? { ...rest, code: `${rest.code}2`, name: `${rest.name} (copy)` } : rest);
  }, [mode]);

  if (!mode) return null;
  const live = mode.kind === 'edit' && mode.coupon.state !== 'draft';
  const set = (patch: Partial<CouponInput>) => setF((x) => ({ ...x, ...patch }));
  const own = mode.kind === 'edit' ? mode.coupon.code : null;

  const errors = {
    code: !/^[A-Z0-9_-]{3,20}$/.test(f.code)
      ? '3–20 letters, numbers, - or _.'
      : takenCodes.includes(f.code) && f.code !== own ? 'Another coupon already uses this code.' : '',
    name: !f.name.trim() ? 'Give it a name staff will recognise.' : '',
    value: f.kind === 'percent'
      ? !(f.value >= 1 && f.value <= 100) ? 'Between 1 and 100.' : ''
      : !(f.value > 0) ? 'More than 0.' : '',
    months: f.duration === 'repeating' && !(f.months && f.months >= 1 && f.months <= 36) ? 'Between 1 and 36.' : '',
    maxUses: f.maxUses != null && !(f.maxUses >= 1) ? 'At least 1, or leave empty.' : live && f.maxUses != null && mode.kind === 'edit' && f.maxUses < mode.coupon.used ? `Already used ${mode.coupon.used} times.` : '',
    perOrg: f.perOrgLimit != null && !(f.perOrgLimit >= 1) ? 'At least 1, or leave empty.' : '',
    dates: f.startsAt && f.endsAt && f.endsAt < f.startsAt ? 'Ends before it starts.' : '',
  };
  const valid = Object.values(errors).every((e) => !e);
  const show = (e: string) => touched && e;
  const submit = (publish: boolean) => { setTouched(true); if (valid) onSave({ ...f, name: f.name.trim(), months: f.duration === 'repeating' ? f.months : null }, publish); };

  const title = mode.kind === 'create' ? 'Create coupon' : mode.kind === 'duplicate' ? `Duplicate ${mode.coupon.code}` : `Edit ${mode.coupon.code}`;
  const segBtn = (on: boolean) => cn('h-9 rounded-md px-4 text-sm font-medium transition-colors', on ? 'bg-background text-ink shadow-sm' : 'text-muted-foreground hover:text-ink');

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {live ? 'This coupon is live: the code and discount can no longer change. Duplicate it to offer a different discount.' : 'Customers enter the code at checkout in the store.'}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5">
          <Group title="Code">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="cp-code" label="Code customers type" help="Upper case, no spaces." error={show(errors.code)}>
                <Input id="cp-code" className="font-mono uppercase" disabled={live} value={f.code} maxLength={20} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, '') })} placeholder="LAUNCH20" />
              </Field>
              <Field id="cp-name" label="Internal name" help="Only staff see this." error={show(errors.name)}>
                <Input id="cp-name" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Launch campaign Q1" />
              </Field>
            </div>
          </Group>

          <Group title="Discount">
            <div role="radiogroup" aria-label="Discount type" className="inline-flex w-fit gap-1 rounded-lg bg-muted p-1">
              <button type="button" role="radio" aria-checked={f.kind === 'percent'} disabled={live} className={segBtn(f.kind === 'percent')} onClick={() => set({ kind: 'percent', value: 20 })}>Percent</button>
              <button type="button" role="radio" aria-checked={f.kind === 'fixed'} disabled={live} className={segBtn(f.kind === 'fixed')} onClick={() => set({ kind: 'fixed', value: 50 })}>Fixed amount</button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="cp-value" label={f.kind === 'percent' ? 'Percent off' : 'Amount off (AED)'} help={f.kind === 'percent' ? '1–100.' : 'Taken off before VAT.'} error={show(errors.value)}>
                <Input id="cp-value" type="number" min={f.kind === 'percent' ? 1 : 0.01} max={f.kind === 'percent' ? 100 : undefined} step={f.kind === 'percent' ? 1 : 0.01} disabled={live} value={Number.isNaN(f.value) ? '' : f.value} onChange={(e) => set({ value: e.target.valueAsNumber })} />
              </Field>
              <Field id="cp-duration" label="How long" help="For subscriptions: which payments get the discount.">
                <Select id="cp-duration" disabled={live} value={f.duration} onChange={(e) => set({ duration: e.target.value as Duration })}>
                  <option value="once">First payment only</option>
                  <option value="repeating">For some months</option>
                  <option value="forever">Forever</option>
                </Select>
              </Field>
              {f.duration === 'repeating' && (
                <Field id="cp-months" label="Number of months" help="Yearly plans get it on the first payment." error={show(errors.months)}>
                  <Input id="cp-months" type="number" min={1} max={36} disabled={live} value={f.months ?? ''} onChange={(e) => set({ months: toNum(e.target.value) })} />
                </Field>
              )}
            </div>
          </Group>

          <Group title="Applies to">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="cp-product" label="Product" help="Leave on all to use it anywhere.">
                <Select id="cp-product" disabled={live} value={f.product ?? ''} onChange={(e) => set({ product: e.target.value || null })}>
                  <option value="">All products</option>
                  {products.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
                </Select>
              </Field>
              <Field id="cp-plans" label="Plans" help="By billing interval.">
                <Select id="cp-plans" disabled={live} value={f.plans} onChange={(e) => set({ plans: e.target.value as PlanScope })}>
                  <option value="all">All plans</option>
                  <option value="month">Monthly plans only</option>
                  <option value="year">Yearly plans only</option>
                </Select>
              </Field>
            </div>
            <label className="flex w-fit items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4 accent-[rgb(var(--brand))]" disabled={live} checked={f.newCustomersOnly} onChange={(e) => set({ newCustomersOnly: e.target.checked })} />
              New customers only (first purchase)
            </label>
          </Group>

          <Group title="Limits">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="cp-max" label="Total uses" help="Empty means no limit." error={show(errors.maxUses)}>
                <Input id="cp-max" type="number" min={1} value={f.maxUses ?? ''} onChange={(e) => set({ maxUses: toNum(e.target.value) })} placeholder="No limit" />
              </Field>
              <Field id="cp-per-org" label="Uses per organisation" help="Empty means no limit." error={show(errors.perOrg)}>
                <Input id="cp-per-org" type="number" min={1} value={f.perOrgLimit ?? ''} onChange={(e) => set({ perOrgLimit: toNum(e.target.value) })} placeholder="No limit" />
              </Field>
            </div>
          </Group>

          <Group title="Dates">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="cp-start" label="Starts" help="Empty: as soon as it is published.">
                <Input id="cp-start" type="date" disabled={live} value={f.startsAt ?? ''} onChange={(e) => set({ startsAt: e.target.value || null })} />
              </Field>
              <Field id="cp-end" label="Ends" help="Empty: no end date. Dubai time." error={show(errors.dates)}>
                <Input id="cp-end" type="date" min={f.startsAt ?? undefined} value={f.endsAt ?? ''} onChange={(e) => set({ endsAt: e.target.value || null })} />
              </Field>
            </div>
          </Group>

          <p className="rounded-lg bg-brand-soft px-4 py-3 text-sm text-brand">
            <span className="font-medium">Customer sees: </span>{customerSentence(f, productName)}
          </p>
        </div>

        <div className="flex justify-end gap-2 border-t pt-4">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          {live ? (
            <Button onClick={() => submit(false)}>Save changes</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => submit(false)}>Save as draft</Button>
              <Button onClick={() => submit(true)}>Publish</Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
