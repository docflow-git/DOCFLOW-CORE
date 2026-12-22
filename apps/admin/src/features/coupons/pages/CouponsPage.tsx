import { useMemo, useState } from 'react';
import { Archive, BadgePercent, Megaphone, Pencil, Plus, Send, TicketPercent, Copy } from 'lucide-react';
import { useCan } from '@/app/AdminMe';
import { useList } from '@/app/useList';
import { loadProducts } from '@/features/products/slice';
import { ActionDialog, AsyncBoundary, Badge, Button, Notice, PageHeader, Panel, ReadOnlyNote, SearchInput, Select, StatCard, Table, TBody, Td, Th, THead, Tabs, Tr } from '@/shared/ui';
import { dateText } from '@/shared/lib/money';
import { useAsync } from '@/shared/lib/useAsync';
import { archiveCoupon, listCampaigns, listCoupons, publishCoupon, type Coupon, type CouponState } from '../api';
import { CampaignsPanel } from '../components/CampaignsPanel';
import { CouponDetail } from '../components/CouponDetail';
import { CouponDialog, type CouponDialogMode } from '../components/CouponDialog';
import { discountText } from '../form';

const variant = { draft: 'warning', active: 'success', archived: 'neutral' } as const;
const label: Record<CouponState, string> = { draft: 'Draft', active: 'Published', archived: 'Archived' };

/**
 * Discount codes and campaigns. Core owns the rules (Stripe cannot enforce them all). Staff can create, edit, publish and archive.
 * There is no delete: the API has no such route and a coupon that may have been used must stay in the history.
 */
