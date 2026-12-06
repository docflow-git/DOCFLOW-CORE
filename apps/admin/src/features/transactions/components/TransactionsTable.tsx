import { Download } from 'lucide-react';
import { Badge, Table, TBody, Td, Th, THead, Tr } from '@/shared/ui';
import type { Transaction, TransactionStatus } from '../api';

export const statusLabel: Record<TransactionStatus, string> = { paid: 'Paid', failed: 'Failed', open: 'Open', void: 'Void' };
const variant = { paid: 'success', failed: 'danger', open: 'warning', void: 'neutral' } as const satisfies Record<TransactionStatus, string>;
const reason: Record<string, string> = { subscription_create: 'First payment', subscription_cycle: 'Renewal', subscription_update: 'Plan change' };

const when = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dubai' });
/** "1234.5" is never parsed: the decimal string from the API only gets thousands separators. */
const money = (currency: string, amount: string) => { const [whole = '0', frac] = amount.split('.'); return `${currency} ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${frac ? `.${frac}` : ''}`; };
/** Only https links from Stripe are put in an href. */
const safe = (url: string | null) => (url && /^https:\/\//i.test(url) ? url : null);

/** Two downloads: the invoice (what was billed) and the receipt (proof the card was charged: paid transactions only). */
function Downloads({ t }: { t: Transaction }) {
  const invoice = safe(t.invoice.pdfUrl) ?? safe(t.invoice.hostedUrl);
  const receipt = t.status === 'paid' ? safe(t.receipt.pdfUrl) ?? safe(t.receipt.url) : null;
  if (!invoice && !receipt) return <span className="text-muted-foreground">—</span>;
  const link = 'inline-flex items-center gap-1 rounded-md border border-input px-2.5 py-1 text-xs font-medium text-brand hover:bg-accent';
  const item = (href: string, label: string, aria: string) => (
    <a href={href} target="_blank" rel="noopener noreferrer" download className={link} aria-label={aria}><Download className="h-3.5 w-3.5" />{label}</a>
  );
  return (
    <div className="flex justify-end gap-2">
      {invoice && item(invoice, 'Invoice', `Download invoice ${t.invoiceNumber ?? ''}`)}
      {receipt && item(receipt, 'Receipt', `Download receipt for invoice ${t.invoiceNumber ?? ''}`)}
    </div>
  );
}

export function TransactionsTable({ rows }: { rows: Transaction[] }) {
  return (
    <Table>
      <THead><Tr className="hover:bg-transparent">
        <Th className="pl-6">Invoice</Th><Th>Date</Th><Th>Organisation</Th><Th>Product / plan</Th><Th className="text-right">Amount</Th><Th>Status</Th><Th className="pr-6 text-right">Downloads</Th>
      </Tr></THead>
      <TBody>
        {rows.map((t) => (
          <Tr key={t.id}>
            <Td className="pl-6">
              <p className="font-medium">{t.invoiceNumber ?? <span className="text-muted-foreground">Not numbered yet</span>}</p>
              {t.billingReason && <p className="text-xs text-muted-foreground">{reason[t.billingReason] ?? t.billingReason}</p>}
            </Td>
            <Td className="whitespace-nowrap text-muted-foreground">{when(t.issuedAt)}</Td>
            <Td>{t.organisation.name}</Td>
            <Td><p>{t.product.code.toUpperCase()}</p><p className="text-xs text-muted-foreground">{t.plan.name}</p></Td>
            <Td className="whitespace-nowrap text-right font-medium">{money(t.amount.currency, t.status === 'paid' ? t.amount.paid : t.amount.due)}</Td>
            <Td>
              <Badge variant={variant[t.status]}>{statusLabel[t.status]}</Badge>
              {t.status === 'failed' && <p className="mt-1 text-xs text-muted-foreground">{t.failureReason ?? `Attempt ${t.attemptCount}`}</p>}
            </Td>
            <Td className="pr-6"><Downloads t={t} /></Td>
          </Tr>
        ))}
      </TBody>
    </Table>
  );
}
