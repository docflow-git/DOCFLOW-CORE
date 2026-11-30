import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Info } from 'lucide-react';
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Field, Input, Section, Select } from '@/shared/ui';
import { useAppDispatch } from '@/app/store';
import type { ProductStatus } from '@/shared/lib/mock-data';
import { categories, createProduct, LOGO_MAX_BYTES, LOGO_TYPES, updateProduct, uploadProductLogo, type Product, type ProductCategory } from '../api';
import { addProduct, patchProducts } from '../slice';

const slugify = (v: string) => v.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);

const statusHelp: Record<ProductStatus, string> = {
  active: 'Live: customers can see it in the store and subscribe.',
  coming_soon: 'Coming soon: shown in the store, but customers cannot subscribe yet.',
  retired: 'Retired: no longer sold. Products are never deleted, so existing plans and subscriptions stay intact.',
};

/** Create (no `product`) or edit (`product`). The code is permanent, so it is only editable while creating. */
export function ProductDialog({ open, onOpenChange, product, existingCodes }: { open: boolean; onOpenChange: (o: boolean) => void; product?: Product; existingCodes: string[] }) {
  const dispatch = useAppDispatch();
  const editing = !!product;
  const [name, setName] = useState(product?.name ?? '');
  const [code, setCode] = useState(product?.code ?? '');
  const [tagline, setTagline] = useState(product?.tagline ?? '');
  const [category, setCategory] = useState<ProductCategory>(product?.category ?? 'operations');
  const [appUrl, setAppUrl] = useState(product?.appUrl ?? '');
  const [status, setStatus] = useState<ProductStatus>(product?.status ?? 'coming_soon');
  const [trial, setTrial] = useState(String(product?.defaultTrialDays ?? 0));
  const [trn, setTrn] = useState(product?.requiresVerifiedTrn ?? false);
  const [clientId, setClientId] = useState(product?.keycloakClientId ?? '');
  const [iconUrl, setIconUrl] = useState<string | null>(product?.iconUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const finalCode = editing ? product.code : code || slugify(name.replace(/^docflow\s+/i, ''));
  const codeOk = /^[a-z][a-z0-9_]{1,30}$/.test(finalCode);
  const duplicate = !editing && existingCodes.includes(finalCode);
  const trialN = Number(trial);
  const valid = name.trim().length >= 2 && tagline.trim().length >= 2 && /^https?:\/\/\S+$/.test(appUrl.trim()) && Number.isInteger(trialN) && trialN >= 0 && trialN <= 90 && codeOk && !duplicate && !uploading;

  const pickLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!LOGO_TYPES.includes(file.type)) return setLogoError('Use a PNG, JPG or WebP image.');
    if (file.size > LOGO_MAX_BYTES) return setLogoError('The image must be 1 MB or smaller.');
    setLogoError(null);
    setUploading(true);
    try {
      setIconUrl(await uploadProductLogo(file));
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Could not upload the logo');
    } finally {
      setUploading(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    const input = { name: name.trim(), tagline: tagline.trim(), category, appUrl: appUrl.trim(), status, defaultTrialDays: trialN, requiresVerifiedTrn: trn, keycloakClientId: clientId.trim() || null, iconUrl };
    try {
      if (editing) dispatch(patchProducts({ id: product.id, changes: await updateProduct(product.code, input) }));
      else dispatch(addProduct(await createProduct({ ...input, code: finalCode })));
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the product');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[92vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader className="shrink-0 border-b px-6 py-5">
            <DialogTitle className="text-lg">{editing ? `Edit ${product.name}` : 'Add product'}</DialogTitle>
            <DialogDescription>{editing ? 'Update how this product is listed and sold. Every change is recorded in the audit log.' : 'A product is something customers can subscribe to, like DocFlow KYB. Fill in the details below; you can edit everything except the code later.'}</DialogDescription>
          </DialogHeader>

          <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-6 py-6">
            {!editing && (
              <div className="flex gap-3 rounded-lg bg-brand-soft px-4 py-3 text-sm text-ink dark:bg-[rgb(68_52_104)]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand dark:text-white" />
                <p>After adding the product, create <b>plans</b> for it (prices and features). Customers can subscribe only when the product is <b>Live</b> and has a plan.</p>
              </div>
            )}

            <Section title="Basics" description="How the product is named and identified.">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="p-name" label="Product name" help="Shown to customers in the store, e.g. DocFlow Sign.">
                  <Input id="p-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="DocFlow Sign" />
                </Field>
                <Field
                  id="p-code"
                  label="Code"
                  help={editing ? 'The code is permanent and cannot be changed.' : 'A short unique ID used by plans, subscriptions and APIs. Permanent once saved. Lowercase letters, digits and _.'}
                  error={!editing && (duplicate ? 'A product with this code already exists.' : !!finalCode && !codeOk && 'Use 2-31 lowercase letters, digits or _, starting with a letter.')}
                >
                  <Input id="p-code" value={editing ? product.code : code} disabled={editing} onChange={(e) => setCode(slugify(e.target.value))} placeholder={finalCode || 'sign'} />
                </Field>
              </div>
              <Field id="p-tag" label="Tagline" help={`One line shown under the name in the store. ${tagline.trim().length}/160`}>
                <Input id="p-tag" maxLength={160} value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="Sign documents online, legally binding" />
              </Field>
              <Field id="p-logo" label="Logo (optional)" help={logoError ?? 'Shown on the website and in the store. PNG, JPG or WebP, up to 1 MB. Square works best.'} error={logoError ?? false}>
                <div className="flex items-center gap-4">
                  <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border bg-muted/40">
                    {iconUrl ? <img src={iconUrl} alt="" className="h-full w-full object-contain" /> : <ImagePlus className="h-5 w-5 text-muted-foreground" aria-hidden="true" />}
                  </div>
                  <input ref={fileRef} id="p-logo" type="file" accept={LOGO_TYPES.join(',')} onChange={pickLogo} className="sr-only" />
                  <Button type="button" variant="outline" disabled={uploading} onClick={() => fileRef.current?.click()}>{uploading ? 'Uploading…' : iconUrl ? 'Change logo' : 'Upload logo'}</Button>
                  {iconUrl && !uploading && <Button type="button" variant="ghost" onClick={() => setIconUrl(null)}>Remove</Button>}
                </div>
              </Field>
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="p-cat" label="Category" help="Groups the product in the store.">
                  <Select id="p-cat" value={category} onChange={(e) => setCategory(e.target.value as ProductCategory)}>{categories.map((c) => <option key={c} value={c}>{cap(c)}</option>)}</Select>
                </Field>
                <Field id="p-status" label="Status" help={statusHelp[status]}>
                  <Select id="p-status" value={status} onChange={(e) => setStatus(e.target.value as ProductStatus)}><option value="active">Live</option><option value="coming_soon">Coming soon</option><option value="retired">Retired</option></Select>
                </Field>
              </div>
            </Section>

            <Section title="Access" description="Where customers go once they have subscribed.">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="p-url" label="App URL" help="The “Open” button in the store sends customers here." error={appUrl.trim() !== '' && !/^https?:\/\/\S+$/.test(appUrl.trim()) && 'Must start with http:// or https://'}>
                  <Input id="p-url" type="url" value={appUrl} onChange={(e) => setAppUrl(e.target.value)} placeholder="https://sign.docflow.ae" />
                </Field>
                <Field id="p-kc" label="Keycloak client (optional)" help="The product's sign-in client ID, e.g. sign-web. Leave empty if it is not set up yet.">
                  <Input id="p-kc" value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="sign-web" />
                </Field>
              </div>
            </Section>

            <Section title="Subscription rules" description="Defaults applied when an organisation subscribes.">
              <div className="grid gap-5 sm:grid-cols-2">
                <Field id="p-trial" label="Free trial (days)" help="Length of the free trial for new subscriptions. 0 means no trial; a plan can override it." error={(!Number.isInteger(trialN) || trialN < 0 || trialN > 90) && 'Enter a whole number from 0 to 90.'}>
                  <Input id="p-trial" inputMode="numeric" value={trial} onChange={(e) => setTrial(e.target.value)} />
                </Field>
                <div className="flex flex-col gap-1.5">
                  <span className="text-sm font-medium leading-none">Verified TRN</span>
                  <label className="flex h-10 cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={trn} onChange={(e) => setTrn(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--brand))]" /> Require a verified TRN
                  </label>
                  <p className="text-xs leading-snug text-muted-foreground">Only organisations with a verified UAE Tax Registration Number can subscribe.</p>
                </div>
              </div>
            </Section>
          </div>

          <DialogFooter className="shrink-0 items-center border-t bg-muted/40 px-6 py-4">
            {error && <p role="alert" className="mr-auto text-sm text-destructive">{error}</p>}
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!valid || busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add product'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
