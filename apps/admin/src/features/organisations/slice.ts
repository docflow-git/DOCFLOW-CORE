import { makeListSlice } from '@/shared/lib/list-slice';
import type { Organisation } from '@/shared/lib/mock-data';
import { listOrganisations } from './api';

const { reducer, load } = makeListSlice<Organisation>('organisations', listOrganisations);
export { reducer as organisationsReducer, load as loadOrganisations };
