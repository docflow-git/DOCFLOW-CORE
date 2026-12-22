import { useState, type FormEvent } from 'react';
import { Info } from 'lucide-react';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, Input, Label, Section, Select, Switch } from '@/shared/ui';
import { useAppDispatch } from '@/app/store';
import type { Product } from '@/features/products/api';
import { createPlan, updatePlan, type BillingInterval, type FeatureValue, type Plan, type PlanInput } from '../api';
import { addPlan, patchPlans } from '../slice';
import { featuresToText, parseFeatureText, valueLabel } from '../featureText';
import { PlanExtrasList } from '@/features/modules';

export type PlanDialogMode = { kind: 'create' } | { kind: 'edit'; plan: Plan } | { kind: 'view'; plan: Plan };

const slug = (v: string) => v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const textarea = 'flex min-h-[72px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50';
const intOk = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

/** Create a plan, edit one (draft or live), or view an archived one. Only the product and code are fixed once a plan is published. */
export function PlanDialog({ mode, products, existingCodes, onClose }: { mode: PlanDialogMode; products: Product[]; existingCodes: string[]; onClose: () => void }) {
  const dispatch = useAppDispatch();
  const base = mode.kind === 'create' ? undefined : mode.plan;
  const editing = mode.kind === 'edit';
  const readOnly = mode.kind === 'view';
  const live = base?.status === 'active';
  const sellable = products.filter((p) => p.status !== 'retired');

  const [productCode, setProductCode] = useState(base?.productCode ?? sellable[0]?.code ?? '');
  const [name, setName] = useState(base?.name ?? '');
  const [code, setCode] = useState(base?.code ?? '');
  const [description, setDescription] = useState(base?.description ?? '');
  const [price, setPrice] = useState(base?.priceAmount ?? '');
  const [currency, setCurrency] = useState(base?.currency ?? 'AED');
  const [interval, setInterval] = useState<BillingInterval>(base?.billingInterval ?? 'month');
  const [every, setEvery] = useState(String(base?.intervalCount ?? 1));
  const [vat, setVat] = useState(base?.vatInclusive ?? false);
  const [seats, setSeats] = useState(base?.maxUsers == null ? '' : String(base.maxUsers));
  const [trial, setTrial] = useState(base?.trialDays == null ? '' : String(base.trialDays));
  const [featureText, setFeatureText] = useState(featuresToText(base?.features ?? {}));
  const [isPublic, setIsPublic] = useState(base?.isPublic ?? true);
  const [sort, setSort] = useState(String(base?.sortOrder ?? 100));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extrasSaved, setExtrasSaved] = useState<string | null>(null);

  const product = products.find((p) => p.code === productCode);
  const parsed = parseFeatureText(featureText);

  const autoCode = `${productCode}_${slug(name)}_${interval === 'month' ? 'monthly' : 'yearly'}`.replace(/_+/g, '_');
  const finalCode = base ? base.code : code || autoCode;
  const codeOk = /^[a-z][a-z0-9_]{2,60}$/.test(finalCode);
  const duplicate = !base && existingCodes.includes(finalCode);
  const priceOk = /^\d{1,10}(\.\d{1,2})?$/.test(price.trim());
  const everyN = Number(every), seatsN = Number(seats), trialN = Number(trial), sortN = Number(sort);
  const trialOk = trial.trim() === '' || intOk(trialN, 0, 90);
  const seatsOk = seats.trim() === '' || intOk(seatsN, 1, 100000);
  const valid = !!productCode && name.trim().length >= 2 && codeOk && !duplicate && priceOk && /^[A-Za-z]{3}$/.test(currency) && intOk(everyN, 1, 12) && seatsOk && trialOk && intOk(sortN, 0, 10000) && parsed.errors.length === 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || busy || readOnly) return;
    setBusy(true);
    setError(null);
    const features: Record<string, FeatureValue> = {};
    for (const f of parsed.features) features[f.key] = f.value;
    const input: PlanInput = {
      name: name.trim(), description: description.trim() || null, priceAmount: price.trim(), currency: currency.toUpperCase(), billingInterval: interval,
      intervalCount: everyN, vatInclusive: vat, trialDays: trial.trim() === '' ? null : trialN, features, maxUsers: seats.trim() === '' ? null : seatsN, isPublic, sortOrder: sortN,
    };
    try {
      if (editing) dispatch(patchPlans({ id: base!.id, changes: await updatePlan(base!.id, input) }));
      else dispatch(addPlan(await createPlan({ ...input, productCode, code: finalCode })));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the plan');
    } finally {
      setBusy(false);
    }
  };

  const title = readOnly ? `${base!.name} (archived)` : editing ? `Edit ${base!.name}` : 'Add plan';
  const productName = product?.name ?? productCode;

  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className={`flex max-h-[92vh] ${base ? "max-w-5xl" : "max-w-2xl"} flex-col gap-0 overflow-hidden p-0`}>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader className="shrink-0 border-b px-6 py-5">
            <DialogTitle className="text-lg">{title}</DialogTitle>
            <DialogDescription>
              {readOnly ? 'This plan is archived: it is no longer sold and cannot be changed. Existing subscribers are not affected.'
                : editing ? 'Update how this plan is described, priced and what it includes. Every change is recorded in the audit log.'
                : 'A plan is one way to buy a product: a price, a billing period and what is included, like “KYB Pro, AED 499 per month”.'}
            </DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
          <fieldset disabled={readOnly} className="m-0 min-w-0 space-y-7 border-0 p-0">
            {!base && (
              <div className="flex gap-3 rounded-lg bg-brand-soft px-4 py-3 text-sm text-ink dark:bg-[rgb(68_52_104)]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand dark:text-white" />
                <p>New plans start as a <b>draft</b>: customers cannot see or buy them. When you are happy with it, <b>Publish</b> it to put it on sale.</p>
              </div>
            )}

            <Section title="Basics" description="What the plan is called and which product it belongs to.">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="pl-product" label="Product" help={base ? 'A plan cannot move to another product.' : 'The product this plan lets customers use.'}>
                  <Select id="pl-product" value={productCode} disabled={!!base} onChange={(e) => setProductCode(e.target.value)}>
                    {(base ? products : sellable).map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
                  </Select>
                </Field>
                <Field id="pl-name" label="Plan name" help="Shown on the plan card in the store, e.g. Pro.">
                  <Input id="pl-name" autoFocus={!readOnly} value={name} onChange={(e) => setName(e.target.value)} placeholder="Pro" />
                </Field>
              </div>
              <Field
                id="pl-code"
                label="Plan code"
                help={base ? 'The code is permanent and cannot be changed.' : 'Unique ID used by subscriptions. Permanent once saved. Filled in for you from the product, name and period.'}
                error={!base && (duplicate ? 'A plan with this code already exists.' : !!finalCode && !codeOk && 'Use 3-61 lowercase letters, digits or _, starting with a letter.')}
              >
                <Input id="pl-code" value={base ? base.code : code} disabled={!!base} onChange={(e) => setCode(slug(e.target.value))} placeholder={autoCode} />
              </Field>
              <Field id="pl-desc" label="Description (optional)" help={`A short line on the plan card. ${description.length}/300`}>
                <textarea id="pl-desc" className={textarea} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Everything a growing team needs" />
              </Field>
            </Section>

            <Section title="Pricing" description={`What ${productName || 'the product'} costs and how often it is billed.`}>
              {live && (
                <div className="flex gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200">
                  <Info className="mt-0.5 h-4 w-4 shrink-0" />
                  <p><b>New price applies to new subscribers only.</b> Existing subscribers keep their current price.</p>
                </div>
              )}
              <div className="grid gap-5 sm:grid-cols-3">
                <Field id="pl-price" label="Price" help="Amount per billing period. Enter 0 for a free plan." error={price !== '' && !priceOk && 'Enter an amount with at most 2 decimals, e.g. 499 or 499.00.'}>
                  <Input id="pl-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="499.00" />
                </Field>
                <Field id="pl-cur" label="Currency" help="3-letter code, e.g. AED.">
                  <Input id="pl-cur" maxLength={3} value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} />
                </Field>
                <Field id="pl-int" label="Billed" help="Monthly or yearly.">
                  <Select id="pl-int" value={interval} onChange={(e) => setInterval(e.target.value as BillingInterval)}><option value="month">Monthly</option><option value="year">Yearly</option></Select>
                </Field>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="pl-every" label="Every (periods)" help="1 = every month or year, 3 = every 3 months. Up to 12." error={!intOk(everyN, 1, 12) && 'Enter a whole number from 1 to 12.'}>
                  <Input id="pl-every" inputMode="numeric" value={every} onChange={(e) => setEvery(e.target.value)} />
                </Field>
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium leading-none">VAT</span>
                  <div className="flex h-10 items-center gap-3 text-sm"><Switch label="Price includes VAT" checked={vat} onChange={setVat} /> Price includes VAT</div>
                  <p className="text-xs leading-snug text-muted-foreground">Leave off for UAE business plans, where 5% VAT is added on top.</p>
                </div>
              </div>
            </Section>

            <Section title="What's included" description="Limits and features customers get with this plan.">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="pl-seats" label="Max users (optional)" help="How many users an organisation can have in the product on this plan. Leave empty for unlimited." error={!seatsOk && 'Enter a whole number, 1 or more, or leave it empty.'}>
                  <Input id="pl-seats" inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value)} placeholder="Unlimited" />
                </Field>
                <Field id="pl-trial" label="Free trial (days, optional)" help="Leave empty to use the product's default trial." error={!trialOk && 'Enter a whole number from 0 to 90.'}>
                  <Input id="pl-trial" inputMode="numeric" value={trial} onChange={(e) => setTrial(e.target.value)} placeholder="Use product default" />
                </Field>
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="pl-features">Features (one per line)</Label>
                <textarea
                  id="pl-features"
                  className={`${textarea} min-h-[120px] font-mono`}
                  spellCheck={false}
                  value={featureText}
                  onChange={(e) => setFeatureText(e.target.value)}
                  placeholder={'Team members: 5\nStorage (GB): 50\nPriority support: on\nAPI access'}
                />
                <p className="text-xs leading-snug text-muted-foreground">
                  What this plan gives, one per line as <code>Name: value</code>. Use a whole number for an amount (<code>Team members: 5</code>) or <code>on</code> / <code>off</code> for a yes/no feature. A name with no value counts as on. Optional.
                </p>
              </div>
              {parsed.errors.length > 0 && (
                <ul className="grid gap-1 text-xs text-destructive" role="alert">
                  {parsed.errors.map((e) => <li key={e.line}>Line {e.line} “{e.text}”: {e.message}</li>)}
                </ul>
              )}
              {parsed.features.length > 0 && (
                <div className="rounded-lg bg-muted px-4 py-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">This plan includes {parsed.features.length} feature{parsed.features.length === 1 ? '' : 's'}:</p>
                  <ul className="grid gap-1.5 text-sm">
                    {parsed.features.map((f) => (
                      <li key={f.key} className="flex items-center justify-between gap-3">
                        <span className="font-medium">{f.label}</span>
                        <span className="rounded-full bg-background px-2.5 py-0.5 text-xs font-medium text-ink">{valueLabel(f.value)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Section>

            <Section title="Modules and add-ons" description="What each module costs on this plan and what it unlocks here. Each row saves on its own; monthly and yearly versions of this plan share these settings.">
              {base ? (
                <>
                  {extrasSaved && <p role="status" className="text-xs text-green-700 dark:text-green-300">{extrasSaved}</p>}
                  <div className="-mx-6 overflow-x-auto"><PlanExtrasList productCode={base.productCode} family={base.planFamilyCode} canManage={!readOnly} onSaved={(n) => setExtrasSaved(`${n} updated for this plan.`)} /></div>
                </>
              ) : <p className="text-sm text-muted-foreground">Save the plan first, then open it again to choose its modules and their features.</p>}
            </Section>

            <Section title="Store" description="How the plan appears to customers.">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium leading-none">Visibility</span>
                  <div className="flex h-10 items-center gap-3 text-sm"><Switch label="Listed in the store" checked={isPublic} onChange={setIsPublic} /> Listed in the store</div>
                  <p className="text-xs leading-snug text-muted-foreground">Turn off for custom or enterprise plans you assign to one customer.</p>
                </div>
                <Field id="pl-sort" label="Display order" help="Lower numbers show first. Plans of a product are sorted by this." error={!intOk(sortN, 0, 10000) && 'Enter a whole number from 0 to 10000.'}>
                  <Input id="pl-sort" inputMode="numeric" value={sort} onChange={(e) => setSort(e.target.value)} />
                </Field>
              </div>
            </Section>
          </fieldset>
          </div>

          <DialogFooter className="shrink-0 items-center border-t bg-muted/40 px-6 py-4">
            {error && <p role="alert" className="mr-auto text-sm text-destructive">{error}</p>}
            <Button type="button" variant="outline" onClick={onClose}>{readOnly ? 'Close' : 'Cancel'}</Button>
            {!readOnly && <Button type="submit" disabled={!valid || busy || !productCode}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Save as draft'}</Button>}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
