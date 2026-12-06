import { apiRequest } from '@/shared/lib/api';

/** The table stores "dead"; the API and this page call it "failed". */
export type EmailStatus = 'pending' | 'sent' | 'failed';

/** One row of GET /api/v1/admin/email-outbox. */
export interface EmailItem {
  id: string;
  kind: string;
  to: string;
  organisation: { id: string; name: string; publicCode: string } | null;
  subscriptionId: string | null;
  status: EmailStatus;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: string;
  lastError: string | null;
  messageId: string | null;
  createdAt: string;
  sentAt: string | null;
}
/** GET /api/v1/admin/email-outbox/:id: the template data has secrets and links already removed. */
export interface EmailDetail extends EmailItem { templateData: Record<string, unknown> }
export interface EmailPage { items: EmailItem[]; page: number; limit: number; total: number; totalPages: number }

export interface EmailFilters { status: '' | EmailStatus; kind: string; q: string; from: string; to: string }
export const emptyFilters: EmailFilters = { status: '', kind: '', q: '', from: '', to: '' };
export const PAGE_SIZE = 50;

export function listEmails(f: EmailFilters, page: number): Promise<EmailPage> {
  const qs = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  for (const [k, v] of Object.entries(f)) if (v.trim()) qs.set(k, v.trim());
  return apiRequest<EmailPage>(`/api/v1/admin/email-outbox?${qs}`);
}
export const getEmail = (id: string) => apiRequest<EmailDetail>(`/api/v1/admin/email-outbox/${id}`);
export const listEmailKinds = () => apiRequest<string[]>('/api/v1/admin/email-outbox/kinds');
export const resendEmail = (id: string) => apiRequest<EmailDetail>(`/api/v1/admin/email-outbox/${id}/retry`, { method: 'POST' });
