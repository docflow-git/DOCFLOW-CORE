import { apiRequest } from '@/shared/lib/api';
import type { SubStatus, Subscription } from '@/shared/lib/mock-data';

/** One item of GET /api/v1/admin/subscriptions. */
interface ApiSubscription {
  id: string;
  status: SubStatus;
  organisation: { id: string; name: string; publicCode: string };
  product: { code: string; name: string };
  plan: { id: string; code: string; name: string };
  /** `amount` is a decimal string ("99.00"). */
  price: { amount: string; currency: string; billingInterval: 'month' | 'year'; intervalCount: number; vatInclusive: boolean };
  quantity: number;
  currentPeriodEnd: string | null;
}
interface ApiPage { items: ApiSubscription[]; page: number; limit: number; total: number; totalPages: number }

const dateText = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

/** The API's subscription in the shape the admin screens (list, dashboard, product stats) already use. */
export function toSubscription(s: ApiSubscription): Subscription {
  return {
    id: s.id,
    org: s.organisation.name,
    product: s.product.code,
    productName: s.product.name,
    plan: s.plan.name,
    interval: s.price.billingInterval,
    // Display and revenue totals only (AED, whole dirhams in the stats). The exact decimal stays in the API.
    amount: Number(s.price.amount),
    seats: s.quantity,
    status: s.status,
    renews: s.status === 'canceled' || s.status === 'incomplete_expired' ? '—' : dateText(s.currentPeriodEnd),
  };
}

const PAGE_SIZE = 100; // the API's maximum

/** Every subscription (the screens filter and total them in the browser), fetched page by page. */
export async function listSubscriptions(): Promise<Subscription[]> {
  const all: Subscription[] = [];
  for (let page = 1; page <= 50; page++) {
    const r = await apiRequest<ApiPage>(`/api/v1/admin/subscriptions?page=${page}&limit=${PAGE_SIZE}`);
    all.push(...r.items.map(toSubscription));
    if (page >= r.totalPages) break;
  }
  return all;
}