export function CouponsPage() {
  const { manage } = useCan();
  const products = useList('products', loadProducts);
  const coupons = useAsync(listCoupons, []);
  const campaigns = useAsync(listCampaigns, []);
  const [tab, setTab] = useState<'coupons' | 'campaigns'>('coupons');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<CouponState | ''>('');
  const [dialog, setDialog] = useState<CouponDialogMode | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ coupon: Coupon; action: 'publish' | 'archive' } | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const rows = coupons.data ?? [];
  const productList = products.items.map((p) => ({ code: p.code, name: p.name }));
  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter((c) => (!status || c.status === status) && (!needle || (c.code ?? '').toLowerCase().includes(needle) || c.name.toLowerCase().includes(needle)));
  }, [rows, q, status]);
  const active = rows.filter((c) => c.status === 'active').length;
  const redeemed = rows.reduce((s, c) => s + (c.redeemed ?? 0), 0);
  const flash = (t: string) => { setNotice(t); window.setTimeout(() => setNotice(null), 5000); };
  const reloadAll = () => { coupons.reload(); campaigns.reload(); };
  const opened = rows.find((c) => c.id === detail) ?? null;

  return (
    <>
      <PageHeader title="Coupons" subtitle="Discount codes and campaigns. Core checks every rule at checkout." action={manage && tab === 'coupons' && <Button onClick={() => setDialog({ kind: 'create' })}><Plus className="h-4 w-4" /> Create coupon</Button>} />
      {!manage && <ReadOnlyNote />}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Published coupons" value={active} hint={`${rows.length} in total`} icon={TicketPercent} />
        <StatCard label="Redemptions" value={redeemed} hint="paid orders with a coupon" icon={BadgePercent} />
        <StatCard label="Campaigns" value={campaigns.data?.filter((c) => c.status === 'active').length ?? 0} hint="active" icon={Megaphone} />
      </div>
      {notice && <Notice kind="ok">{notice}</Notice>}

      <Panel title="Offers">
        <Tabs label="Coupons or campaigns" value={tab} onChange={setTab} tabs={[{ key: 'coupons', label: 'Coupons', count: rows.length }, { key: 'campaigns', label: 'Campaigns', count: campaigns.data?.length }]} />
        {tab === 'campaigns' ? (
          <CampaignsPanel state={campaigns} canManage={manage} onChanged={(m) => { campaigns.reload(); flash(m); }} />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 border-b px-6 py-3">
              <SearchInput value={q} onChange={setQ} placeholder="Search code or name…" />
              <div className="w-40"><Select value={status} onChange={(e) => setStatus(e.target.value as CouponState | '')} aria-label="Filter by status">
                <option value="">All statuses</option>{(Object.keys(label) as CouponState[]).map((k) => <option key={k} value={k}>{label[k]}</option>)}
              </Select></div>
            </div>
            <AsyncBoundary status={coupons.status} error={coupons.error} onRetry={coupons.reload} isEmpty={!visible.length} emptyIcon={TicketPercent}
              emptyText={q || status ? 'No coupons match your filters.' : 'No coupons yet.'}
              emptyAction={manage && !q && !status && <Button size="sm" onClick={() => setDialog({ kind: 'create' })}><Plus className="h-4 w-4" /> Create coupon</Button>}>
              <Table>
                <THead><Tr className="hover:bg-transparent"><Th className="pl-6">Coupon</Th><Th>Discount</Th><Th>Status</Th><Th>Uses</Th><Th>Valid</Th><Th className="pr-6 text-right">Actions</Th></Tr></THead>
                <TBody>
                  {visible.map((c) => (
                    <Tr key={c.id}>
                      <Td className="pl-6"><button className="text-left" onClick={() => setDetail(c.id)}>
                        <p className="font-mono font-medium">{c.code ?? <span className="font-sans text-muted-foreground">Generated codes ({c.generated_codes ?? 0})</span>}</p>
                        <p className="text-xs text-muted-foreground">{c.name}{c.campaign_name ? ` · ${c.campaign_name}` : ''}</p></button></Td>
                      <Td>{discountText(c)}</Td>
                      <Td><Badge variant={variant[c.status]}>{label[c.status]}</Badge></Td>
                      <Td>{c.redeemed ?? 0}{c.max_redemptions ? ` / ${c.max_redemptions}` : ''}{c.reserved ? <span className="text-xs text-muted-foreground"> (+{c.reserved} held)</span> : null}</Td>
                      <Td className="whitespace-nowrap text-muted-foreground">{c.starts_at || c.ends_at ? `${dateText(c.starts_at)} → ${dateText(c.ends_at)}` : 'Always'}</Td>
                      <Td className="pr-6">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setDetail(c.id)}>Details</Button>
                          {manage && c.status !== 'archived' && <Button variant="ghost" size="icon" aria-label={`Edit ${c.name}`} onClick={() => setDialog({ kind: 'edit', coupon: c })}><Pencil className="h-4 w-4" /></Button>}
                          {manage && <Button variant="ghost" size="icon" aria-label={`Duplicate ${c.name}`} onClick={() => setDialog({ kind: 'duplicate', coupon: c })}><Copy className="h-4 w-4" /></Button>}
                          {manage && c.status === 'draft' && <Button variant="ghost" size="icon" aria-label={`Publish ${c.name}`} onClick={() => setConfirm({ coupon: c, action: 'publish' })}><Send className="h-4 w-4" /></Button>}
                          {manage && c.status !== 'archived' && <Button variant="ghost" size="icon" aria-label={`Archive ${c.name}`} onClick={() => setConfirm({ coupon: c, action: 'archive' })}><Archive className="h-4 w-4" /></Button>}
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </AsyncBoundary>
          </>
        )}
      </Panel>

      <CouponDialog mode={dialog} products={productList} campaigns={campaigns.data ?? []} onClose={() => setDialog(null)} onSaved={(m) => { setDialog(null); reloadAll(); flash(m); }} />
      <CouponDetail coupon={opened} canManage={manage} onClose={() => setDetail(null)} onChanged={coupons.reload} />
      <ActionDialog
        open={!!confirm} onClose={() => setConfirm(null)}
        title={confirm?.action === 'archive' ? `Archive ${confirm.coupon.code ?? confirm.coupon.name}?` : `Publish ${confirm?.coupon.code ?? confirm?.coupon.name ?? ''}?`}
        description={confirm?.action === 'archive'
          ? 'Customers can no longer use it and unused generated codes are voided. Past redemptions stay in the history. An archived coupon cannot be changed or published again.'
          : 'Customers can use it at checkout straight away. After publishing only the end date and total uses can change.'}
        confirmLabel={confirm?.action === 'archive' ? 'Archive coupon' : 'Publish coupon'} destructive={confirm?.action === 'archive'}
        onConfirm={async () => {
          if (!confirm) return;
          const { coupon: c, action } = confirm;
          await (action === 'archive' ? archiveCoupon(c.id) : publishCoupon(c.id));
          reloadAll(); flash(`${c.code ?? c.name} ${action === 'archive' ? 'archived' : 'published'}.`);
        }}
      />
    </>
  );
}
