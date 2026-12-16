import Keycloak from 'keycloak-js';

export const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8080',
  realm: import.meta.env.VITE_KEYCLOAK_REALM ?? 'docflow-admin',
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? 'core-admin',
});

/**
 * Keycloak only accepts one exact redirect URI for core-admin: the app root (audit A7, no wildcards). A deep link
 * (/organisations/123) is kept in sessionStorage across the login redirect and opened again by takeReturnPath().
 */
const HOME = `${window.location.origin}/`;
const RETURN_KEY = 'docflow-admin:return-to';

/** "mfa" = the token was issued after the TOTP step (Keycloak acr.loa.map {"pwd":1,"mfa":2}). */
const MFA_ACR = 'mfa';

let initPromise: Promise<boolean> | undefined;
/** Safe to call twice (React StrictMode). Forces login if not authenticated. */
export function initAuth() {
  initPromise ??= (async () => {
    const returningFromLogin = /[#&](state|code|error)=/.test(window.location.hash);
    const here = window.location.pathname + window.location.search;
    if (!returningFromLogin && here !== '/') sessionStorage.setItem(RETURN_KEY, here);
    return keycloak.init({ onLoad: 'login-required', pkceMethod: 'S256', redirectUri: HOME });
  })();
  return initPromise;
}

/** The page the person opened before the login redirect (a same-origin path), once. */
export function takeReturnPath(): string | null {
  const path = sessionStorage.getItem(RETURN_KEY);
  sessionStorage.removeItem(RETURN_KEY);
  return path && path.startsWith('/') && !path.startsWith('//') ? path : null;
}

/** Sends the person back to Keycloak for a login that includes the authenticator code, then to the current page. */
function loginWithMfa() {
  const here = window.location.pathname + window.location.search;
  if (here !== '/') sessionStorage.setItem(RETURN_KEY, here);
  return keycloak.login({ redirectUri: HOME, acr: { values: [MFA_ACR], essential: true } });
}

/**
 * fetch() with a fresh bearer token. A 403 MFA_REQUIRED from Core (staff token issued without the TOTP step) sends the
 * person to sign in again with their authenticator code.
 */
export async function authFetch(input: string, init: RequestInit = {}) {
  await keycloak.updateToken(30).catch(() => keycloak.login());
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${keycloak.token}`);
  const res = await fetch(input, { ...init, headers });
  if (res.status === 403) {
    const body = (await res.clone().json().catch(() => null)) as { code?: string } | null;
    if (body?.code === 'MFA_REQUIRED') await loginWithMfa();
  }
  return res;
}
