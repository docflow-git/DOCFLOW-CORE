import {
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { DataSource, Repository } from "typeorm";
import type { AuthUser } from "../auth/auth.types";
import { Plan } from "../plans/plan.entity";
import { StripeService } from "../stripe/stripe.service";
import { UsersService } from "../users/users.service";
import type { CreateCheckoutSessionDto } from "./checkout.dto";
import { IdempotencyService } from "./idempotency.service";

/** "200.00" -> 20000. String maths on purpose: money never goes through a float. All DocFlow currencies have 2 decimals. */
export function toMinorUnits(amount: string): number {
  const [whole, frac = ""] = amount.split(".");
  return Number(whole + frac.padEnd(2, "0").slice(0, 2));
}

/** A free trial is given once per organisation per product: an organisation that already had a subscription gets none. */
export function trialDaysFor(planTrialDays: number | null | undefined, organisationHadSubscription: boolean): number | null {
  return planTrialDays && !organisationHadSubscription ? planTrialDays : null;
}

export type CheckoutIntent = {
  subscriptionId: string;
  /** Secret the browser uses to show the card form and confirm. */
  clientSecret: string;
  /** "payment": money is taken now. "setup": free trial, the card is only saved. */
  intent: "payment" | "setup";
};

type OrgRow = { id: string; name: string; owner_user_id: string; billing_email: string; stripe_customer_id: string | null; status: string };

@Injectable()
export class CheckoutService {
  private readonly log = new Logger("Checkout");

  constructor(
    @InjectRepository(Plan) private readonly plans: Repository<Plan>,
    private readonly ds: DataSource,
    private readonly stripe: StripeService,
    private readonly users: UsersService,
    private readonly idem: IdempotencyService,
  ) {}

  /** Runs the checkout once per Idempotency-Key: a retry with the same key and body gets the first answer back. */
  async createSession(user: AuthUser, dto: CreateCheckoutSessionDto, rawKey: string | undefined): Promise<CheckoutIntent> {
    const key = this.idem.validKey(rawKey);
    const scope = `u:${user.id}`;
    const started = await this.idem.begin<CheckoutIntent>(scope, key, "POST", "/v1/checkout/sessions", dto);
    if (started.replay) return started.body;

    try {
      const result = await this.start(user, dto, key);
      await this.idem.complete(scope, key, 200, result);
      return result;
    } catch (e) {
      await this.idem.release(scope, key).catch(() => undefined); // let the client retry with the same key
      throw e;
    }
  }

  /**
   * Starts a subscription for one plan:
   *  1. `customerId` (store URL) is the organisation that pays; the signed-in user must own it (403 otherwise).
   *     Every organisation has its own subscription per product and its own Stripe customer: nothing is shared
   *  2. the price comes from our own `plans` row, never from the browser (Stripe does not store plans)
   *  3. Stripe gets the customer (one per organisation, kept in organisations.stripe_customer_id), a price and an
   *     incomplete subscription; we save the same subscription in `subscriptions` with the price it was bought at
   *  4. it only becomes active when Stripe's webhook says the payment worked (see StripeWebhookService)
   * A free trial is given once per organisation per product (see trialDaysFor). Free plans never reach Stripe.
   */
  private async start(user: AuthUser, dto: CreateCheckoutSessionDto, idemKey: string): Promise<CheckoutIntent> {
    const stripe = this.stripe.client;

    const profile = await this.users.syncFromToken(user);
    if (!profile) throw new ForbiddenException("Only customer accounts can subscribe");

    const org = await this.ownedOrganisation(profile.id, dto.customerId);
    if (org.status !== "active") throw new UnprocessableEntityException("This organisation is not active");

    const plan = await this.plans.findOne({ where: { id: dto.planId } });
    if (!plan || plan.status !== "active" || !plan.isPublic) throw new NotFoundException("Plan not found");
    const [settings] = await this.ds.query(`SELECT workspace_charging_enabled FROM billing_settings WHERE id`);
    const [planFlags] = await this.ds.query(`SELECT is_preorder FROM plans WHERE id = $1`, [plan.id]);
    if (planFlags?.is_preorder || (plan.productCode === "workspace" && !settings?.workspace_charging_enabled)) {
      throw new UnprocessableEntityException({ message: "This product is a pre-order and cannot be paid for yet", code: "PREORDER_NOT_CHARGEABLE" });
    }
    const unitAmount = toMinorUnits(plan.priceAmount);
    if (unitAmount === 0) throw new UnprocessableEntityException("This plan is free: no payment is needed");

    await this.dropAbandoned(org.id, plan.productCode);
    const trialDays = trialDaysFor(plan.trialDays, await this.hadSubscription(org.id, plan.productCode));

    const subId = randomUUID();
    const metadata = { subscriptionId: subId, orgId: org.id, customerId: profile.id, planId: plan.id, productCode: plan.productCode };

    const customerId = await this.stripeCustomer(org, idemKey);

    // prices.create takes an inline product, subscriptions.create does not.
    const price = await stripe.prices.create(
      {
        currency: plan.currency.toLowerCase(),
        unit_amount: unitAmount,
        tax_behavior: plan.vatInclusive ? "inclusive" : "exclusive",
        recurring: { interval: plan.billingInterval, interval_count: plan.intervalCount },
        product_data: { name: plan.name, metadata },
        metadata,
      },
      { idempotencyKey: `${idemKey}:price` },
    );

    const subscription = await stripe.subscriptions.create(
      {
        customer: customerId,
        items: [{ price: price.id }],
        payment_behavior: "default_incomplete",
        payment_settings: { save_default_payment_method: "on_subscription", payment_method_types: ["card"] },
        ...(trialDays ? { trial_period_days: trialDays } : {}),
        metadata,
        expand: ["latest_invoice.confirmation_secret", "pending_setup_intent"],
      },
      { idempotencyKey: `${idemKey}:subscription` },
    );

    // Paying now: the invoice carries the secret. Free trial: nothing is due, so a setup intent saves the card.
    const invoice = subscription.latest_invoice as Stripe.Invoice | null;
    const setup = subscription.pending_setup_intent as Stripe.SetupIntent | null;
    const paymentSecret = invoice?.confirmation_secret?.client_secret;
    const secret = paymentSecret ?? setup?.client_secret;
    if (!secret) {
      await stripe.subscriptions.cancel(subscription.id).catch(() => undefined);
      throw new InternalServerErrorException("Stripe did not return a payment secret");
    }

    try {
      await this.ds.transaction(async (m) => {
        await m.query(
          `INSERT INTO subscriptions
             (id, org_id, product_code, plan_id, stripe_subscription_id, stripe_price_id, status, quantity, features,
              price_amount, currency, billing_interval, interval_count, vat_inclusive, created_by)
           VALUES ($1,$2,$3,$4,$5,$6,'incomplete',1,$7::jsonb,$8,$9,$10,$11,$12,$13)`,
          [
            subId, org.id, plan.productCode, plan.id, subscription.id, price.id, JSON.stringify(plan.features),
            plan.priceAmount, plan.currency, plan.billingInterval, plan.intervalCount, plan.vatInclusive, profile.id,
          ],
        );
        await m.query(
          `INSERT INTO audit_log (actor_type, actor_id, actor_email, org_id, action, target_type, target_id, changes, metadata)
           VALUES ('user', $1, $2, $3, 'subscription.created', 'subscription', $4, $5::jsonb, $6::jsonb)`,
          [
            profile.id, profile.email, org.id, subId, JSON.stringify({ status: [null, "incomplete"] }),
            JSON.stringify({ plan: plan.code, price: plan.priceAmount, currency: plan.currency, stripeSubscriptionId: subscription.id }),
          ],
        );
      });
    } catch (e) {
      // Do not leave a Stripe subscription that we have no record of.
      await stripe.subscriptions.cancel(subscription.id).catch((err) => this.log.error(`Could not cancel ${subscription.id}: ${err}`));
      if ((e as { code?: string }).code === "23505") throw new ConflictException({ message: "This organisation already has a subscription to this product", code: "ALREADY_SUBSCRIBED" });
      throw e;
    }

    return { subscriptionId: subId, clientSecret: secret, intent: paymentSecret ? "payment" : "setup" };
  }

  /** The organisation named in the store URL, only if the caller owns it. Unknown id and someone else's organisation both give 403, so ids cannot be probed. */
  private async ownedOrganisation(userId: string, orgId: string): Promise<OrgRow> {
    const [org] = (await this.ds.query(
      `SELECT id, name, owner_user_id, billing_email, stripe_customer_id, status FROM organisations WHERE id = $1`,
      [orgId],
    )) as OrgRow[];
    if (!org || org.owner_user_id !== userId) throw new ForbiddenException("You can only subscribe for an organisation you own");
    return org;
  }

  /**
   * Has this organisation ever had a subscription to the product, in any status (trialing, active, canceled, ...)?
   * Only rows that never started do not count: "incomplete" / "incomplete_expired" mean the card form was abandoned, so no trial was used.
   */
  private async hadSubscription(orgId: string, productCode: string): Promise<boolean> {
    const rows = await this.ds.query(
      `SELECT 1 FROM subscriptions WHERE org_id = $1 AND product_code = $2 AND status NOT IN ('incomplete','incomplete_expired') LIMIT 1`,
      [orgId, productCode],
    );
    return rows.length > 0;
  }

  /**
   * A live subscription blocks a new one, except:
   *  - one that never got paid (incomplete, including a Core "pending" row): abandoned and replaced
   *  - a Core trial (trialing, no Stripe id): KEPT. The owner keeps their trial while this checkout is incomplete; the webhook
   *    closes it in the same transaction that activates the paid subscription. An abandoned checkout leaves the trial alone.
   *    The trial is not carried over to Stripe (hadSubscription counts it), so the payment is taken immediately.
   */
  private async dropAbandoned(orgId: string, productCode: string) {
    const live = (await this.ds.query(
      `SELECT id, status, stripe_subscription_id FROM subscriptions
        WHERE org_id=$1 AND product_code=$2 AND status NOT IN ('canceled','incomplete_expired')`,
      [orgId, productCode],
    )) as { id: string; status: string; stripe_subscription_id: string | null }[];

    for (const s of live) {
      if (s.status === "trialing" && !s.stripe_subscription_id) continue; // Core trial: see above
      if (s.status !== "incomplete") {
        throw new ConflictException({ message: "This organisation already has a subscription to this product", code: "ALREADY_SUBSCRIBED" });
      }
      if (s.stripe_subscription_id) {
        await this.stripe.client.subscriptions.cancel(s.stripe_subscription_id).catch((e: { code?: string }) => {
          if (e.code !== "resource_missing") throw e;
        });
      }
      await this.ds.query(`UPDATE subscriptions SET status='incomplete_expired', ended_at=now() WHERE id=$1 AND status='incomplete'`, [s.id]);
    }
  }

  /** One Stripe customer per organisation, created on first use and remembered in the database. */
  async stripeCustomer(org: Pick<OrgRow, "id" | "name" | "billing_email" | "stripe_customer_id">, idemKey: string): Promise<string> {
    if (org.stripe_customer_id) return org.stripe_customer_id;
    const customer = await this.stripe.client.customers.create(
      { name: org.name, email: org.billing_email, metadata: { orgId: org.id } },
      { idempotencyKey: `${idemKey}:customer` },
    );
    // TypeORM answers an UPDATE as [rows, rowCount]: the rows are the first element.
    const [updatedRows] = await this.ds.query(
      `UPDATE organisations SET stripe_customer_id=$1 WHERE id=$2 AND stripe_customer_id IS NULL RETURNING id`,
      [customer.id, org.id],
    );
    if (updatedRows.length) return customer.id;
    // Someone else saved a customer first: use theirs, drop ours.
    const [row] = await this.ds.query(`SELECT stripe_customer_id FROM organisations WHERE id=$1`, [org.id]);
    await this.stripe.client.customers.del(customer.id).catch(() => undefined);
    return row.stripe_customer_id as string;
  }
}
