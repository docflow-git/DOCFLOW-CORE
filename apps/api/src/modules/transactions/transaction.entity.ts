import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

/** paid = collected. failed = Stripe could not collect. open = issued, not paid yet. void = cancelled before payment. (No refunds in DocFlow.) */
export const TRANSACTION_STATUSES = ["paid", "failed", "open", "void"] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

/** One Stripe subscription invoice: the money side of a subscription. */
@Entity({ name: "transactions" })
export class Transaction {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "stripe_invoice_id", type: "text" }) stripeInvoiceId!: string;
  @Column({ name: "invoice_number", type: "text", nullable: true }) invoiceNumber!: string | null;

  @Column({ name: "org_id", type: "uuid" }) orgId!: string;
  @Column({ name: "subscription_id", type: "uuid", nullable: true }) subscriptionId!: string | null;
  @Column({ name: "stripe_subscription_id", type: "text", nullable: true }) stripeSubscriptionId!: string | null;
  @Column({ name: "product_code", type: "text" }) productCode!: string;
  @Column({ name: "plan_name", type: "text" }) planName!: string;

  @Column({ type: "text" }) status!: TransactionStatus;
  @Column({ name: "billing_reason", type: "text", nullable: true }) billingReason!: string | null;
  @Column({ type: "char", length: 3 }) currency!: string;
  /** numeric(12,2) as decimal strings ("99.00"). Never a JS number. */
  @Column({ name: "amount_due", type: "numeric", precision: 12, scale: 2 }) amountDue!: string;
  @Column({ name: "amount_paid", type: "numeric", precision: 12, scale: 2 }) amountPaid!: string;
  @Column({ name: "tax_amount", type: "numeric", precision: 12, scale: 2 }) taxAmount!: string;
  @Column({ name: "attempt_count", type: "int", default: 0 }) attemptCount!: number;
  @Column({ name: "failure_reason", type: "text", nullable: true }) failureReason!: string | null;

  @Column({ name: "period_start", type: "timestamptz", nullable: true }) periodStart!: Date | null;
  @Column({ name: "period_end", type: "timestamptz", nullable: true }) periodEnd!: Date | null;
  @Column({ name: "issued_at", type: "timestamptz" }) issuedAt!: Date;
  @Column({ name: "paid_at", type: "timestamptz", nullable: true }) paidAt!: Date | null;

  @Column({ name: "hosted_invoice_url", type: "text", nullable: true }) hostedInvoiceUrl!: string | null;
  @Column({ name: "invoice_pdf_url", type: "text", nullable: true }) invoicePdfUrl!: string | null;
  /** Stripe's receipt page for the card payment. Only paid invoices have one. */
  @Column({ name: "receipt_url", type: "text", nullable: true }) receiptUrl!: string | null;

  /** Time of the Stripe event that wrote this row: an older event never overwrites a newer one. */
  @Column({ name: "last_event_at", type: "timestamptz" }) lastEventAt!: Date;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
