import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";
import type { SubscriptionStatus } from "../subscriptions/subscription.entity";

/** GET /v1/internal/entitlements?orgId=<uuid>&product=kyb */
export class EntitlementsQueryDto extends ZodDto(
  z.object({
    orgId: z.string().uuid(),
    product: z.string().trim().regex(/^[a-z][a-z0-9_]{1,30}$/, "Not a product code"),
  }),
) {}

/**
 * What a product (KYB) needs to know about ONE organisation (subscriptions are per organisation and product).
 * `status` is the subscription's own status, or "none" when the organisation has no live subscription (or is suspended/closed).
 * `features` is only filled while the status gives access (active, trialing, past_due); otherwise it is {}.
 */
export interface Entitlement {
  status: SubscriptionStatus | "none";
  planCode: string | null;
  trialEnd: Date | null;
  /** The renewal date, or the end of access when the subscription will not renew. */
  currentPeriodEnd: Date | null;
  features: Record<string, number | boolean>;
}
