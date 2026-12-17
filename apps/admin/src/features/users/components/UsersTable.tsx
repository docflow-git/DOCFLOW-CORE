import { BadgeCheck } from 'lucide-react';
import { Avatar, Badge, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import type { AdminUser } from '../api';

export const dateTime = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never');
const day = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
const statusVariant = { active: 'success', disabled: 'warning', deleted: 'danger' } as const;

export function UsersTable({ rows, compact, onView }: { rows: AdminUser[]; compact?: boolean; onView?: (u: AdminUser) => void }) {
  return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="pl-6">User</Th><Th>Status</Th><Th>Owns</Th>{!compact && <Th>Last login</Th>}<Th className="pr-6">Joined</Th>
      </Tr></THead>
      <TBody>
        {rows.map((u) => (
          <Tr key={u.id} className={onView ? 'cursor-pointer' : ''} onClick={() => onView?.(u)}>
            <Td className="pl-6">
              <div className="flex items-center gap-3">
                <Avatar name={u.name ?? u.email} />
                <div className="min-w-0">
                  <p className="font-medium">{u.name ?? <span className="text-muted-foreground">No name yet</span>}</p>
                  <p className="flex items-center gap-1 text-xs text-muted-foreground">
                    {u.email}
                    {u.emailVerified && <BadgeCheck className="h-3.5 w-3.5 text-green-600" aria-label="Email verified" />}
                  </p>
                </div>
              </div>
            </Td>
            <Td><Badge variant={statusVariant[u.status]}>{u.status[0]!.toUpperCase() + u.status.slice(1)}</Badge></Td>
            <Td>
              {u.organisations.length ? (
                <div className="flex flex-wrap gap-1">
                  {u.organisations.map((o) => <Badge key={o.publicCode} variant="info" title={o.publicCode}>{o.name}</Badge>)}
                </div>
              ) : <span className="text-muted-foreground">—</span>}
            </Td>
            {!compact && <Td className="whitespace-nowrap text-muted-foreground">{dateTime(u.lastLoginAt)}</Td>}
            <Td className="whitespace-nowrap pr-6 text-muted-foreground">{day(u.createdAt)}</Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
