import { apiRequest } from '@/shared/lib/api';

export type ExtraKind = 'module' | 'addon' | 'one_time_fee';
export type Availability = 'included' | 'paid' | 'unavailable';
export type Unlock = number | boolean | string;

export interface Extra {
  id: string; productCode: string; code: string; kind: ExtraKind; name: string; description: string | null; unlocks: Record<string, Unlock>;
  priceMonthly: string; priceYearly: string | null; unit: string | null; maxQuantity: number | null; status: 'draft' | 'active' | 'archived'; sortOrder: number;
}
export interface ExtraInput { productCode: string; code: string; kind: ExtraKind; name: string; description?: string; unlocks: Record<string, Unlock>; priceMonthly: string; priceYearly?: string | null; unit?: string; maxQuantity?: number | null; sortOrder: number }
export interface Family { productCode: string; familyCode: string; name: string; sortOrder: number; monthlyPrice: string | null; yearlyPrice: string | null; onSale: boolean }
export interface PlanExtra {
  extraId: string; code: string; name: string; kind: ExtraKind; defaultPriceMonthly: string; defaultPriceYearly: string | null; defaultUnlocks: Record<string, Unlock>;
  availability: Availability; priceMonthly: string | null; priceYearly: string | null; features: Record<string, Unlock> | null;
}

const B = '/api/v1/admin/billing';
export const listExtras = (productCode: string) => apiRequest<Extra[]>(`${B}/extras?productCode=${encodeURIComponent(productCode)}`);
export const createExtra = (i: ExtraInput) => apiRequest<Extra>(`${B}/extras`, { method: 'POST', json: i });
export const updateExtra = (id: string, p: Partial<Pick<ExtraInput, 'code' | 'name' | 'description' | 'unlocks' | 'priceMonthly' | 'priceYearly' | 'unit' | 'maxQuantity' | 'sortOrder'>>) => apiRequest<Extra>(`${B}/extras/${id}`, { method: 'PATCH', json: p });
export const publishExtra = (id: string) => apiRequest<Extra>(`${B}/extras/${id}/publish`, { method: 'POST' });
export const restoreExtra = (id: string) => apiRequest<Extra>(`${B}/extras/${id}/restore`, { method: 'POST' });
export const archiveExtra = (id: string) => apiRequest<Extra>(`${B}/extras/${id}/archive`, { method: 'POST' });
export const listFamilies = (productCode: string) => apiRequest<Family[]>(`${B}/plan-families?productCode=${encodeURIComponent(productCode)}`);
export const listPlanExtras = (productCode: string, family: string) => apiRequest<PlanExtra[]>(`${B}/plan-extras?productCode=${encodeURIComponent(productCode)}&family=${encodeURIComponent(family)}`);
export const setPlanExtra = (b: { productCode: string; planFamilyCode: string; extraId: string; availability: Availability; priceMonthly?: string | null; priceYearly?: string | null; features?: Record<string, Unlock> | null }) =>
  apiRequest<{ ok: true }>(`${B}/plan-extras`, { method: 'POST', json: b });
