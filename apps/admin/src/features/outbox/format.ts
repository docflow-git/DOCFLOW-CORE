import type { EmailStatus } from './api';

const KINDS: Record<string, string> = { payment_success: 'Payment received' };
/** "payment_success" -> "Payment received"; a type we have no label for becomes "Some type". */
export const kindLabel = (kind: string) => KINDS[kind] ?? kind.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export const statusLabel: Record<EmailStatus, string> = { pending: 'Pending', sent: 'Sent', failed: 'Failed' };
export const statusVariant = { pending: 'warning', sent: 'success', failed: 'danger' } as const satisfies Record<EmailStatus, string>;

export const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Dubai' }) : '—';
