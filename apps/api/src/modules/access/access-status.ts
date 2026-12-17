import type { SubscriptionStatus } from "../subscriptions/subscription.entity";

/** What a product needs to know about an organisation's subscription to it, in five words. */
export const ACCESS_STATUSES = ["trialing", "active", "pending", "expired", "none"] as const;
export type AccessStatus = (typeof ACCESS_STATUSES)[number];

/**
 * Which of an organisation's subscriptions to one product counts, best first: a paid one, then a trial, then one waiting
 * for payment or stuck (unpaid, paused, incomplete), then ended ones; newest first within each group.
 * A Core trial and an incomplete paid checkout can be live together (the trial wins until the payment goes through).
 * Uses the alias `s` for subscriptions.
 */
export const BEST_SUBSCRIPTION_ORDER = `
  CASE WHEN s.status IN ('active','past_due') THEN 0
       WHEN s.status = 'trialing' THEN 1
       WHEN s.status IN ('unpaid','paused','incomplete') THEN 2
       ELSE 3 END, s.created_at DESC, s.id DESC`;

/**
 * Subscription status -> access status.
 *  - active, past_due (Stripe still retrying)          -> active
 *  - trialing, trial not over                          -> trialing
 *  - trialing past trial_end (Core trials never move on their own), canceled, unpaid, paused -> expired
 *  - incomplete, incomplete_expired (never paid)       -> pending: the product sends the owner to checkout
 *  - no subscription                                   -> none: the product was never started for this organisation
 */
export function accessStatus(status: SubscriptionStatus | null | undefined, trialEnd: Date | string | null | undefined, now = new Date()): AccessStatus {
  switch (status) {
    case null:
    case undefined:
      return "none";
    case "active":
    case "past_due":
      return "active";
    case "trialing":
      return trialEnd && new Date(trialEnd).getTime() <= now.getTime() ? "expired" : "trialing";
    case "incomplete":
    case "incomplete_expired":
      return "pending";
    default:
      return "expired";
  }
}

/** When access ends (or ended): the trial end for a trial, otherwise the end of the paid period. */
export function accessEndsAt(status: SubscriptionStatus | null | undefined, trialEnd: Date | null, currentPeriodEnd: Date | null): Date | null {
  if (!status) return null;
  return status === "trialing" ? trialEnd : currentPeriodEnd;
}

/**
 * "Live": the organisation may use the product right now. The ONE definition used for the members backfill, the seat check
 * and the owner's products. past_due is live on purpose (accessStatus maps it to "active"): Stripe is still retrying, and the
 * grace period must not cost anyone their seat. An expired trial, canceled, unpaid, paused, incomplete or no subscription is not live.
 */
export const LIVE_ACCESS_STATUSES: readonly AccessStatus[] = ["trialing", "active"];

export function isLiveAccess(status: AccessStatus): boolean {
  return LIVE_ACCESS_STATUSES.includes(status);
}
