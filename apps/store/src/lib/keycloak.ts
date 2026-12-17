import Keycloak from "keycloak-js";

let client: Keycloak | undefined;
let initPromise: Promise<boolean> | undefined;

/** Browser only. Creates the client lazily so server rendering never touches it. */
export function getKeycloak() {
  client ??= new Keycloak({
    url: process.env.NEXT_PUBLIC_KEYCLOAK_URL ?? "http://localhost:8080",
    realm: process.env.NEXT_PUBLIC_KEYCLOAK_REALM ?? "docflow",
    clientId: process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ?? "core-store"
  });
  return client;
}

/**
 * Safe to call twice (React StrictMode). Forces login if not authenticated, except with `checkOnly`: then it only checks for an
 * existing session (the invitation page shows the invitation before sign-in). The first call on a page load decides.
 */
export function initAuth(opts: { checkOnly?: boolean } = {}) {
  initPromise ??= getKeycloak().init({ onLoad: opts.checkOnly ? "check-sso" : "login-required", pkceMethod: "S256" });
  return initPromise;
}

/** fetch() with a fresh bearer token. */
export async function authFetch(input: string, init: RequestInit = {}) {
  const kc = getKeycloak();
  await kc.updateToken(30).catch(() => kc.login());
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${kc.token}`);
  return fetch(input, { ...init, headers });
}
