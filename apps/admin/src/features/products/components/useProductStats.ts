import { useMemo } from 'react';
import { monthlyValue, type Product, type Subscription } from '@/shared/lib/mock-data';

/** Per-product subscriber count and monthly revenue, derived from subscriptions. */
export function useProductStats<P extends Product>(products: P[], subs: Subscription[]) {
  return useMemo(() => {
    const rows = products.map((p) => {
      const mine = subs.filter((s) => s.product === p.code);
      const live = mine.filter((s) => s.status === 'active' || s.status === 'trialing' || s.status === 'past_due'); // not unpaid checkouts, expired or canceled
      return { ...p, subscribers: live.length, mrr: mine.filter((s) => s.status === 'active').reduce((a, s) => a + monthlyValue(s), 0) };
    });
    return { rows, subscribers: rows.reduce((a, r) => a + r.subscribers, 0), mrr: rows.reduce((a, r) => a + r.mrr, 0) };
  }, [products, subs]);
}
