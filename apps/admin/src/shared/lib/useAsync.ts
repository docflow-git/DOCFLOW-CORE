import { useCallback, useEffect, useRef, useState } from 'react';

export type AsyncState<T> = { status: 'loading' | 'ready' | 'error'; data?: T; error?: string };

/** Runs `fn` on mount and whenever `deps` change; keeps the last data visible while reloading. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<AsyncState<T>>({ status: 'loading' });
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);
  const reload = useCallback(() => {
    const id = ++seq.current;
    setState((s) => ({ status: 'loading', data: s.data }));
    fnRef.current()
      .then((data) => { if (id === seq.current) setState({ status: 'ready', data }); })
      .catch((e) => { if (id === seq.current) setState({ status: 'error', error: e instanceof Error ? e.message : 'Something went wrong' }); });
  }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); return () => { seq.current++; }; }, deps);
  const loading = state.status === 'loading';
  return { ...state, /** first load only: show the skeleton, not on a refresh */ status: loading && state.data ? ('ready' as const) : state.status, refreshing: loading && !!state.data, reload };
}

/** One write at a time: `pending` disables the button (idempotent clicks), failures become `error`. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const run = useCallback(async <T,>(work: () => Promise<T>): Promise<T | undefined> => {
    if (busy.current) return undefined;
    busy.current = true; setPending(true); setError(null);
    try { return await work(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong'); return undefined; }
    finally { busy.current = false; setPending(false); }
  }, []);
  return { pending, error, run, clearError: () => setError(null) };
}
