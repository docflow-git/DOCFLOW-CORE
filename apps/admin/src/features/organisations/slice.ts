import { makeListSlice, later } from '@/shared/lib/list-slice';
import { organisations as data } from '@/shared/lib/mock-data';
import type { Organisation } from '@/shared/lib/mock-data';

// Swap for: authFetch('/api/v1/admin/organisations').then((r) => r.json())
const { reducer, load, patch } = makeListSlice<Organisation>('organisations', () => later(data));
export { reducer as organisationsReducer, load as loadOrganisations, patch as patchOrganisations };
