import { apiRequest } from '@/shared/lib/api';

export type PlanStatus = 'draft' | 'active' | 'archived';
export type BillingInterval = 'month' | 'year';
export type FeatureValue = number | boolean;

export interface Plan {
  id: string;
  productCode: string;
  code: string;
  /** The monthly and yearly plans of one package share this code; modules are set per family. */
  planFamilyCode: string;
  name: string;
  description: string | null;
  /** Decimal string from the API ("200.00"). Money is never handled as a JS number. */
  priceAmount: string;
  currency: string;
  billingInterval: BillingInterval;
  intervalCount: number;
  vatInclusive: boolean;
  trialDays: number | null;
  features: Record<string, FeatureValue>;
  /** Seat limit; null = unlimited. */
  maxUsers: number | null;
  status: PlanStatus;
  isPublic: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface PlanInput {
  name: string;
  description: string | null;
  priceAmount: string;
  currency: string;
  billingInterval: BillingInterval;
  intervalCount: number;
  vatInclusive: boolean;
  trialDays: number | null;
  features: Record<string, FeatureValue>;
  /** Seat limit; null = unlimited. */
  maxUsers: number | null;
  isPublic: boolean;
  sortOrder: number;
}

const BASE = '/api/v1/admin/plans';
export const listPlans = () => apiRequest<Plan[]>(BASE);
export const createPlan = (input: PlanInput & { productCode: string; code: string }) => apiRequest<Plan>(BASE, { method: 'POST', json: input });
export const updatePlan = (id: string, input: Partial<PlanInput>) => apiRequest<Plan>(`${BASE}/${id}`, { method: 'PATCH', json: input });
export const publishPlan = (id: string) => apiRequest<Plan>(`${BASE}/${id}/publish`, { method: 'POST' });
export const archivePlan = (id: string) => apiRequest<Plan>(`${BASE}/${id}/archive`, { method: 'POST' });
export const discardPlan = (id: string) => apiRequest<void>(`${BASE}/${id}`, { method: 'DELETE' });

/** Display only: formats the decimal string, never used for arithmetic. */
export const money = (amount: string, currency: string) => `${currency} ${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const intervalText = (p: Pick<Plan, 'billingInterval' | 'intervalCount'>) =>
  p.intervalCount === 1 ? `/ ${p.billingInterval}` : `every ${p.intervalCount} ${p.billingInterval}s`;
