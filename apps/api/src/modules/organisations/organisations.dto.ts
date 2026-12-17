import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";
import { ORGANISATION_STATUSES, type OrganisationStatus } from "./organisation.entity";

const productCode = z.string().trim().regex(/^[a-z][a-z0-9_]{1,30}$/, "Not a product code");

/**
 * POST /v1/organisations. The owner is always the signed-in customer; billing email defaults to theirs.
 * Organisations are shared across products: products are started with POST /v1/organisations/:id/products/:product/start.
 * `product` is LEGACY (old KYB clients): when sent, that product is started in the same transaction.
 */
export class CreateOrganisationDto extends ZodDto(
  z.object({
    name: z.string().trim().min(2).max(150),
    billingEmail: z.string().trim().toLowerCase().email().max(254).optional(),
    /** LEGACY: see above. */
    product: productCode.optional(),
  }),
) {}

/** PATCH /v1/me/default-organisation { organisationId } (null clears it). */
export class SetDefaultOrganisationDto extends ZodDto(
  z.object({ organisationId: z.string().uuid().nullable() }),
) {}

/**
 * GET /v1/me/organisations?product=kyb&role=owner,admin,member (both optional). Without `role`: the organisations the caller
 * owns, as before members existed (KYB and Workspace rely on it). With `role`: the organisations where the caller is an active
 * member with one of those roles, each with `role`.
 */
export class MyOrganisationsQueryDto extends ZodDto(
  z.object({
    product: z.preprocess((v) => (v === "" ? undefined : v), productCode.optional()),
    role: z.preprocess(
      (v) => (typeof v === "string" && v.trim() !== "" ? [...new Set(v.split(",").map((r) => r.trim()))] : undefined),
      z.array(z.enum(["owner", "admin", "member"])).min(1).optional(),
    ),
  }),
) {}

/** :product in POST /v1/organisations/:id/products/:product/start */
export const PRODUCT_CODE = /^[a-z][a-z0-9_]{1,30}$/;

export interface OrganisationView {
  id: string;
  publicCode: string;
  name: string;
  billingEmail: string;
  status: string;
  createdAt: Date;
}

/** "" (an empty box in a filter form) means "not set". */
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

/** GET /v1/admin/organisations?status=active,suspended&q=acme (page and limit are read by @Pagination). */
export class ListOrganisationsQueryDto extends ZodDto(
  z.object({
    status: z.preprocess(
      (v) => (typeof v === "string" && v.trim() !== "" ? v.split(",").map((s) => s.trim()).filter(Boolean) : undefined),
      z.array(z.enum(ORGANISATION_STATUSES)).optional(),
    ),
    /** Only organisations with a subscription to this product, in any status. */
    productCode: z.preprocess(blank, z.string().trim().regex(/^[a-z][a-z0-9_]{1,30}$/, "Not a product code").optional()),
    /** Matches organisation name or code, billing email or owner email. */
    q: z.preprocess(blank, z.string().trim().max(100).optional()),
  }),
) {}

export interface OrganisationFilter {
  status?: OrganisationStatus[];
  productCode?: string;
  q?: string;
}

/** What the admin API returns for one organisation. */
export interface AdminOrganisationView {
  id: string;
  publicCode: string;
  name: string;
  legalName: string | null;
  industry: string | null;
  website: string | null;
  country: string;
  phone: string | null;
  trn: string | null;
  trnVerified: boolean;
  owner: { id: string; email: string; name: string | null };
  billingEmail: string;
  stripeCustomerId: string | null;
  signupSource: string;
  status: OrganisationStatus;
  suspendedReason: string | null;
  suspendedAt: Date | null;
  subscriptions: { total: number; active: number };
  products: { code: string; name: string; status: string }[];
  /** The product of the organisation's earliest subscription; null when it never started one. */
  firstProduct: { code: string; name: string } | null;
  /** Every product with a subscription, in any status. */
  productCodes: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface OrganisationPage {
  items: AdminOrganisationView[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
