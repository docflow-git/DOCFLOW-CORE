import { authFetch } from "./keycloak";

/** The marketing website (All products). Non-owners are sent there: My Dashboard is for organisation owners only. */
export const WEBSITE_URL = (process.env.NEXT_PUBLIC_WEBSITE_URL ?? "http://localhost:3010").replace(/\/+$/, "");
export const ALL_PRODUCTS_URL = `${WEBSITE_URL}/all-products`;

/** Pages any signed-in user may open, even before they own an organisation. */
export const OPEN_TO_NON_OWNERS = ["/organisations/new"];

export type AccessStatus = "trialing" | "active" | "pending" | "expired" | "none";

export interface Me {
  isOwner: boolean;
  defaultOrganisationId: string | null;
  email?: string;
}

export type OrgRole = "owner" | "admin" | "member";

export interface MyOrganisation {
  id: string;
  publicCode: string;
  name: string;
  status: string;
  isDefault: boolean;
  products: { code: string; name: string; status: AccessStatus; endsAt: string | null }[];
  /** Only when listed with ?role=: the caller's role in this organisation. */
  role?: OrgRole;
}

export interface PublicProduct { code: string; name: string; appUrl: string; status: string }

/** The API's error message, so the page can show it. `body` has the extra fields some errors carry (limit, used, version...). */
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string, readonly body: Record<string, unknown> = {}) {
    super(message);
  }
}

export async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await authFetch(`/api/v1${path}`, init);
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(body?.message ?? `Request failed (${res.status})`, res.status, body?.code ?? body?.error?.code, body ?? {});
  return body?.data as T;
}

export const json = (method: string, data: unknown, headers: Record<string, string> = {}): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json", ...headers },
  body: JSON.stringify(data),
});

let mePromise: Promise<Me> | undefined;
/** GET /v1/me, once per page load (it also creates the Core profile on the first visit). */
export function fetchMe(refresh = false): Promise<Me> {
  if (refresh || !mePromise) mePromise = call<Me>("/me").catch((e) => ((mePromise = undefined), Promise.reject(e)));
  return mePromise;
}

/**
 * GET /v1/me/organisations. Without `roles`: the organisations the caller owns (as before). With roles (My DocFlow uses
 * owner, admin and member): every organisation the caller belongs to with one of those roles, each with `role`.
 */
export const listMyOrganisations = (roles?: OrgRole[]) =>
  call<MyOrganisation[]>(`/me/organisations${roles?.length ? `?role=${roles.join(",")}` : ""}`);

export const setDefaultOrganisation = (organisationId: string | null) =>
  call<{ defaultOrganisationId: string | null }>("/me/default-organisation", json("PATCH", { organisationId }));

/** POST /v1/organisations. The same `idempotencyKey` (one per form) returns the same organisation, so a retry never makes a second one. */
export const createOrganisation = (name: string, billingEmail: string | undefined, idempotencyKey: string) =>
  call<{ id: string; name: string }>("/organisations", json("POST", { name, ...(billingEmail ? { billingEmail } : {}) }, { "Idempotency-Key": idempotencyKey }));

/** POST /v1/organisations/:id/products/:product/start: the product's trial, or pending (checkout) when it has none. Idempotent. */
export const startProduct = (orgId: string, product: string) =>
  call<{ status: AccessStatus; created: boolean }>(`/organisations/${encodeURIComponent(orgId)}/products/${encodeURIComponent(product)}/start`, { method: "POST" });

/** Public catalogue (no token). Used to check a `return` product and find where to send the user back. */
export async function fetchPublicProducts(): Promise<PublicProduct[]> {
  const res = await fetch("/api/v1/products");
  if (!res.ok) throw new Error(`Products request failed (${res.status})`);
  return (await res.json()).data as PublicProduct[];
}
