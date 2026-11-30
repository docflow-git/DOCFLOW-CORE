import { MoreHorizontal } from 'lucide-react';
import { Avatar, Badge, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import type { Organisation } from '@/shared/lib/mock-data';

interface Props {
  rows: Organisation[];
  onView?: (o: Organisation) => void;
  onToggleSuspend?: (o: Organisation) => void;
}

export function OrganisationsTable({ rows, onView, onToggleSuspend }: Props) {
  const actions = Boolean(onView || onToggleSuspend);
  return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="pl-6">Organisation</Th><Th>Owner</Th><Th className="text-right">Users</Th><Th className="text-right">Products</Th>
        <Th>TRN</Th><Th className={actions ? '' : 'pr-6'}>Status</Th>{actions && <Th className="w-12 pr-6"><span className="sr-only">Actions</span></Th>}
      </Tr></THead>
      <TBody>
        {rows.map((o) => (
          <Tr key={o.id}>
            <Td className="pl-6">
              <div className="flex items-center gap-3">
                <Avatar name={o.name} />
                <div className="min-w-0"><p className="font-medium">{o.name}</p><p className="font-mono text-xs text-muted-foreground">{o.code}</p></div>
              </div>
            </Td>
            <Td className="text-muted-foreground">{o.owner}</Td>
            <Td className="text-right">{o.users}</Td>
            <Td className="text-right">{o.products}</Td>
            <Td><Badge variant={o.trnVerified ? 'success' : 'warning'}>{o.trnVerified ? 'Verified' : 'Pending'}</Badge></Td>
            <Td className={actions ? '' : 'pr-6'}><Badge variant={o.status === 'active' ? 'success' : 'danger'}>{o.status === 'active' ? 'Active' : 'Suspended'}</Badge></Td>
            {actions && (
              <Td className="pr-6">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${o.name}`}><MoreHorizontal className="h-4 w-4" /></Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {onView && <DropdownMenuItem onSelect={() => onView(o)}>View details</DropdownMenuItem>}
                    {onToggleSuspend && (
                      <DropdownMenuItem className={o.status === 'active' ? 'text-destructive focus:text-destructive' : ''} onSelect={() => onToggleSuspend(o)}>
                        {o.status === 'active' ? 'Suspend' : 'Reactivate'}
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              </Td>
            )}
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
