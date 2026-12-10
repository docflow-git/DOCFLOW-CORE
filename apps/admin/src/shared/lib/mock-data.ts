// Types for the admin screens. Subscriptions come from the API (features/subscriptions/api.ts). Organisations have no admin API yet, so that list is empty
// (every count and revenue figure shows 0). Replace the fetchers in each feature slice with apiRequest() when the endpoints exist.
export type SubStatus = 'incomplete' | 'incomplete_expired' | 'trialing' | 'active' | 'past_due' | 'unpaid' | 'paused' | 'canceled';
export type ProductStatus = 'active' | 'coming_soon' | 'retired';

export interface Product { id: string; code: string; name: string; tagline: string; status: ProductStatus }
export interface Organisation { id: string; code: string; name: string; owner: string; ownerId: string; ownerEmail: string; subscriptions: number; activeSubscriptions: number; products: { code: string; name: string; status: string }[]; /** Product of the earliest subscription; null when none was ever started. */ firstProduct: { code: string; name: string } | null; /** Every product with a subscription, in any status (the product filter). */ productCodes: string[]; trnVerified: boolean; status: 'active' | 'suspended' | 'closed'; created: string }
export interface Subscription { id: string; org: string; product: string; productName: string; plan: string; interval: 'month' | 'year'; amount: number; seats: number; status: SubStatus; renews: string }

export const organisations: Organisation[] = [];

export const subscriptions: Subscription[] = [];

/** Monthly value of one subscription (yearly plans are spread over 12 months). */
export const monthlyValue = (s: Subscription) => Math.round(s.interval === 'year' ? s.amount / 12 : s.amount);
