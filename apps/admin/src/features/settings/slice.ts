import { makeListSlice } from '@/shared/lib/list-slice';
import { listStaff, type StaffMember } from './api';

const { reducer, load, patch, add, remove } = makeListSlice<StaffMember>('staff', listStaff);
export { reducer as staffReducer, load as loadStaff, patch as patchStaff, add as addStaff, remove as removeStaffLocal };
