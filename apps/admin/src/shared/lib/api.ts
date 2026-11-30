import { authFetch } from '@/keycloak';

/** Calls the Core API with the admin token and unwraps the `{ data }` envelope. Throws Error(message) on failure. */
export async function apiRequest<T>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await authFetch(path, json === undefined ? rest : { ...rest, headers: { 'content-type': 'application/json' }, body: JSON.stringify(json) });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = Array.isArray(body?.details) ? body.details.map((d: { path?: string; message?: string }) => `${d.path ? `${d.path}: ` : ''}${d.message}`).join('; ') : '';
    throw new Error(detail || body?.message || `Request failed (${res.status})`);
  }
  return body.data as T;
}
