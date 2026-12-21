import { apiRequest } from '@/shared/lib/api';

export type CouponState = 'draft' | 'active' | 'archived';

/** A coupon as GET /v1/admin/billing/coupons returns it (database column names). */
export interface Coupon {
  id: string;
  code: string | null;
  campaign_id: string | null;
  campaign_name?: string | null;
  name: string;
  status: CouponState;
  discount_type: 'percent' | 'fixed';
  percent_off: string | null;
  amount_off: string | null;
  duration: 'first_invoice' | 'months' | 'forever';
  duration_months: number | null;
  product_codes: string[];
  plan_ids: string[];
  billing_interval: 'month' | 'year' | null;
  customer_type: 'any' | 'new' | 'existing';
  applies_to: 'order' | 'plan' | 'addons' | 'one_time_fees';
  min_order_amount: string | null;
  allowed_org_ids: string[];
  upgrade_only: boolean;
  starts_at: string | null;
  ends_at: string | null;
  max_redemptions: number | null;
  once_per_org: boolean;
  redeemed?: number;
  reserved?: number;
  generated_codes?: number;
}

export interface Campaign {
  id: string; code: string; name: string; description: string | null; status: 'active' | 'archived';
  starts_at: string | null; ends_at: string | null; coupons: number; redemptions: number; discount_given: string;
}

export interface GeneratedCode { code: string; status: 'unused' | 'reserved' | 'used' | 'void'; usedByOrderId: string | null }

/** Body of POST /coupons (and PATCH, any subset). */
export interface CouponPayload {
  code?: string | null; name: string; campaignId?: string | null; discountType: 'percent' | 'fixed'; percentOff?: number; amountOff?: string;
  duration: 'first_invoice' | 'months' | 'forever'; durationMonths?: number; productCodes: string[]; planIds: string[]; billingInterval?: 'month' | 'year' | null;
  customerType: 'any' | 'new' | 'existing'; appliesTo: 'order' | 'plan' | 'addons' | 'one_time_fees'; minOrderAmount?: string | null; allowedOrgIds: string[];
  upgradeOnly: boolean; startsAt?: string | null; endsAt?: string | null; maxRedemptions?: number | null; oncePerOrg: boolean;
}

const B = '/api/v1/admin/billing';
export const listCoupons = () => apiRequest<Coupon[]>(`${B}/coupons`);
export const createCoupon = (p: CouponPayload) => apiRequest<Coupon>(`${B}/coupons`, { method: 'POST', json: p });
export const updateCoupon = (id: string, p: Partial<CouponPayload>) => apiRequest<Coupon>(`${B}/coupons/${id}`, { method: 'PATCH', json: p });
export const publishCoupon = (id: string) => apiRequest<Coupon>(`${B}/coupons/${id}/publish`, { method: 'POST' });
/** Archive only. The API has no delete route for coupons and the UI has no delete button. */
export const archiveCoupon = (id: string) => apiRequest<Coupon>(`${B}/coupons/${id}/archive`, { method: 'POST' });
export const generateCodes = (id: string, count: number) => apiRequest<{ count: number; codes: string[] }>(`${B}/coupons/${id}/codes`, { method: 'POST', json: { count } });
export const listCodes = (id: string) => apiRequest<GeneratedCode[]>(`${B}/coupons/${id}/codes`);
export const listCampaigns = () => apiRequest<Campaign[]>(`${B}/campaigns`);
export const createCampaign = (p: { code: string; name: string; description?: string; startsAt?: string; endsAt?: string }) => apiRequest<Campaign>(`${B}/campaigns`, { method: 'POST', json: p });
export const archiveCampaign = (id: string) => apiRequest<Campaign>(`${B}/campaigns/${id}/archive`, { method: 'POST' });
export const listPlanFamilies = () => apiRequest<import('./picker').PlanFamily[]>(`${B}/plan-families`);
