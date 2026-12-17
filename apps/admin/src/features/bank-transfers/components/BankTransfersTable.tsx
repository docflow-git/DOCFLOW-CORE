import { Paperclip } from 'lucide-react';
import { Badge, Button, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { aed2, day, daysSince, isOverdue, statusLabel, statusVariant, type BankTransfer } from '../data';

export function BankTransfersTable({ rows, onOpen }: { rows: BankTransfer[]; onOpen: (t: BankTransfer) => void }) {
  return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="pl-6">Proforma / order</Th><Th>Organisation</Th><Th>Products</Th><Th className="text-right">Amount</Th><Th>Issued</Th><Th>Status</Th><Th className="pr-6 text-right">Action</Th>
      </Tr></THead>
      <TBody>
        {rows.map((t) => {
          const overdue = isOverdue(t);
          return (
            <Tr key={t.id} className="cursor-pointer" onClick={() => onOpen(t)}>
              <Td className="pl-6">
                <p className="font-medium">{t.proforma}</p>
                <p className="text-xs text-muted-foreground">Order {t.orderNumber}</p>
              </Td>
              <Td>
                <p>{t.organisation.name}</p>
                <p className="text-xs text-muted-foreground">{t.organisation.publicCode}</p>
              </Td>
              <Td>
                <p>{t.lines.map((l) => l.product).join(', ')}</p>
                <p className="text-xs text-muted-foreground">{t.lines.map((l) => l.plan).join(', ')}</p>
              </Td>
              <Td className="whitespace-nowrap text-right font-medium">{aed2(t.total)}</Td>
              <Td className="whitespace-nowrap">
                <p className="text-muted-foreground">{day(t.issuedAt)}</p>
                <p className={overdue ? 'text-xs font-medium text-destructive' : 'text-xs text-muted-foreground'}>
                  {overdue ? `Overdue by ${daysSince(t.dueAt)}d` : `${daysSince(t.issuedAt)}d ago`}
                </p>
              </Td>
              <Td>
                <Badge variant={overdue ? 'danger' : statusVariant[t.status]}>{overdue ? 'Overdue' : statusLabel[t.status]}</Badge>
                {t.status === 'review' && t.customerClaim?.proofFile && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Paperclip className="h-3 w-3" aria-hidden /> Proof attached</p>
                )}
              </Td>
              <Td className="pr-6 text-right">
                <Button size="sm" variant={t.status === 'review' ? 'default' : 'outline'} onClick={(e) => { e.stopPropagation(); onOpen(t); }}>
                  {t.status === 'review' ? 'Review' : 'View'}
                </Button>
              </Td>
            </Tr>
          );
        })}
      </TBody>
    </Table>
  );
}
