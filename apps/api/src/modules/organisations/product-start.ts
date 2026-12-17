import { UnprocessableEntityException } from "@nestjs/common";
import { accessEndsAt, accessStatus, type AccessStatus, BEST_SUBSCRIPTION_ORDER, isLiveAccess } from "../access/access-status";
import { ownerGetsProduct } from "../members/member-store";
import type { SubscriptionStatus } from "../subscriptions/subscription.entity";

/** Anything that runs SQL: an EntityManager inside a transaction, or a DataSource in the seed script. */
export interface Queryable {
  query(sql: string, params?: unknown[]): Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

export interface StartProductArgs {
  orgId: string;
  product: string;
  /** users.id of the owner starting it (subscriptions.created_by, audit_log actor). */
  userId: string;
  userEmail: string | null;
}

/** POST /v1/organisations/:id/products/:product/start */
export interface StartedProduct {
  /** false when the organisation already had a live subscription to the product: that one is returned unchanged. */
  created: boolean;
  subscriptionId: string;
  product: string;
  status: AccessStatus;
  planId: string;
  planName: string;
  maxUsers: number | null;
  endsAt: Date | null;
}

type ExistingRow = { id: string; status: SubscriptionStatus; plan_id: string; plan_name: string; max_users: number | null; trial_end: Date | null; current_period_end: Date | null };
type PlanRow = {
  id: string; name: string; code: string; trial_days: number | null; seats_included: number | null; features: object;
  price_amount: string; currency: string; billing_interval: string; interval_count: number; vat_inclusive: boolean;
};

/** A free trial is given once per organisation per product: an organisation that already had the product (any status except never-paid) gets none. */
export const startTrialDays = (trialDays: number, hadProduct: boolean) => (trialDays > 0 && !hadProduct ? trialDays : 0);

/**
 * Starts a product for an organisation. Run it inside a transaction (`m` is the transaction's manager).
 *  - a live subscription to the product already exists -> returned as it is (so the call is idempotent)
 *  - otherwise the product's default plan (active, public, lowest sort_order) is used:
 *      trial days > 0 (plan.trial_days, else products.default_trial_days) -> status trialing, trial_end = now + trial days
 *      trial days = 0, or the organisation already had this product      -> status incomplete ("pending"): the product sends the owner to checkout
 *  - 422 PRODUCT_HAS_NO_PLAN when the product has no default plan, 422 UNKNOWN_PRODUCT for an unknown or retired product
 * The row has no Stripe id: Core runs the trial itself. Paying later goes through checkout, which closes this trial row
 * only when the payment succeeds (see SubscriptionSyncService).
 * When the subscription is live (a trial), the owner's member row gets the product (member.added to it).
 * Does NOT check ownership: callers do (OwnerGuard + OrganisationsService).
 */
export async function startProduct(m: Queryable, a: StartProductArgs): Promise<StartedProduct> {
  await m.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [`org-product-start:${a.orgId}:${a.product}`]);

  const [product] = (await m.query(`SELECT code, status, default_trial_days FROM products WHERE code = $1`, [a.product])) as
    { code: string; status: string; default_trial_days: number }[];
  if (!product || product.status === "retired") {
    throw new UnprocessableEntityException({ message: `Unknown product "${a.product}"`, code: "UNKNOWN_PRODUCT" });
  }

  const [existing] = (await m.query(
    `SELECT s.id, s.status, s.plan_id, p.name AS plan_name, p.seats_included AS max_users, s.trial_end, s.current_period_end
       FROM subscriptions s JOIN plans p ON p.id = s.plan_id
      WHERE s.org_id = $1 AND s.product_code = $2 AND s.status NOT IN ('canceled','incomplete_expired')
      ORDER BY ${BEST_SUBSCRIPTION_ORDER} LIMIT 1`,
    [a.orgId, a.product],
  )) as ExistingRow[];
  if (existing) {
    // Idempotent: a live product the owner does not have yet (e.g. an organisation from before members) is added now.
    if (isLiveAccess(accessStatus(existing.status, existing.trial_end))) {
      await ownerGetsProduct(m, a.orgId, a.product, { type: "user", id: a.userId, email: a.userEmail });
    }
    return {
      created: false, subscriptionId: existing.id, product: a.product, status: accessStatus(existing.status, existing.trial_end),
      planId: existing.plan_id, planName: existing.plan_name, maxUsers: existing.max_users,
      endsAt: accessEndsAt(existing.status, existing.trial_end, existing.current_period_end),
    };
  }

  const [plan] = (await m.query(
    `SELECT id, name, code, trial_days, seats_included, features, price_amount, currency, billing_interval, interval_count, vat_inclusive
       FROM plans WHERE product_code = $1 AND status = 'active' AND is_public
      ORDER BY sort_order, created_at, id LIMIT 1`,
    [a.product],
  )) as PlanRow[];
  if (!plan) throw new UnprocessableEntityException({ message: "This product has no plan to start with yet", code: "PRODUCT_HAS_NO_PLAN" });

  const had = await m.query(
    `SELECT 1 FROM subscriptions WHERE org_id = $1 AND product_code = $2 AND status NOT IN ('incomplete','incomplete_expired') LIMIT 1`,
    [a.orgId, a.product],
  );
  const trialDays = startTrialDays(plan.trial_days ?? product.default_trial_days ?? 0, had.length > 0);
  const status: SubscriptionStatus = trialDays > 0 ? "trialing" : "incomplete";

  const [row] = (await m.query(
    `INSERT INTO subscriptions
       (org_id, product_code, plan_id, status, quantity, features, trial_start, trial_end,
        price_amount, currency, billing_interval, interval_count, vat_inclusive, created_by)
     VALUES ($1,$2,$3,$4,1,$5::jsonb,
             CASE WHEN $6::int > 0 THEN now() END, CASE WHEN $6::int > 0 THEN now() + make_interval(days => $6::int) END,
             $7,$8,$9,$10,$11,$12)
     RETURNING id, trial_end, current_period_end`,
    [a.orgId, a.product, plan.id, status, JSON.stringify(plan.features ?? {}), trialDays,
     plan.price_amount, plan.currency, plan.billing_interval, plan.interval_count, plan.vat_inclusive, a.userId],
  )) as { id: string; trial_end: Date | null; current_period_end: Date | null }[];

  await m.query(
    `INSERT INTO audit_log (actor_type, actor_id, actor_email, org_id, action, target_type, target_id, changes, metadata)
     VALUES ('user', $1, $2, $3::uuid, 'subscription.started', 'subscription', $4::text, $5::jsonb, $6::jsonb)`,
    [a.userId, a.userEmail, a.orgId, row.id, JSON.stringify({ status: [null, status] }), JSON.stringify({ product: a.product, plan: plan.code, trialDays })],
  );

  // A trial is live at once: the owner gets the product (member.added). A pending one waits for the payment (Stripe webhook).
  if (isLiveAccess(accessStatus(status, row.trial_end))) {
    await ownerGetsProduct(m, a.orgId, a.product, { type: "user", id: a.userId, email: a.userEmail });
  }

  return {
    created: true, subscriptionId: row.id, product: a.product, status: accessStatus(status, row.trial_end),
    planId: plan.id, planName: plan.name, maxUsers: plan.seats_included, endsAt: accessEndsAt(status, row.trial_end, row.current_period_end),
  };
}
