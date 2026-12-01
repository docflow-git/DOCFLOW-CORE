import { Avatar, Badge, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import type { EmailItem } from '../api';
import { kindLabel, statusLabel, statusVariant, when } from '../format';

interface Props { rows: EmailItem[]; onOpen: (e: EmailItem) => void }

export function EmailsTable({ rows, onOpen }: Props) {
  return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="pl-6">To</Th><Th>Type</Th><Th>Organisation</Th><Th>Status</Th>
        <Th className="text-right">Attempts</Th><Th>Created</Th><Th className="pr-6">Sent</Th>
      </Tr></THead>
      <TBody>
        {rows.map((e) => (
          <Tr
            key={e.id}
            tabIndex={0}
            onClick={() => onOpen(e)}
            onKeyDown={(ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onOpen(e); } }}
            aria-label={`Open email to ${e.to}`}
            className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Td className="pl-6">
              <div className="flex items-center gap-3">
                <Avatar name={e.to} />
                <span className="min-w-0 truncate font-medium">{e.to}</span>
              </div>
            </Td>
            <Td>{kindLabel(e.kind)}</Td>
            <Td>
              {e.organisation ? (
                <><p className="font-medium">{e.organisation.name}</p><p className="font-mono text-xs text-muted-foreground">{e.organisation.publicCode}</p></>
              ) : <span className="text-muted-foreground">—</span>}
            </Td>
            <Td><Badge variant={statusVariant[e.status]}>{statusLabel[e.status]}</Badge></Td>
            <Td className="text-right tabular-nums">
              {e.attempts} <span className="text-xs text-muted-foreground">/ {e.maxAttempts}</span>
            </Td>
            <Td className="whitespace-nowrap text-muted-foreground">{when(e.createdAt)}</Td>
            <Td className="whitespace-nowrap pr-6 text-muted-foreground">{when(e.sentAt)}</Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
