import { makeListSlice } from '@/shared/lib/list-slice';
import type { Subscription } from '@/shared/lib/mock-data';
import { listSubscriptions } from './api';

const { reducer, load, patch } = makeListSlice<Subscription>('subscriptions', listSubscriptions);
export { reducer as subscriptionsReducer, load as loadSubscriptions, patch as patchSubscriptions };
