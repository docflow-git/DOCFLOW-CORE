import { Badge, Button, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { intervalText, money, type Plan } from '../api';

const statusBadge = { draft: ['neutral', 'Draft'], active: ['success', 'Live'], archived: ['warning', 'Archived'] } as const;

interface Props {
  rows: Plan[];
  productName: (code: string) => string;
  onOpen: (p: Plan) => void;
  onPublish: (p: Plan) => void;
  onArchive: (p: Plan) => void;
  onDiscard: (p: Plan) => void;
}

/** draft: Edit, Publish, Discard. active: Edit, Archive. archived: View only. */
export function PlansTable({ rows, productName, onOpen, onPublish, onArchive, onDiscard }: Props) {
  return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="pl-6">Plan</Th><Th>Product</Th><Th>Price</Th><Th className="text-right">Max users</Th><Th>Status</Th><Th>Store</Th><Th className="pr-6 text-right">Actions</Th>
      </Tr></THead>
      <TBody>
        {rows.map((p) => {
          const [variant, label] = statusBadge[p.status];
          return (
            <Tr key={p.id}>
              <Td className="pl-6"><p className="font-medium">{p.name}</p><p className="text-xs text-muted-foreground">{p.code}</p></Td>
              <Td>{productName(p.productCode)}</Td>
              <Td>
                {Number(p.priceAmount) === 0 ? <p className="font-medium">Free</p> : <p className="font-medium">{money(p.priceAmount, p.currency)} <span className="font-normal text-muted-foreground">{intervalText(p)}</span></p>}
                <p className="text-xs text-muted-foreground">{Number(p.priceAmount) === 0 ? '' : p.vatInclusive ? 'incl. VAT' : 'excl. VAT'}{p.trialDays ? `${Number(p.priceAmount) === 0 ? '' : ' · '}${p.trialDays}-day trial` : ''}</p>
              </Td>
              <Td className="text-right">{p.maxUsers ?? 'Unlimited'}</Td>
              <Td><Badge variant={variant}>{label}</Badge></Td>
              <Td className="text-muted-foreground">{p.isPublic ? 'Listed' : 'Hidden'}</Td>
              <Td className="pr-6 text-right">
                <div className="flex justify-end gap-1">
                  {p.status === 'draft' && <Button variant="ghost" size="sm" className="text-brand" onClick={() => onPublish(p)}>Publish</Button>}
                  <Button variant="ghost" size="sm" onClick={() => onOpen(p)}>{p.status === 'archived' ? 'View' : 'Edit'}</Button>
                  {p.status === 'draft' && <Button variant="ghost" size="sm" className="text-destructive" onClick={() => onDiscard(p)}>Discard</Button>}
                  {p.status === 'active' && <Button variant="ghost" size="sm" className="text-destructive" onClick={() => onArchive(p)}>Archive</Button>}
                </div>
              </Td>
            </Tr>
          );
        })}
      </TBody>
    </Table>
  );
}
