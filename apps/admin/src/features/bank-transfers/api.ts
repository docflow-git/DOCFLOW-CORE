import { apiDownload, apiRequest } from '@/shared/lib/api';

export type ProformaStatus = 'open' | 'receipt_submitted' | 'awaiting_second_approval' | 'approved' | 'rejected' | 'expired';
export type ScanStatus = 'pending' | 'clean' | 'failed' | string;

export interface ReceiptSummary { id: string; originalName: string; claimedAmount: string; claimedReference: string | null; payerName: string | null; scanStatus: ScanStatus; uploadedAt: string }
export interface QueueRow {
  id: string; number: string; reference: string; kind: 'order' | 'renewal'; status: ProformaStatus; amountDue: string; validUntil: string; createdAt: string;
  organisation: string; orgId: string; receipt: ReceiptSummary | null; openExceptions: number; firstApprovals: number;
}
export interface Receipt extends ReceiptSummary { contentType: string; sizeBytes: number }
export interface Decision { decision: 'approve' | 'second_approve' | 'reject'; actor: string; amountConfirmed: string | null; referenceMatched: boolean | null; comment: string | null; createdAt: string }
export interface FinanceException { id: string; type: string; claimedAmount: string | null; expectedAmount: string | null; reference: string | null; status: 'open' | 'resolved'; note: string | null; createdAt: string; proformaId?: string | null; number?: string | null }
export interface Detail {
  id: string; number: string; public_ref: string; kind: 'order' | 'renewal'; status: ProformaStatus; amount_due: string; vat_amount: string; net_amount: string;
  valid_until: string; created_at: string; approved_at: string | null; organisation: string; org_id: string; order_id: string | null;
  bank_details: Record<string, unknown>; receipts: Receipt[]; decisions: Decision[]; exceptions: FinanceException[];
  lines: { productCode: string; description: string; net: string; vat: string; total: string }[];
}
export interface ApproveBody { amountConfirmed: string; referenceMatched: boolean; comment?: string; creditExcess: boolean }

const B = '/api/v1/admin/billing';
export const listQueue = (status?: string) => apiRequest<QueueRow[]>(`${B}/bank-transfers${status ? `?status=${status}` : ''}`);
export const getDetail = (id: string) => apiRequest<Detail>(`${B}/bank-transfers/${id}`);
export const approveTransfer = (id: string, b: ApproveBody) => apiRequest<{ status: string; duplicate: boolean }>(`${B}/bank-transfers/${id}/approve`, { method: 'POST', json: b });
export const rejectTransfer = (id: string, comment: string) => apiRequest<{ status: string; duplicate: boolean }>(`${B}/bank-transfers/${id}/reject`, { method: 'POST', json: { comment } });
/** Authenticated download of the stored receipt: bytes come through the bearer-token fetch, no public URL exists. */
export const downloadReceipt = (id: string) => apiDownload(`${B}/receipts/${id}/file`);
export const listExceptions = (status: 'open' | 'resolved') => apiRequest<FinanceException[]>(`${B}/exceptions?status=${status}`);
export const resolveException = (id: string, note: string) => apiRequest<{ id: string; status: string }>(`${B}/exceptions/${id}/resolve`, { method: 'POST', json: { note } });
export const logUnmatched = (b: { claimedAmount: string; reference?: string; note: string }) => apiRequest<{ id: string }>(`${B}/exceptions`, { method: 'POST', json: b });
