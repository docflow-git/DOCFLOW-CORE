import { makeListSlice } from '@/shared/lib/list-slice';
import { listPlans, type Plan } from './api';

const { reducer, load, patch, add, remove } = makeListSlice<Plan>('plans', listPlans);
export { reducer as plansReducer, load as loadPlans, patch as patchPlans, add as addPlan, remove as removePlanLocal };
