import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";

export const MEMBER_ROLES = ["owner", "admin", "member"] as const;
export type MemberRole = (typeof MEMBER_ROLES)[number];
export const MEMBER_STATUSES = ["active", "deactivated", "removed"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];
export type InvitationStatus = "pending" | "accepted" | "revoked" | "expired";

const productCode = z.string().trim().regex(/^[a-z][a-z0-9_]{1,30}$/, "Not a product code");
const products = z.array(productCode).max(30).transform((a) => [...new Set(a)].sort());
const email = z.string().trim().toLowerCase().max(254).regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter a valid email address");
/** 32 random bytes, base64url: 43 characters. */
export const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/**
 * PATCH /v1/organisations/:id/members/:userId: version from GET members, then status and/or products. No role field: roles are
 * not changed through the API (MVP: owner and member only). Strict, so a request that sends `role` is refused (400), not ignored.
 */
export class UpdateMemberDto extends ZodDto(
  z
    .object({
      version: z.number().int().min(1),
      status: z.enum(["active", "deactivated"]).optional(),
      products: products.optional(),
    })
    .strict()
    .refine((d) => d.status !== undefined || d.products !== undefined, "Change at least one of status or products"),
) {}

/** GET /v1/organisations/:id/members?status=removed (default: active and deactivated). */
export class MembersQueryDto extends ZodDto(
  z.object({ status: z.preprocess((v) => (v === "" ? undefined : v), z.enum(MEMBER_STATUSES).optional()) }),
) {}

/** GET /v1/organisations/:id/invitations?status=... (default: pending). */
export class InvitationsQueryDto extends ZodDto(
  z.object({ status: z.preprocess((v) => (v === "" ? undefined : v), z.enum(["pending", "accepted", "revoked", "expired", "all"]).optional()) }),
) {}

/** POST /v1/invitations/lookup and /v1/invitations/accept. The token travels in the body, never in a URL path or query. */
export class InvitationTokenDto extends ZodDto(
  z.object({ token: z.string().trim().regex(TOKEN, "Not an invitation token") }),
) {}

export interface SeatView {
  product: string;
  /** The organisation has a live subscription to the product (trial not over, active, or past_due). */
  live: boolean;
  /** plans.seats_included of that subscription; null = unlimited (or not live). */
  limit: number | null;
  /** Active members with the product + pending, unexpired invitations for it. */
  used: number;
}

export interface MemberView {
  userId: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: MemberRole;
  status: MemberStatus;
  isOwner: boolean;
  products: string[];
  joinedAt: Date;
  version: number;
}

export interface InvitationView {
  id: string;
  email: string;
  role: "admin" | "member";
  products: string[];
  /** "expired" also for a pending invitation whose expiry has passed. */
  status: InvitationStatus;
  expiresAt: Date;
  invitedBy: { userId: string; email: string | null };
  createdAt: Date;
  /** When the newest invitation email for it was queued (a resend queues a new one). */
  lastSentAt: Date | null;
  /** { product: [role codes] } chosen in the product that invited ({} for My DocFlow invitations). */
  productRoles: Record<string, string[]>;
  /** The product the invitation came from (null: My DocFlow, deprecated). */
  sourceProduct: string | null;
  version: number;
}

/**
 * POST /v1/internal/organisations/:id/invitations, from a product's backend. `product` must be the calling service's product.
 * `productRoles`: role codes chosen in the product. Core does not check them against any list (only their shape: up to 20
 * codes of 1-64 characters), stores them and forwards them on member.added / member.updated.
 */
export class ProductInviteDto extends ZodDto(
  z.object({
    email,
    invitedByUserId: z.string().uuid(),
    product: productCode,
    productRoles: z.array(z.string().trim().min(1).max(64)).max(20).default([]).transform((a) => [...new Set(a)]),
  }),
) {}

/** POST /v1/internal/organisations/:id/invitations/:invId/resend|revoke { byUserId }: who did it in the product. */
export class ProductActorDto extends ZodDto(z.object({ byUserId: z.string().uuid() })) {}

/** DELETE /v1/admin/organisations/:id/members/:userId { reason }: why staff removed the member (kept in the audit log). */
export class StaffRemoveMemberDto extends ZodDto(
  z.object({ reason: z.string().trim().min(10, "Give a reason of at least 10 characters").max(500) }),
) {}
