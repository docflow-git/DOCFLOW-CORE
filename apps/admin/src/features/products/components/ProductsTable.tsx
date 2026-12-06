import { Badge, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { aed } from '@/shared/lib/format';
import { Button } from '@/shared/ui';
import type { Product } from '@/shared/lib/mock-data';

/** What a product's plans look like at a glance, in words that cannot be confused with the product's own "Live" status. */
function PlansCell({ c, productLive }: { c?: PlanCount; productLive: boolean }) {
  if (!c?.total) {
    return <div className="flex flex-col items-end gap-1"><span className="text-muted-foreground">No plans</span>{productLive && <Badge variant="warning">Nothing to buy yet</Badge>}</div>;
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <span className="font-medium">{c.total} {c.total === 1 ? 'plan' : 'plans'}</span>
      <div className="flex flex-wrap justify-end gap-1">
        {c.live > 0 && <Badge variant="success">{c.live} on sale</Badge>}
        {c.draft > 0 && <Badge variant="neutral">{c.draft} draft</Badge>}
        {c.archived > 0 && <Badge variant="neutral">{c.archived} archived</Badge>}
        {c.live === 0 && productLive && <Badge variant="warning">Nothing on sale yet</Badge>}
      </div>
    </div>
  );
}

type WithStats<P> = P & { subscribers: number; mrr: number };

export interface PlanCount { total: number; live: number; draft: number; archived: number }

/** `planCounts` adds a Plans column (shown on the Products page; the dashboard leaves it out). */
export function ProductsTable<P extends Product>({ rows, totalMrr, totalSubscribers, onEdit, planCounts }: { rows: WithStats<P>[]; totalMrr: number; totalSubscribers: number; onEdit?: (p: P) => void; planCounts?: Map<string, PlanCount> | null }) {
  const totalPlans = planCounts ? [...planCounts.values()].reduce((a, c) => a + c.total, 0) : 0;
  return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="pl-6">Product</Th><Th>Status</Th>{planCounts !== undefined && <Th className="text-right" title="On sale = published, customers can buy it. Draft = not published yet.">Plans</Th>}<Th className="text-right">Subscribers</Th><Th className="text-right">Monthly revenue</Th><Th className={onEdit ? 'text-right' : 'pr-6 text-right'}>Share</Th>{onEdit && <Th className="pr-6 text-right">Actions</Th>}
      </Tr></THead>
      <TBody>
        {rows.map((p) => (
          <Tr key={p.id}>
            <Td className="pl-6"><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.tagline}</p></Td>
            <Td><Badge variant={p.status === 'active' ? 'success' : p.status === 'coming_soon' ? 'warning' : 'neutral'}>{p.status === 'coming_soon' ? 'Coming soon' : p.status === 'active' ? 'Live' : 'Retired'}</Badge></Td>
            {planCounts !== undefined && (
              <Td className="text-right">
                {!planCounts ? <span className="text-muted-foreground">—</span> : <PlansCell c={planCounts.get(p.code)} productLive={p.status === 'active'} />}
              </Td>
            )}
            <Td className="text-right">{p.subscribers}</Td>
            <Td className="text-right">{aed(p.mrr)}</Td>
            <Td className={onEdit ? 'text-right text-muted-foreground' : 'pr-6 text-right text-muted-foreground'}>{totalMrr ? Math.round((p.mrr / totalMrr) * 100) : 0}%</Td>
            {onEdit && <Td className="pr-6 text-right"><Button variant="ghost" size="sm" onClick={() => onEdit(p)}>Edit</Button></Td>}
          </Tr>
        ))}
        <Tr className="bg-muted font-semibold hover:bg-muted">
          <Td className="pl-6">Total</Td><Td />{planCounts !== undefined && <Td className="text-right">{planCounts ? totalPlans : '—'}</Td>}
          <Td className="text-right">{totalSubscribers}</Td><Td className="text-right">{aed(totalMrr)}</Td><Td className="pr-6" />{onEdit && <Td />}
        </Tr>
      </TBody>
    </Table>
  );
}
