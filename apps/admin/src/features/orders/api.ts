import { apiRequest } from '@/shared/lib/api';

export interface OrderRow { id: string; reference: string; status: string; paymentMethod: string | null; total: string; dueNow: string; paidAt: string | null; createdAt: string; organisation: string }
const B = '/api/v1/admin/billing';
export const listOrders = (status?: string) => apiRequest<OrderRow[]>(`${B}/orders${status ? `?status=${encodeURIComponent(status)}` : ''}`);
export const refundOrder = (id: string, reason: string) => apiRequest<{ status: string; duplicate: boolean; creditNotes?: unknown[] }>(`${B}/orders/${id}/refund`, { method: 'POST', json: { reason } });
export const getOrder = (id: string) => apiRequest<import('./detail').OrderDetail>(`${B}/orders/${id}`);
