// Types for the admin screens. Organisations, users and subscriptions have no admin API yet, so these lists are empty
// (every count and revenue figure shows 0). Replace the fetchers in each feature slice with apiRequest() when the endpoints exist.
export type SubStatus = 'active' | 'trialing' | 'past_due' | 'canceled';
export type ProductStatus = 'active' | 'coming_soon' | 'retired';

export interface Product { id: string; code: string; name: string; tagline: string; status: ProductStatus }
export interface Organisation { id: string; code: string; name: string; owner: string; users: number; products: number; trnVerified: boolean; status: 'active' | 'suspended'; created: string }
export interface Subscription { id: string; org: string; product: string; plan: string; interval: 'month' | 'year'; amount: number; seats: number; status: SubStatus; renews: string }

export const organisations: Organisation[] = [];

export const subscriptions: Subscription[] = [];

/** Monthly value of one subscription (yearly plans are spread over 12 months). */
export const monthlyValue = (s: Subscription) => Math.round(s.interval === 'year' ? s.amount / 12 : s.amount);
