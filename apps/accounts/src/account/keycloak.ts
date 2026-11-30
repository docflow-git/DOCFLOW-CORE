import Keycloak from "keycloak-js";

const KC_URL = import.meta.env.VITE_KEYCLOAK_URL ?? "http://localhost:8080";
const REALM = import.meta.env.VITE_KEYCLOAK_REALM ?? "docflow";

export const keycloak = new Keycloak({
  url: KC_URL,
  realm: REALM,
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID ?? "core-accounts"
});

/** Where "Back to DocFlow" goes. */
export const WEBSITE_URL = import.meta.env.VITE_WEBSITE_URL ?? "http://localhost:3010/all-products";

let initPromise: Promise<boolean> | undefined;
/** Safe to call twice (React StrictMode). Sends the visitor to the DocFlow login if they have no session. */
export function initAuth() {
  initPromise ??= keycloak.init({ onLoad: "login-required", pkceMethod: "S256", checkLoginIframe: false });
  return initPromise;
}

export interface Profile {
  username: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  emailVerified?: boolean;
  attributes?: Record<string, string[]>;
}

export interface Session {
  id: string;
  ipAddress: string;
  /** Epoch seconds. */
  started: number;
  lastAccess: number;
  expires: number;
  browser?: string;
  current?: boolean;
  clients?: Record<string, string>;
}

interface Credential {
  type: string;
  createdDate?: number;
  credentials?: { createdDate?: number }[];
}

/** Calls the Keycloak Account REST API with a fresh token. Throws Error(message) on failure. */
async function account<T>(path: string, init: RequestInit = {}): Promise<T> {
  await keycloak.updateToken(30).catch(() => keycloak.login());
  const res = await fetch(`${KC_URL}/realms/${REALM}/account${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${keycloak.token}`, Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}) }
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}) as Record<string, unknown>);
    const message = (body as { errors?: { errorMessage?: string }[] }).errors?.[0]?.errorMessage ?? (body as { errorMessage?: string }).errorMessage;
    throw new Error(message || `Request failed (${res.status})`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json().catch(() => undefined)) as T);
}

export const getProfile = () => account<Profile>("/");
export const saveProfile = (profile: Profile) => account<void>("/", { method: "POST", body: JSON.stringify(profile) });
export const listSessions = () => account<Session[]>("/sessions");
export const revokeSession = (id: string) => account<void>(`/sessions/${encodeURIComponent(id)}`, { method: "DELETE" });
export const revokeOtherSessions = () => account<void>("/sessions?current=false", { method: "DELETE" });

/** When the password was last set (epoch ms), or null if the user has none. */
export async function getPasswordDate(): Promise<number | null> {
  const creds = await account<Credential[]>("/credentials");
  const date = creds.find(c => c.type === "password")?.credentials?.[0]?.createdDate;
  return date ?? null;
}

/** Sends the user through Keycloak's "Set a new password" page (DocFlow theme) and back here. */
export const changePassword = () => keycloak.login({ action: "UPDATE_PASSWORD", redirectUri: window.location.href });
