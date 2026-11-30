import { makeListSlice, later } from '@/shared/lib/list-slice';
import { subscriptions as data } from '@/shared/lib/mock-data';
import type { Subscription } from '@/shared/lib/mock-data';

// Swap for: authFetch('/api/v1/admin/subscriptions').then((r) => r.json())
const { reducer, load, patch } = makeListSlice<Subscription>('subscriptions', () => later(data));
export { reducer as subscriptionsReducer, load as loadSubscriptions, patch as patchSubscriptions };
