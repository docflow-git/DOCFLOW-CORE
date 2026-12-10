import { Injectable, NotFoundException } from "@nestjs/common";
import { accessStatus } from "../access/access-status";
import { OrganisationAccessRepository } from "../access/organisation-access.repository";
import type { SubscriptionStatus } from "../subscriptions/subscription.entity";
import type { Entitlement } from "./entitlements.dto";

/**
 * Statuses that give access. `past_due` keeps access while Stripe retries the payment; once Stripe gives up the status
 * becomes unpaid or canceled and access ends. Everything else (incomplete = never paid, unpaid, paused, canceled) gives none.
 * A Core trial (no Stripe id) stays `trialing` in the table after trial_end: it gives access only until trial_end.
 */
export const ENTITLED_STATUSES: readonly SubscriptionStatus[] = ["active", "trialing", "past_due"];

const NONE: Entitlement = { status: "none", planCode: null, trialEnd: null, currentPeriodEnd: null, features: {} };
const ENDED: readonly SubscriptionStatus[] = ["canceled", "incomplete_expired"];

@Injectable()
export class EntitlementsService {
  constructor(private readonly repo: OrganisationAccessRepository) {}

  /**
   * The entitlement of one organisation for one product, read with the same query as /v1/organisations/:id/access.
   * No live subscription (or a suspended/closed organisation) gives status "none".
   */
  async get(orgId: string, product: string, now = new Date()): Promise<Entitlement> {
    const row = await this.repo.find(orgId, product);
    if (!row) throw new NotFoundException({ message: "Organisation not found", code: "ORG_NOT_FOUND" });
    if (!row.productExists) throw new NotFoundException({ message: "Product not found", code: "PRODUCT_NOT_FOUND" });

    // A suspended or closed organisation keeps its subscription row but gets no access.
    if (row.orgStatus !== "active") return { ...NONE };
    if (!row.status || ENDED.includes(row.status)) return { ...NONE };

    const entitled = ENTITLED_STATUSES.includes(row.status) && ["active", "trialing"].includes(accessStatus(row.status, row.trialEnd, now));
    return {
      status: row.status,
      planCode: row.planCode,
      trialEnd: row.trialEnd,
      currentPeriodEnd: row.currentPeriodEnd,
      features: entitled ? (row.features ?? {}) : {},
    };
  }
}
