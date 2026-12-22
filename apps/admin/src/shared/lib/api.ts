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

/** Authenticated file download (the receipt viewer): the bytes come through the bearer-token fetch, there is no public URL. */
export async function apiDownload(path: string): Promise<{ blob: Blob; name: string }> {
  const res = await authFetch(path);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body?.message || `Download failed (${res.status})`);
  }
  const name = /filename="([^"]+)"/.exec(res.headers.get('content-disposition') ?? '')?.[1] ?? 'receipt';
  return { blob: await res.blob(), name };
}
