import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export const SUBSCRIPTION_STATUSES = ["incomplete", "incomplete_expired", "trialing", "active", "past_due", "unpaid", "paused", "canceled"] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

/** One organisation's subscription to one product. Mirrors Stripe's state; the price is the one it was bought at. */
@Entity({ name: "subscriptions" })
export class Subscription {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "org_id", type: "uuid" }) orgId!: string;
  @Column({ name: "product_code", type: "text" }) productCode!: string;
  @Column({ name: "plan_id", type: "uuid" }) planId!: string;

  @Column({ name: "stripe_subscription_id", type: "text", nullable: true }) stripeSubscriptionId!: string | null;
  @Column({ name: "stripe_price_id", type: "text", nullable: true }) stripePriceId!: string | null;
  @Column({ name: "stripe_checkout_session_id", type: "text", nullable: true }) stripeCheckoutSessionId!: string | null;

  @Column({ type: "text", default: "incomplete" }) status!: SubscriptionStatus;
  @Column({ type: "int", default: 1 }) quantity!: number;
  /** Snapshot of the plan's features when it was bought. */
  @Column({ type: "jsonb", default: {} }) features!: Record<string, number | boolean>;

  /** Price snapshot, copied from the plan at subscribe time: later plan edits do not touch it. numeric(12,2) as a decimal string ("99.00"). */
  @Column({ name: "price_amount", type: "numeric", precision: 12, scale: 2 }) priceAmount!: string;
  @Column({ type: "char", length: 3 }) currency!: string;
  @Column({ name: "billing_interval", type: "text" }) billingInterval!: "month" | "year";
  @Column({ name: "interval_count", type: "int" }) intervalCount!: number;
  @Column({ name: "vat_inclusive", type: "boolean" }) vatInclusive!: boolean;

  @Column({ name: "trial_start", type: "timestamptz", nullable: true }) trialStart!: Date | null;
  @Column({ name: "trial_end", type: "timestamptz", nullable: true }) trialEnd!: Date | null;
  @Column({ name: "current_period_start", type: "timestamptz", nullable: true }) currentPeriodStart!: Date | null;
  @Column({ name: "current_period_end", type: "timestamptz", nullable: true }) currentPeriodEnd!: Date | null;
  @Column({ name: "cancel_at_period_end", type: "boolean", default: false }) cancelAtPeriodEnd!: boolean;
  @Column({ name: "canceled_at", type: "timestamptz", nullable: true }) canceledAt!: Date | null;
  @Column({ name: "ended_at", type: "timestamptz", nullable: true }) endedAt!: Date | null;
  /** After a failed payment. */
  @Column({ name: "grace_until", type: "timestamptz", nullable: true }) graceUntil!: Date | null;
  @Column({ name: "last_stripe_event_at", type: "timestamptz", nullable: true }) lastStripeEventAt!: Date | null;

  /** users.id of the customer who started checkout. */
  @Column({ name: "created_by", type: "uuid", nullable: true }) createdBy!: string | null;
  @Column({ type: "int", default: 1 }) version!: number;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
