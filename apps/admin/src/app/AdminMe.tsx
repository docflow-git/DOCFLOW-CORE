import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiRequest } from '@/shared/lib/api';

/** The signed-in staff member, as the API read it from the token (GET /v1/admin/me). Staff are not stored in Core. */
export interface AdminMe { sub: string; email: string | null; name: string; roles: string[] }
type Value = { me?: AdminMe; status: 'loading' | 'ready' | 'error' };

const Ctx = createContext<Value>({ status: 'loading' });

export function AdminMeProvider({ children }: { children: ReactNode }) {
  const [value, setValue] = useState<Value>({ status: 'loading' });
  useEffect(() => {
    let current = true;
    apiRequest<AdminMe>('/api/v1/admin/me')
      .then((me) => { if (current) setValue({ me, status: 'ready' }); })
      .catch(() => { if (current) setValue({ status: 'error' }); });
    return () => { current = false; };
  }, []);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useAdminMe = () => useContext(Ctx);

/** What the signed-in role may do. Until the role is known nothing is offered; the API enforces it either way. */
export function useCan() {
  const { me } = useAdminMe();
  return { manage: !!me?.roles.includes('platform_admin') };
}

export const roleLabel = (roles: string[] = []) => (roles.includes('platform_admin') ? 'Platform admin' : roles.includes('support') ? 'Support' : 'Staff');
