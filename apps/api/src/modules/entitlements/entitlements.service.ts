import { Injectable, NotFoundException } from "@nestjs/common";
import type { Entitlement } from "./entitlements.dto";
import { EntitlementsRepository } from "./entitlements.repository";
import type { SubscriptionStatus } from "../subscriptions/subscription.entity";

/**
 * Statuses that give access. `past_due` keeps access while Stripe retries the payment; once Stripe gives up the status
 * becomes unpaid or canceled and access ends. Everything else (incomplete = never paid, unpaid, paused, canceled) gives none.
 */
export const ENTITLED_STATUSES: readonly SubscriptionStatus[] = ["active", "trialing", "past_due"];

const NONE: Entitlement = { status: "none", planCode: null, trialEnd: null, currentPeriodEnd: null, features: {} };

@Injectable()
export class EntitlementsService {
  constructor(private readonly repo: EntitlementsRepository) {}

  /** The entitlement of one organisation for one product. No subscription (or a suspended/closed organisation) gives status "none". */
  async get(orgId: string, product: string): Promise<Entitlement> {
    const orgStatus = await this.repo.organisationStatus(orgId);
    if (!orgStatus) throw new NotFoundException({ message: "Organisation not found", code: "ORG_NOT_FOUND" });
    if (!(await this.repo.productExists(product))) throw new NotFoundException({ message: "Product not found", code: "PRODUCT_NOT_FOUND" });

    // A suspended or closed organisation keeps its subscription row but gets no access.
    if (orgStatus !== "active") return { ...NONE };

    const sub = await this.repo.currentSubscription(orgId, product);
    if (!sub) return { ...NONE };

    return {
      status: sub.status,
      planCode: sub.planCode,
      trialEnd: sub.trialEnd,
      currentPeriodEnd: sub.currentPeriodEnd,
      features: ENTITLED_STATUSES.includes(sub.status) ? sub.features : {},
    };
  }
}
