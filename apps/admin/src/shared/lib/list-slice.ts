import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface ListState<T> { items: T[]; status: 'idle' | 'loading' | 'ready' | 'error'; error?: string }

/** Fake network latency so loading states are visible. Remove once real endpoints are wired. */
export const later = <T,>(v: T, ms = 450) => new Promise<T>((r) => setTimeout(() => r(v), ms));

/** Feature slice for a list screen: load (with loading / error) + local patch by id. */
export function makeListSlice<T extends { id: string }>(name: string, fetcher: () => Promise<T[]>) {
  // `condition` drops a load that is already running (React StrictMode runs effects twice in dev).
  const load = createAsyncThunk(`${name}/load`, fetcher, {
    condition: (_, { getState }) => (getState() as Record<string, ListState<T>>)[name]?.status !== 'loading',
  });
  const initialState: ListState<T> = { items: [], status: 'idle' };
  const slice = createSlice({
    name,
    initialState,
    reducers: {
      add(state, action: PayloadAction<T>) { state.items.push(action.payload as (typeof state.items)[number]); },
      remove(state, action: PayloadAction<string>) { state.items = state.items.filter((i) => i.id !== action.payload); },
      patch(state, action: PayloadAction<{ id: string; changes: Partial<T> }>) {
        const item = state.items.find((i) => i.id === action.payload.id);
        if (item) Object.assign(item, action.payload.changes);
      },
    },
    extraReducers: (b) => {
      b.addCase(load.pending, (s) => { s.status = 'loading'; s.error = undefined; });
      b.addCase(load.fulfilled, (s, a) => { s.status = 'ready'; s.items = a.payload as typeof s.items; });
      b.addCase(load.rejected, (s, a) => { s.status = 'error'; s.error = a.error.message ?? 'Something went wrong'; });
    },
  });
  return { reducer: slice.reducer, load, patch: slice.actions.patch, add: slice.actions.add, remove: slice.actions.remove };
}
