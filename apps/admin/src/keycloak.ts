import Keycloak from 'keycloak-js';

export const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8080',
  realm: import.meta.env.VITE_KEYCLOAK_REALM ?? 'docflow-admin',
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? 'core-admin',
});

let initPromise: Promise<boolean> | undefined;
/** Safe to call twice (React StrictMode). Forces login if not authenticated. */
export function initAuth() {
  initPromise ??= keycloak.init({ onLoad: 'login-required', pkceMethod: 'S256' });
  return initPromise;
}

/** fetch() with a fresh bearer token. */
export async function authFetch(input: string, init: RequestInit = {}) {
  await keycloak.updateToken(30).catch(() => keycloak.login());
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${keycloak.token}`);
  return fetch(input, { ...init, headers });
}
