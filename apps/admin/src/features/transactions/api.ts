import { apiRequest } from '@/shared/lib/api';

export type TransactionStatus = 'paid' | 'failed' | 'open' | 'void';

/** One item of GET /api/v1/admin/transactions. */
export interface Transaction {
  id: string;
  invoiceNumber: string | null;
  status: TransactionStatus;
  organisation: { id: string; name: string; publicCode: string };
  product: { code: string };
  plan: { name: string };
  /** Decimal strings ("99.00"): shown as they are, never turned into numbers. */
  amount: { currency: string; due: string; paid: string; tax: string };
  billingReason: string | null;
  attemptCount: number;
  failureReason: string | null;
  issuedAt: string;
  paidAt: string | null;
  /** Stripe's invoice page and the invoice PDF. */
  invoice: { hostedUrl: string | null; pdfUrl: string | null };
  /** The card-payment receipt (paid transactions only): Stripe's receipt page and a direct PDF of it. */
  receipt: { url: string | null; pdfUrl: string | null };
  stripeInvoiceId: string;
}
export interface TransactionPage { items: Transaction[]; page: number; limit: number; total: number; totalPages: number }

export interface TransactionFilters { q: string; status: string; from: string; to: string }
export const emptyFilters: TransactionFilters = { q: '', status: '', from: '', to: '' };
export const PAGE_SIZE = 20;

export function listTransactions(f: TransactionFilters, page: number): Promise<TransactionPage> {
  const qs = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  for (const [k, v] of Object.entries(f)) if (v.trim()) qs.set(k, v.trim());
  return apiRequest<TransactionPage>(`/api/v1/admin/transactions?${qs}`);
}
