import { useEffect, useState, type ReactNode } from 'react';
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, Field, Input, Notice, Select } from '@/shared/ui';
import { useAction, useAsync } from '@/shared/lib/useAsync';
import { useCan } from '@/app/AdminMe';
import { useList } from '@/app/useList';
import { loadOrganisations } from '@/features/organisations/slice';
import { MultiPicker } from './MultiPicker';
import { orgOptions, planOptions, plansOutsideProduct } from '../picker';
import { createCoupon, listPlanFamilies, publishCoupon, updateCoupon, type Campaign, type Coupon } from '../api';
import { blankForm, formFromCoupon, lockedPayload, toPayload, validateForm, type CouponForm } from '../form';

export type CouponDialogMode = { kind: 'create' } | { kind: 'edit'; coupon: Coupon } | { kind: 'duplicate'; coupon: Coupon };

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-4 border-t pt-4 first:border-0 first:pt-0"><h3 className="text-sm font-semibold text-ink">{title}</h3>{children}</section>
);
const Check = ({ id, label, checked, disabled, onChange }: { id: string; label: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void }) => (
  <label htmlFor={id} className="flex w-fit items-center gap-2 text-sm">
    <input id={id} type="checkbox" className="h-4 w-4 accent-[rgb(var(--brand))]" disabled={disabled} checked={checked} onChange={(e) => onChange(e.target.checked)} /> {label}
  </label>
);

interface Props {
  mode: CouponDialogMode | null;
  products: { code: string; name: string }[];
  campaigns: Campaign[];
  onClose: () => void;
  /** Called after the API accepted the change. */
  onSaved: (message: string) => void;
}

