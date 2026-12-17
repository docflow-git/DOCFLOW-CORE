import { Copy, MoreHorizontal, Pause, Pencil, Play, Rocket, Square, Trash2 } from 'lucide-react';
import { Badge, Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import { appliesText, couponStatus, day, discountText, statusLabel, statusVariant, type Coupon } from '../data';

export type CouponAction = 'edit' | 'duplicate' | 'publish' | 'pause' | 'resume' | 'end' | 'delete';

interface Props {
  rows: Coupon[];
  productName: (code: string) => string;
  canManage: boolean;
  onAction: (c: Coupon, a: CouponAction) => void;
}

function UsageBar({ used, max }: { used: number; max: number | null }) {
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <div className="min-w-24">
      <p className="tabular-nums">{used.toLocaleString('en-US')} / {max ? max.toLocaleString('en-US') : '—'}</p>
      {max != null && (
        <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className={pct >= 90 ? 'h-full bg-amber-500' : 'h-full bg-brand'} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}

export function CouponsTable({ rows, productName, canManage, onAction }: Props) {
  return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="pl-6">Code</Th><Th>Discount</Th><Th>Applies to</Th><Th>Used</Th><Th>Ends</Th><Th>Status</Th><Th className="pr-6"><span className="sr-only">Actions</span></Th>
      </Tr></THead>
      <TBody>
        {rows.map((c) => {
          const status = couponStatus(c);
          const item = (a: CouponAction, label: string, Icon: typeof Pencil, danger = false) => (
            <DropdownMenuItem onSelect={() => onAction(c, a)} className={danger ? 'text-destructive focus:text-destructive' : undefined}><Icon className="h-4 w-4" />{label}</DropdownMenuItem>
          );
          return (
            <Tr key={c.id}>
              <Td className="pl-6">
                <p className="font-mono font-semibold">{c.code}</p>
                <p className="text-xs text-muted-foreground">{c.name}</p>
              </Td>
              <Td className="whitespace-nowrap">
                {discountText(c)}
                {c.newCustomersOnly && <p className="text-xs text-muted-foreground">New customers only</p>}
              </Td>
              <Td>{appliesText(c, productName)}</Td>
              <Td><UsageBar used={c.used} max={c.maxUses} /></Td>
              <Td className="whitespace-nowrap">
                {c.endsAt ? day(c.endsAt) : <span className="text-muted-foreground">No end</span>}
                {status === 'scheduled' && c.startsAt && <p className="text-xs text-muted-foreground">Starts {day(c.startsAt)}</p>}
              </Td>
              <Td><Badge variant={statusVariant[status]}>{statusLabel[status]}</Badge></Td>
              <Td className="pr-6 text-right">
                {canManage && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Actions for ${c.code}`}><MoreHorizontal className="h-4 w-4" /></Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {status !== 'ended' && item('edit', 'Edit', Pencil)}
                      {item('duplicate', 'Duplicate', Copy)}
                      {status === 'draft' && item('publish', 'Publish', Rocket)}
                      {(status === 'active' || status === 'scheduled') && item('pause', 'Pause', Pause)}
                      {status === 'paused' && item('resume', 'Resume', Play)}
                      {status !== 'draft' && status !== 'ended' && <><DropdownMenuSeparator />{item('end', 'End now', Square, true)}</>}
                      {status === 'draft' && <><DropdownMenuSeparator />{item('delete', 'Delete draft', Trash2, true)}</>}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </Td>
            </Tr>
          );
        })}
      </TBody>
    </Table>
  );
}
