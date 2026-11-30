import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector, type TypedUseSelectorHook } from 'react-redux';
import { productsReducer } from '@/features/products/slice';
import { organisationsReducer } from '@/features/organisations/slice';
import { plansReducer } from '@/features/plans/slice';
import { staffReducer } from '@/features/settings/slice';
import { subscriptionsReducer } from '@/features/subscriptions/slice';

export const store = configureStore({
  reducer: {
    products: productsReducer,
    organisations: organisationsReducer,
    subscriptions: subscriptionsReducer,
    staff: staffReducer,
    plans: plansReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch: () => AppDispatch = useDispatch;
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;
