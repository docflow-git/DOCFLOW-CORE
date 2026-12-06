import { useCallback, useEffect, useState } from 'react';
import { listUsers, type UsersPage } from './api';

type State = { status: 'loading' | 'ready' | 'error'; data?: UsersPage; error?: string };

/** One page of customers from the admin API. Re-fetches when the query, page or size changes; stale responses are ignored. */
export function useUsers({ q, page, limit }: { q: string; page: number; limit: number }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let current = true;
    setState((s) => ({ ...s, status: 'loading', error: undefined }));
    listUsers({ q, page, limit })
      .then((data) => { if (current) setState({ status: 'ready', data }); })
      .catch((e) => { if (current) setState((s) => ({ status: 'error', data: s.data, error: e instanceof Error ? e.message : 'Something went wrong' })); });
    return () => { current = false; };
  }, [q, page, limit, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}
