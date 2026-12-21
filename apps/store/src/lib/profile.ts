import { getKeycloak } from "./keycloak";

/** The signed-in user as Keycloak's Account REST API returns it (GET /realms/{realm}/account). */
export interface Profile {
  username: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  emailVerified?: boolean;
  attributes?: Record<string, string[]>;
}

interface Credential {
  type: string;
  credentials?: { createdDate?: number }[];
}

/**
 * Calls Keycloak's Account REST API with the store's own token (it carries the user's `account` roles, and Keycloak allows
 * the store's origin). Throws Error(message) on failure.
 */
async function account<T>(path: string, init: RequestInit = {}): Promise<T> {
  const kc = getKeycloak();
  await kc.updateToken(30).catch(() => kc.login());
  const base = `${(kc.authServerUrl ?? "").replace(/\/+$/, "")}/realms/${kc.realm}/account`;
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${kc.token}`, Accept: "application/json", ...(init.body ? { "Content-Type": "application/json" } : {}) },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { errors?: { errorMessage?: string }[]; errorMessage?: string };
    throw new Error(body.errors?.[0]?.errorMessage ?? body.errorMessage ?? `Request failed (${res.status})`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json().catch(() => undefined)) as T);
}

export const getProfile = () => account<Profile>("/");
export const saveProfile = (profile: Profile) => account<void>("/", { method: "POST", body: JSON.stringify(profile) });

/** When the password was last set (epoch ms), or null if the user has none. */
export async function getPasswordDate(): Promise<number | null> {
  const creds = await account<Credential[]>("/credentials");
  return creds.find((c) => c.type === "password")?.credentials?.[0]?.createdDate ?? null;
}

/** Keycloak's "Set a new password" page (DocFlow theme), then back to this page. */
export const changePassword = () => getKeycloak().login({ action: "UPDATE_PASSWORD", redirectUri: window.location.href });

/** The full account area (devices and sessions), served by Keycloak in the DocFlow account theme. */
export const openAccountArea = () => void getKeycloak().accountManagement();
