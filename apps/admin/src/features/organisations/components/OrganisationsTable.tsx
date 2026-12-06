import { Avatar, Badge, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import type { Organisation } from '@/shared/lib/mock-data';

interface Props {
  rows: Organisation[];
  onView?: (o: Organisation) => void;
}

export function OrganisationsTable({ rows, onView }: Props) {
    return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="pl-6">Organisation</Th><Th>Owner</Th><Th>Products</Th><Th>Subscriptions</Th>
        <Th>TRN</Th><Th className="pr-6">Status</Th>
      </Tr></THead>
      <TBody>
        {rows.map((o) => (
          <Tr key={o.id} className={onView ? 'cursor-pointer' : ''} onClick={() => onView?.(o)}>
            <Td className="pl-6">
              <div className="flex items-center gap-3">
                <Avatar name={o.name} />
                <div className="min-w-0"><p className="font-medium">{o.name}</p><p className="font-mono text-xs text-muted-foreground">{o.code}</p><p className="select-all font-mono text-[11px] text-muted-foreground/70" title="Organisation ID">{o.id}</p></div>
              </div>
            </Td>
            <Td><p className="text-muted-foreground">{o.owner}</p><p className="select-all font-mono text-[11px] text-muted-foreground/70" title="User ID">{o.ownerId}</p></Td>
            <Td>
              <div className="flex flex-wrap gap-1">
                {o.products.map((p) => <Badge key={p.code} variant={p.status === 'active' || p.status === 'trialing' ? 'info' : 'warning'} title={p.status}>{p.name}</Badge>)}
                {!o.products.some((p) => p.code === o.createdFrom.code) && <Badge variant="neutral" title="Created from this product; not subscribed to it">{o.createdFrom.name} · no subscription</Badge>}
              </div>
            </Td>
            <Td>
              {o.subscriptions ? (
                <div className="flex flex-col items-start gap-0.5">
                  <Badge variant={o.activeSubscriptions ? 'success' : 'warning'}>{o.activeSubscriptions} active</Badge>
                </div>
              ) : <span className="text-muted-foreground">None</span>}
            </Td>
            <Td><Badge variant={o.trnVerified ? 'success' : 'warning'}>{o.trnVerified ? 'Verified' : 'Pending'}</Badge></Td>
            <Td className="pr-6"><Badge variant={o.status === 'active' ? 'success' : 'danger'}>{o.status === 'active' ? 'Active' : o.status === 'closed' ? 'Closed' : 'Suspended'}</Badge></Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
