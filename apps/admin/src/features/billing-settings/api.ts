import { apiRequest } from '@/shared/lib/api';

/** GET /v1/admin/billing/settings. `bankDetails` is the account customers pay into (published on proformas), not a secret. */
export interface BillingSettings {
  vatRate: string; vatBp: number; proformaValidityDays: number; gracePeriodDays: number; secondApprovalThreshold: string | null;
  bankDetails: Record<string, unknown>; workspaceChargingEnabled: boolean; receiptMaxBytes: number; quoteTtlMinutes: number; walletVatTreatment: string;
}
export type SettingsPatch = Partial<{
  vatRate: string; proformaValidityDays: number; gracePeriodDays: number; secondApprovalThreshold: string | null; bankDetails: Record<string, string>;
  workspaceChargingEnabled: boolean; receiptMaxBytes: number; quoteTtlMinutes: number;
}>;

const URL = '/api/v1/admin/billing/settings';
export const getBillingSettings = () => apiRequest<BillingSettings>(URL);
export const patchBillingSettings = (p: SettingsPatch) => apiRequest<BillingSettings>(URL, { method: 'PATCH', json: p });
