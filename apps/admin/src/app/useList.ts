import { useEffect } from 'react';
import type { AsyncThunk } from '@reduxjs/toolkit';
import { useAppDispatch, useAppSelector, type RootState } from './store';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loader = AsyncThunk<any, void, any>;

/** Select a list slice, load it once on first use, and expose a reload for the error state. */
export function useList<K extends keyof RootState>(key: K, load: Loader) {
  const dispatch = useAppDispatch();
  const state = useAppSelector((s) => s[key]);
  useEffect(() => { if (state.status === 'idle') void dispatch(load()); }, [dispatch, load, state.status]);
  return { ...state, reload: () => void dispatch(load()) };
}
