import { apiRequest } from '@/shared/lib/api';

export interface WalletEntry { id: string; type: string; amount: string; reason: string | null; orderId: string | null; createdAt: string }
export interface WalletSummary { currency: string; balance: string; reserved: string; available: string; entries: WalletEntry[] }
const B = '/api/v1/admin/billing/organisations';
export const getWallet = (orgId: string) => apiRequest<WalletSummary>(`${B}/${orgId}/wallet`);
/** `key` makes a repeated click or retry of the same adjustment a no-op on the server. */
export const adjustWallet = (orgId: string, b: { amount: string; reason: string; key: string }) => apiRequest<{ balance: string; duplicate: boolean }>(`${B}/${orgId}/wallet/adjust`, { method: 'POST', json: b });
