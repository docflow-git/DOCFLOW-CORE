import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, UpdateDateColumn } from "typeorm";

export type PlanStatus = "draft" | "active" | "archived" | "discarded";
export type BillingInterval = "month" | "year";

@Entity({ name: "plans" })
export class Plan {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "product_code", type: "text" }) productCode!: string;
  @Column({ type: "text" }) code!: string;
  @Column({ type: "text" }) name!: string;
  @Column({ type: "text", nullable: true }) description!: string | null;
  /** numeric(12,2) as a decimal string ("200.00"). Never a JS number: money must not go through floating point. */
  @Column({ name: "price_amount", type: "numeric", precision: 12, scale: 2 }) priceAmount!: string;
  @Column({ type: "char", length: 3, default: "AED" }) currency!: string;
  @Column({ name: "billing_interval", type: "text" }) billingInterval!: BillingInterval;
  @Column({ name: "interval_count", type: "int", default: 1 }) intervalCount!: number;
  @Column({ name: "vat_inclusive", type: "boolean", default: false }) vatInclusive!: boolean;
  @Column({ name: "trial_days", type: "int", nullable: true }) trialDays!: number | null;
  @Column({ type: "jsonb", default: {} }) features!: Record<string, number | boolean>;
  /** Seat limit: how many users the organisation may have in the product. NULL = unlimited. Column seats_included; "maxUsers" in the API. */
  @Column({ name: "seats_included", type: "int", nullable: true }) maxUsers!: number | null;
  @Column({ type: "text", default: "draft" }) status!: PlanStatus;
  @Column({ name: "is_public", type: "boolean", default: true }) isPublic!: boolean;
  @Column({ name: "sort_order", type: "int", default: 100 }) sortOrder!: number;
  @Column({ name: "plan_family_code", type: "text" }) planFamilyCode!: string;
  @Column({ name: "is_preorder", type: "boolean", default: false }) isPreorder!: boolean;
  @Column({ name: "replaces_plan_id", type: "uuid", nullable: true }) replacesPlanId!: string | null;
  @Column({ type: "int", default: 1 }) version!: number;
  /** Keycloak sub of the staff member (text, no FK: staff are not in `users`). */
  @Column({ name: "created_by", type: "text", nullable: true }) createdBy!: string | null;
  @CreateDateColumn({ name: "created_at", type: "timestamptz" }) createdAt!: Date;
  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" }) updatedAt!: Date;
}
