import { apiRequest } from '@/shared/lib/api';

export type ActorType = 'user' | 'staff' | 'stripe' | 'service' | 'system';
export type TargetType = 'organisation' | 'subscription' | 'plan' | 'product' | 'user' | 'email';

/** One line of GET /api/v1/admin/audit-log. */
export interface AuditEntry {
  id: string;
  occurredAt: string;
  action: string;
  actor: { type: ActorType; id: string; email: string | null; ip: string | null; userAgent: string | null };
  target: { type: TargetType; id: string };
  organisation: { id: string; name: string; publicCode: string } | null;
  reason: string | null;
  /** field -> [before, after] */
  changes: Record<string, unknown>;
  metadata: Record<string, unknown>;
  requestId: string | null;
}
export interface AuditPage { items: AuditEntry[]; page: number; limit: number; total: number; totalPages: number }

export interface AuditFilters { q: string; action: string; actorType: string; targetType: string; from: string; to: string }
export const emptyFilters: AuditFilters = { q: '', action: '', actorType: '', targetType: '', from: '', to: '' };
export const PAGE_SIZE = 50;

export function listAuditLog(f: AuditFilters, page: number): Promise<AuditPage> {
  const qs = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  for (const [k, v] of Object.entries(f)) if (v.trim()) qs.set(k, v.trim());
  return apiRequest<AuditPage>(`/api/v1/admin/audit-log?${qs}`);
}

export const listAuditActions = () => apiRequest<string[]>('/api/v1/admin/audit-log/actions');
