import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";
import { SUBSCRIPTION_STATUSES, type SubscriptionStatus } from "./subscription.entity";

/** "" (an empty box in a filter form) means "not set". */
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

/**
 * GET /v1/admin/subscriptions?status=active,past_due&productCode=kyb&orgId=<uuid>&q=acme&page=1&limit=20
 * (page and limit are read by @Pagination.)
 */
export class ListSubscriptionsQueryDto extends ZodDto(
  z.object({
    /** One status or a comma-separated list. */
    status: z.preprocess(
      (v) => (typeof v === "string" && v.trim() !== "" ? v.split(",").map((s) => s.trim()).filter(Boolean) : undefined),
      z.array(z.enum(SUBSCRIPTION_STATUSES)).optional(),
    ),
    productCode: z.preprocess(blank, z.string().trim().regex(/^[a-z][a-z0-9_]{1,30}$/, "Not a product code").optional()),
    orgId: z.preprocess(blank, z.string().uuid().optional()),
    /** Matches organisation name or code, plan name, or the Stripe subscription id. */
    q: z.preprocess(blank, z.string().trim().max(100).optional()),
  }),
) {}

export interface SubscriptionFilter {
  status?: SubscriptionStatus[];
  productCode?: string;
  orgId?: string;
  q?: string;
}

/** What the API returns for one subscription. */
export interface SubscriptionView {
  id: string;
  status: SubscriptionStatus;
  organisation: { id: string; name: string; publicCode: string };
  product: { code: string; name: string };
  plan: { id: string; code: string; name: string };
  /** The price it was bought at. `amount` is a decimal string ("99.00"), never a number. */
  price: { amount: string; currency: string; billingInterval: "month" | "year"; intervalCount: number; vatInclusive: boolean };
  quantity: number;
  features: Record<string, number | boolean>;
  trialStart: Date | null;
  trialEnd: Date | null;
  currentPeriodStart: Date | null;
  /** When it renews (or ends, if cancelAtPeriodEnd). */
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  canceledAt: Date | null;
  endedAt: Date | null;
  graceUntil: Date | null;
  stripeSubscriptionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SubscriptionPage {
  items: SubscriptionView[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
