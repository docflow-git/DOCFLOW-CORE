import { Badge, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { aed } from '@/shared/lib/format';
import { monthlyValue, type SubStatus, type Subscription } from '@/shared/lib/mock-data';

const variant = { active: 'success', trialing: 'info', past_due: 'warning', canceled: 'danger' } as const;
export const statusLabel: Record<SubStatus, string> = { active: 'Active', trialing: 'Trialing', past_due: 'Past due', canceled: 'Canceled' };
// Product names will come from the products API once subscriptions are served by the API.
export const productName = (code: string) => code;

export const SubStatusBadge = ({ status }: { status: SubStatus }) => <Badge variant={variant[status]}>{statusLabel[status]}</Badge>;

export function SubscriptionsTable({ rows }: { rows: Subscription[] }) {
  return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="pl-6">Organisation</Th><Th>Product</Th><Th>Plan</Th><Th>Status</Th>
        <Th className="text-right">Seats</Th><Th className="text-right">Price</Th><Th className="text-right">Monthly</Th><Th className="pr-6">Renews</Th>
      </Tr></THead>
      <TBody>
        {rows.map((s) => (
          <Tr key={s.id}>
            <Td className="pl-6 font-medium">{s.org}</Td>
            <Td>{productName(s.product)}</Td>
            <Td className="text-muted-foreground">{s.plan}</Td>
            <Td><SubStatusBadge status={s.status} /></Td>
            <Td className="text-right">{s.seats}</Td>
            <Td className="text-right">{aed(s.amount)} <span className="text-xs text-muted-foreground">/ {s.interval === 'year' ? 'yr' : 'mo'}</span></Td>
            <Td className="text-right">{s.status === 'active' ? aed(monthlyValue(s)) : '—'}</Td>
            <Td className="pr-6 text-muted-foreground">{s.renews}</Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
