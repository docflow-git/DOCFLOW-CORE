import { useMemo, useState } from 'react';
import { BadgePercent, CheckCircle2, Plus, TicketPercent, Wallet } from 'lucide-react';
import { useCan } from '@/app/AdminMe';
import { useList } from '@/app/useList';
import { loadProducts } from '@/features/products/slice';
import { Button, ConfirmDialog, EmptyState, PageHeader, Panel, SearchInput, Select, StatCard } from '@/shared/ui';
import { CouponDialog, type CouponDialogMode } from '../components/CouponDialog';
import { CouponsTable, type CouponAction } from '../components/CouponsTable';
import { aed, couponStatus, sampleCoupons, statusLabel, type Coupon, type CouponInput, type CouponStatus } from '../data';

const today = () => new Date(Date.now() + 4 * 3_600_000).toISOString().slice(0, 10); // Dubai date

/**
 * Discount codes customers enter at checkout in the store.
 * UI only for now: coupons are sample data kept in page state until the coupon API exists.
 */
export function CouponsPage() {
  const { manage } = useCan();
  const products = useList('products', loadProducts);
  const [rows, setRows] = useState<Coupon[]>(sampleCoupons);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<CouponStatus | ''>('');
  const [dialog, setDialog] = useState<CouponDialogMode | null>(null);
  const [confirm, setConfirm] = useState<{ coupon: Coupon; action: 'end' | 'delete' } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const productList = products.items.map((p) => ({ code: p.code, name: p.name }));
  const productName = (code: string) => products.items.find((p) => p.code === code)?.name ?? code.toUpperCase();

  const active = rows.filter((c) => couponStatus(c) === 'active').length;
  const usedThisMonth = rows.reduce((s, c) => s + c.usedThisMonth, 0);
  const discountThisMonth = rows.reduce((s, c) => s + c.discountThisMonth, 0);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((c) => (!status || couponStatus(c) === status) && (!needle || c.code.toLowerCase().includes(needle) || c.name.toLowerCase().includes(needle)));
  }, [rows, q, status]);

  const flash = (text: string) => { setNotice(text); window.setTimeout(() => setNotice(null), 4000); };
  const patch = (id: string, p: Partial<Coupon>) => setRows((rs) => rs.map((c) => (c.id === id ? { ...c, ...p } : c)));

  const save = (input: CouponInput, publish: boolean) => {
    if (dialog?.kind === 'edit') {
      const live = dialog.coupon.state !== 'draft';
      patch(dialog.coupon.id, { ...input, state: live ? dialog.coupon.state : publish ? 'live' : 'draft' });
      flash(publish ? `${input.code} published.` : `${input.code} saved.`);
    } else {
      setRows((rs) => [{ ...input, id: crypto.randomUUID(), used: 0, usedThisMonth: 0, discountThisMonth: 0, state: publish ? 'live' : 'draft' }, ...rs]);
      flash(publish ? `${input.code} is live. Customers can use it at checkout.` : `${input.code} saved as a draft.`);
    }
    setDialog(null);
  };

  const onAction = (c: Coupon, a: CouponAction) => {
    switch (a) {
      case 'edit': return setDialog({ kind: 'edit', coupon: c });
      case 'duplicate': return setDialog({ kind: 'duplicate', coupon: c });
      case 'publish': patch(c.id, { state: 'live' }); return flash(`${c.code} published.`);
      case 'pause': patch(c.id, { state: 'paused' }); return flash(`${c.code} paused. Customers can't use it until you resume it.`);
      case 'resume': patch(c.id, { state: 'live' }); return flash(`${c.code} resumed.`);
      case 'end':
      case 'delete': return setConfirm({ coupon: c, action: a });
    }
  };

  const runConfirm = () => {
    if (!confirm) return;
    const { coupon: c, action } = confirm;
    if (action === 'delete') { setRows((rs) => rs.filter((x) => x.id !== c.id)); flash(`Draft ${c.code} deleted.`); }
    else {
      patch(c.id, { state: 'ended', endsAt: today() });
      flash(`${c.code} ended. Subscriptions that already have it keep their discount.`);
    }
  };

  return (
    <>
      <PageHeader
        title="Coupons"
        subtitle="Discount codes customers enter at checkout in the store."
        action={manage && <Button onClick={() => setDialog({ kind: 'create' })}><Plus className="h-4 w-4" /> Create coupon</Button>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Active coupons" value={active} hint={`${rows.length} in total`} icon={TicketPercent} />
        <StatCard label="Used this month" value={usedThisMonth} hint="checkouts with a coupon" icon={BadgePercent} />
        <StatCard label="Discount given this month" value={aed(discountThisMonth)} hint="before VAT" icon={Wallet} />
      </div>

      {notice && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-sm text-green-800 dark:border-green-400/30 dark:bg-green-400/15 dark:text-green-200">
          <CheckCircle2 className="h-4 w-4" aria-hidden /> {notice}
        </p>
      )}

      <Panel
        title={`All coupons (${rows.length})`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search code or name…" />
            <div className="w-36"><Select value={status} onChange={(e) => setStatus(e.target.value as CouponStatus | '')} aria-label="Filter by status">
              <option value="">All statuses</option>
              {Object.entries(statusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select></div>
          </div>
        }
      >
        {visible.length
          ? <CouponsTable rows={visible} productName={productName} canManage={manage} onAction={onAction} />
          : <EmptyState icon={TicketPercent} text={q || status ? 'No coupons match your filters.' : 'No coupons yet.'}
              action={manage && !q && !status && <Button size="sm" onClick={() => setDialog({ kind: 'create' })}><Plus className="h-4 w-4" /> Create coupon</Button>} />}
      </Panel>

      <CouponDialog
        mode={dialog}
        products={productList}
        takenCodes={rows.map((c) => c.code)}
        productName={productName}
        onClose={() => setDialog(null)}
        onSave={save}
      />

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        title={confirm?.action === 'delete' ? `Delete ${confirm.coupon.code}?` : `End ${confirm?.coupon.code ?? ''} now?`}
        description={confirm?.action === 'delete'
          ? 'The draft is removed. Nobody has used it.'
          : 'Customers can no longer use the code. Subscriptions that already have the discount keep it. This cannot be undone: create a new coupon to offer it again.'}
        confirmLabel={confirm?.action === 'delete' ? 'Delete draft' : 'End coupon'}
        onConfirm={runConfirm}
      />
    </>
  );
}