/** create / duplicate: a draft (code or generated codes). edit: a draft changes anything; an active coupon only its end date and total uses. Archived is read-only. */
export function CouponDialog({ mode, products, campaigns, onClose, onSaved }: Props) {
  const [f, setF] = useState<CouponForm>(blankForm);
  const [touched, setTouched] = useState(false);
  const { pending, error, run, clearError } = useAction();
  const { manage } = useCan();
  const families = useAsync(listPlanFamilies, []);
  const orgs = useList('organisations', loadOrganisations);

  useEffect(() => {
    if (!mode) return;
    setTouched(false); clearError();
    if (mode.kind === 'create') return setF(blankForm);
    const base = formFromCoupon(mode.coupon);
    setF(mode.kind === 'duplicate' ? { ...base, code: base.generatedCodes ? '' : `${base.code}2`, name: `${base.name} (copy)` } : base);
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!mode) return null;
  const editing = mode.kind === 'edit';
  const locked = editing && mode.coupon.status !== 'draft';
  const used = editing ? (mode.coupon.redeemed ?? 0) + (mode.coupon.reserved ?? 0) : 0;
  const set = (p: Partial<CouponForm>) => setF((x) => ({ ...x, ...p }));
  const errors = validateForm(f, locked, used);
  const show = (k: string) => touched && errors[k];
  const valid = Object.keys(errors).length === 0;

  const submit = (publish: boolean) => {
    setTouched(true);
    if (!valid) return;
    void run(async () => {
      let c: Coupon;
      if (editing) c = await updateCoupon(mode.coupon.id, locked ? lockedPayload(f) : toPayload(f));
      else c = await createCoupon(toPayload(f));
      if (publish && c.status === 'draft') c = await publishCoupon(c.id);
      onSaved(publish ? `${c.code ?? c.name} published.` : `${c.code ?? c.name} saved.`);
    });
  };

  const title = mode.kind === 'create' ? 'Create coupon' : mode.kind === 'duplicate' ? `Duplicate ${mode.coupon.code ?? mode.coupon.name}` : `Edit ${mode.coupon.code ?? mode.coupon.name}`;
  const lockedAll = locked || (editing && mode.coupon.status === 'archived') || !manage;
  const strayPlans = plansOutsideProduct(f.planIds, families.data ?? [], f.productCode);

  return (
    <Dialog open onOpenChange={(o) => !o && !pending && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {locked ? 'This coupon is published. Only the end date and the total number of uses can change. Duplicate it to offer a different discount.' : 'Saved as a draft first. Customers can use it only after you publish it.'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-5">
          <Group title="Code">
            <Check id="cp-gen" label="Generate unique single-use codes instead of one shared code" checked={f.generatedCodes} disabled={lockedAll} onChange={(v) => set({ generatedCodes: v, code: v ? '' : f.code })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="cp-code" label="Code customers type" help={f.generatedCodes ? 'Codes are generated after saving.' : 'Upper case, no spaces.'} error={show('code')}>
                <Input id="cp-code" className="font-mono uppercase" disabled={lockedAll || f.generatedCodes} value={f.code} maxLength={41} onChange={(e) => set({ code: e.target.value.toUpperCase().replace(/\s/g, '') })} placeholder="LAUNCH20" />
              </Field>
              <Field id="cp-name" label="Internal name" help="Only staff see this." error={show('name')}>
                <Input id="cp-name" disabled={lockedAll} value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Launch campaign Q1" />
              </Field>
              <Field id="cp-campaign" label="Campaign" help="Optional grouping for reports.">
                <Select id="cp-campaign" disabled={lockedAll} value={f.campaignId} onChange={(e) => set({ campaignId: e.target.value })}>
                  <option value="">No campaign</option>
                  {campaigns.filter((c) => c.status === 'active' || c.id === f.campaignId).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
            </div>
          </Group>

          <Group title="Discount">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="cp-type" label="Type" help="Percentage or a fixed amount in AED.">
                <Select id="cp-type" disabled={lockedAll} value={f.discountType} onChange={(e) => set({ discountType: e.target.value as CouponForm['discountType'], value: e.target.value === 'percent' ? '20' : '50' })}>
                  <option value="percent">Percent</option><option value="fixed">Fixed amount (AED)</option>
                </Select>
              </Field>
              <Field id="cp-value" label={f.discountType === 'percent' ? 'Percent off' : 'Amount off (AED)'} help={f.discountType === 'percent' ? 'Above 0, up to 100.' : 'Taken off before VAT.'} error={show('value')}>
                <Input id="cp-value" inputMode="decimal" disabled={lockedAll} value={f.value} onChange={(e) => set({ value: e.target.value })} />
              </Field>
              <Field id="cp-duration" label="How long" help="Which payments get the discount.">
                <Select id="cp-duration" disabled={lockedAll} value={f.duration} onChange={(e) => set({ duration: e.target.value as CouponForm['duration'] })}>
                  <option value="first_invoice">First invoice only</option><option value="months">For some months</option><option value="forever">Forever</option>
                </Select>
              </Field>
              {f.duration === 'months' && (
                <Field id="cp-months" label="Number of months" help="1 to 60." error={show('months')}>
                  <Input id="cp-months" inputMode="numeric" disabled={lockedAll} value={f.months} onChange={(e) => set({ months: e.target.value })} />
                </Field>
              )}
            </div>
          </Group>

          <Group title="Eligibility">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="cp-product" label="Product" help="Leave on all to use it anywhere.">
                <Select id="cp-product" disabled={lockedAll} value={f.productCode} onChange={(e) => set({ productCode: e.target.value })}>
                  <option value="">All products</option>{products.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
                </Select>
              </Field>
              <Field id="cp-interval" label="Billing interval" help="Monthly or yearly plans only.">
                <Select id="cp-interval" disabled={lockedAll} value={f.billingInterval} onChange={(e) => set({ billingInterval: e.target.value as CouponForm['billingInterval'] })}>
                  <option value="">Any</option><option value="month">Monthly only</option><option value="year">Yearly only</option>
                </Select>
              </Field>
              <Field id="cp-applies" label="Discounts" help="Which part of the order is reduced.">
                <Select id="cp-applies" disabled={lockedAll} value={f.appliesTo} onChange={(e) => set({ appliesTo: e.target.value as CouponForm['appliesTo'] })}>
                  <option value="order">Whole order</option><option value="plan">Plan only</option><option value="addons">Add-ons only</option><option value="one_time_fees">One-time fees only</option>
                </Select>
              </Field>
              <Field id="cp-customer" label="Customers" help="Existing means they already had a subscription.">
                <Select id="cp-customer" disabled={lockedAll} value={f.customerType} onChange={(e) => set({ customerType: e.target.value as CouponForm['customerType'] })}>
                  <option value="any">Any customer</option><option value="new">New customers only</option><option value="existing">Existing customers only</option>
                </Select>
              </Field>
              <Field id="cp-min" label="Minimum order (AED)" help="Empty means no minimum." error={show('minOrder')}>
                <Input id="cp-min" inputMode="decimal" disabled={lockedAll} value={f.minOrder} onChange={(e) => set({ minOrder: e.target.value })} />
              </Field>
            </div>
            <MultiPicker id="cp-plans" label="Only these plans" disabled={lockedAll} value={f.planIds} onChange={(planIds) => set({ planIds })}
              options={planOptions(families.data ?? [], f.productCode)} status={families.status === 'ready' ? 'ready' : families.status === 'error' ? 'error' : 'loading'} error={families.error} onRetry={families.reload} emptyText="No plans found." />
            {strayPlans.length > 0 && <Notice kind="error">{strayPlans.length} selected plan(s) are not in the chosen product and will never match.</Notice>}
            <MultiPicker id="cp-orgs" label="Only these organisations" disabled={lockedAll} value={f.allowedOrgIds} onChange={(allowedOrgIds) => set({ allowedOrgIds })}
              options={orgOptions(orgs.items)} status={orgs.status === 'ready' ? 'ready' : orgs.status === 'error' ? 'error' : 'loading'} error={orgs.error} onRetry={orgs.reload} emptyText="No organisations found." />
            <Check id="cp-upgrade" label="Upgrades only" checked={f.upgradeOnly} disabled={lockedAll} onChange={(v) => set({ upgradeOnly: v })} />
            <Check id="cp-once" label="Once per organisation" checked={f.oncePerOrg} disabled={lockedAll} onChange={(v) => set({ oncePerOrg: v })} />
          </Group>

          <Group title="Limits and dates">
            <div className="grid gap-4 sm:grid-cols-3">
              <Field id="cp-max" label="Total uses" help={locked ? `Used or held so far: ${used}.` : 'Empty means no limit.'} error={show('maxRedemptions')}>
                <Input id="cp-max" inputMode="numeric" disabled={(editing && mode.coupon.status === 'archived') || !manage} value={f.maxRedemptions} onChange={(e) => set({ maxRedemptions: e.target.value })} placeholder="No limit" />
              </Field>
              <Field id="cp-start" label="Starts" help="Empty: when published. Dubai time.">
                <Input id="cp-start" type="date" disabled={lockedAll} value={f.startsAt} onChange={(e) => set({ startsAt: e.target.value })} />
              </Field>
              <Field id="cp-end" label="Ends" help="Valid through the whole day." error={show('endsAt')}>
                <Input id="cp-end" type="date" disabled={(editing && mode.coupon.status === 'archived') || !manage} min={f.startsAt || undefined} value={f.endsAt} onChange={(e) => set({ endsAt: e.target.value })} />
              </Field>
            </div>
          </Group>
          {error && <Notice kind="error">{error}</Notice>}
        </div>
        <div className="flex justify-end gap-2 border-t pt-4">
          <Button variant="ghost" onClick={onClose} disabled={pending}>Cancel</Button>
          {(editing && mode.coupon.status === 'archived') || !manage ? null : locked ? (
            <Button onClick={() => submit(false)} disabled={pending}>{pending ? 'Saving…' : 'Save changes'}</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => submit(false)} disabled={pending}>{pending ? 'Saving…' : 'Save as draft'}</Button>
              <Button onClick={() => submit(true)} disabled={pending}>{pending ? 'Publishing…' : 'Save and publish'}</Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
