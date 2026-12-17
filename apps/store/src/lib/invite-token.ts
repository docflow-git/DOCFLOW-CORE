/**
 * The invitation token arrives in the link's fragment: /invite/accept#token=... It must never reach a server in a URL
 * (query string, path, or Keycloak's redirect_uri), so before anything else runs (AuthGate calls captureInviteToken() before
 * Keycloak starts) it is moved to sessionStorage and removed from the address bar. It is never logged.
 */
const KEY = "docflow:invite-token";
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export const INVITE_PATH = "/invite/accept";

/** Moves `#token=...` from the address bar into sessionStorage. Returns true when a token was found. Safe to call twice. */
export function captureInviteToken(): boolean {
  if (typeof window === "undefined") return false;
  const hash = window.location.hash.replace(/^#/, "");
  const token = new URLSearchParams(hash).get("token");
  if (!token) return false;
  if (TOKEN.test(token)) sessionStorage.setItem(KEY, token);
  // Whatever it was, it leaves the address bar (and the browser history entry).
  window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
  return TOKEN.test(token);
}

export const readInviteToken = (): string | null => {
  if (typeof window === "undefined") return null;
  const t = sessionStorage.getItem(KEY);
  return t && TOKEN.test(t) ? t : null;
};

export const clearInviteToken = () => {
  if (typeof window !== "undefined") sessionStorage.removeItem(KEY);
};
