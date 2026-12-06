import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";
import { ORGANISATION_STATUSES, type OrganisationStatus } from "./organisation.entity";

/**
 * POST /v1/organisations. The owner is always the signed-in customer; billing email defaults to theirs.
 * `product` is the product the organisation is created from; without it, the calling client's product is used.
 */
export class CreateOrganisationDto extends ZodDto(
  z.object({
    name: z.string().trim().min(2).max(150),
    billingEmail: z.string().trim().toLowerCase().email().max(254).optional(),
    product: z.string().trim().regex(/^[a-z][a-z0-9_]{1,30}$/, "Not a product code").optional(),
  }),
) {}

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
    /** Only organisations created from this product, or currently subscribed to it. */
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
  createdFrom: { code: string; name: string };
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
