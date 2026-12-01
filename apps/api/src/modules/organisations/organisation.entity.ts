import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export const ORGANISATION_STATUSES = ["active", "suspended", "closed"] as const;
export type OrganisationStatus = (typeof ORGANISATION_STATUSES)[number];

/** A company on DocFlow. Never hard-deleted: closing sets status 'closed'. Only the columns the admin API reads are mapped. */
@Entity({ name: "organisations" })
export class Organisation {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "public_code", type: "text" }) publicCode!: string;
  @Column({ type: "text" }) name!: string;
  @Column({ name: "legal_name", type: "text", nullable: true }) legalName!: string | null;
  @Column({ type: "text", nullable: true }) industry!: string | null;
  @Column({ type: "text", nullable: true }) website!: string | null;
  @Column({ type: "char", length: 2 }) country!: string;
  @Column({ type: "text", nullable: true }) phone!: string | null;
  @Column({ type: "text", nullable: true }) trn!: string | null;
  @Column({ name: "trn_verified", type: "boolean" }) trnVerified!: boolean;
  @Column({ name: "owner_user_id", type: "uuid" }) ownerUserId!: string;
  @Column({ name: "billing_email", type: "citext" }) billingEmail!: string;
  @Column({ name: "stripe_customer_id", type: "text", nullable: true }) stripeCustomerId!: string | null;
  @Column({ name: "signup_source", type: "text" }) signupSource!: string;
  @Column({ type: "text" }) status!: OrganisationStatus;
  @Column({ name: "suspended_reason", type: "text", nullable: true }) suspendedReason!: string | null;
  @Column({ name: "suspended_at", type: "timestamptz", nullable: true }) suspendedAt!: Date | null;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
