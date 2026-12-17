import { ApiError, call, json, type OrgRole } from "./account";

/**
 * The members API of Core (apps/api, modules/members). Shapes and error codes as the API defines them:
 * MemberView, SeatView, InvitationView in members.dto.ts; the codes in members.service.ts / invitations.service.ts.
 */
export type MemberStatus = "active" | "deactivated" | "removed";
export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";

export interface Member {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: OrgRole;
  status: MemberStatus;
  isOwner: boolean;
  products: string[];
  joinedAt: string;
  version: number;
}

/** Seats for one product: `used` counts active members + pending invitations; `limit` null = unlimited (or not live). */
export interface Seat { product: string; live: boolean; limit: number | null; used: number }

export interface Invitation {
  id: string;
  email: string;
  role: "admin" | "member";
  products: string[];
  status: InvitationStatus;
  expiresAt: string;
  invitedBy: { userId: string; email: string | null };
  createdAt: string;
  lastSentAt: string | null;
  /** { product: [role codes] } chosen in the product that invited. */
  productRoles: Record<string, string[]>;
  sourceProduct: string | null;
  version: number;
}

export interface InvitationPreview {
  organisation: { id: string; name: string };
  invitedBy: { name: string | null };
  email: string;
  role: "admin" | "member";
  products: { code: string; name: string }[];
  status: InvitationStatus;
  expiresAt: string;
  /** The product the invitation came from (null: My DocFlow). */
  product: { code: string; name: string } | null;
  /**
   * Only while the invitation can be accepted: does the invited email have a DocFlow account? "none" -> register, "active" ->
   * sign in, "no_password" -> email a set-password link; null when Core could not tell (sign in is offered).
   */
  accountState?: "none" | "active" | "no_password" | null;
  /** Only while it can be accepted: { product: [role codes] } chosen in the product. */
  productRoles?: Record<string, string[]>;
}

/** POST /v1/invitations/accept: the organisation joined, and the product to open next (null: My DocFlow). */
export interface AcceptedInvitation {
  organisation: { id: string; name: string };
  role: OrgRole;
  status: MemberStatus;
  products: string[];
  product: { code: string; name: string; appUrl: string } | null;
}

const org = (orgId: string) => `/organisations/${encodeURIComponent(orgId)}`;

/**
 * GET /v1/organisations/:id/members: members and seats for every member; `invitations` (pending and expired, read-only: products
 * send, resend and revoke them) only for the owner and admins.
 */
export const getMembers = (orgId: string) => call<{ members: Member[]; seats: Seat[]; invitations?: Invitation[] }>(`${org(orgId)}/members`);

/** Offboarding: removes the person from the organisation in every product at once (owner and admins). */
export const removeMember = (orgId: string, userId: string) =>
  call<void>(`${org(orgId)}/members/${encodeURIComponent(userId)}`, { method: "DELETE" });

/** POST /v1/invitations/lookup: public, no sign-in. The token goes in the body, never in a URL. */
export async function lookupInvitation(token: string): Promise<InvitationPreview> {
  const res = await fetch("/api/v1/invitations/lookup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(body?.message ?? `Request failed (${res.status})`, res.status, body?.code, body ?? {});
  return body.data as InvitationPreview;
}

/** POST /v1/invitations/set-password: public. Keycloak emails the invited person a link to set their password. */
export async function sendSetPasswordEmail(token: string): Promise<void> {
  const res = await fetch("/api/v1/invitations/set-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token }) });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(body?.message ?? `Request failed (${res.status})`, res.status, body?.code, body ?? {});
  }
}

/** POST /v1/invitations/accept: signed in; the verified email must be the invitation's. */
export const acceptInvitation = (token: string) => call<AcceptedInvitation>("/invitations/accept", json("POST", { token }));

/** Plain words for the API's error codes (the API's own message is the fallback). */
export function memberErrorMessage(e: unknown): string {
  if (!(e instanceof ApiError)) return "Something went wrong. Please try again.";
  const b = e.body as { product?: string; limit?: number; used?: number };
  switch (e.code) {
    case "SEAT_LIMIT":
      return `No seats left${b.product ? ` for ${b.product}` : ""}: all ${b.limit ?? ""} seats are taken. Free a seat or upgrade the plan.`.replace(/all {2}/, "all ");
    case "PRODUCT_NOT_ACTIVE":
      return `The organisation has no active subscription${b.product ? ` to ${b.product}` : ""}.`;
    case "MEMBER_EXISTS":
      return "This person is already a member of the organisation.";
    case "INVITATION_PENDING":
      return "This person already has a pending invitation. Resend it from the list instead.";
    case "VERSION_CONFLICT":
      return "Someone else changed this member a moment ago. We loaded the latest details: check them and save again.";
    case "OWNER_ONLY":
      return "Only the owner can do this.";
    case "OWNER_IMMUTABLE":
      return "The owner cannot be changed or removed.";
    case "CANNOT_CHANGE_SELF":
      return "You cannot change your own role or remove yourself.";
    case "ORG_SUSPENDED":
      return "This organisation is suspended.";
    case "INVITATION_NOT_PENDING":
      return "This invitation is no longer pending.";
    case "UNKNOWN_PRODUCT":
      return "One of the products does not exist.";
  }
  if (e.status === 400) return "Enter a valid email address.";
  return e.message;
}
