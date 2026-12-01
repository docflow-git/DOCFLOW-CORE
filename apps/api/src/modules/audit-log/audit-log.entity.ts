import { Column, Entity, PrimaryGeneratedColumn } from "typeorm";

export const ACTOR_TYPES = ["user", "staff", "stripe", "service", "system"] as const;
export const TARGET_TYPES = ["organisation", "subscription", "plan", "product", "user", "email"] as const;
export type ActorType = (typeof ACTOR_TYPES)[number];
export type TargetType = (typeof TARGET_TYPES)[number];

/**
 * One line of history: who did what to what. Append-only: the database refuses UPDATE, DELETE and TRUNCATE on this table
 * (a trigger), so this entity is only ever read.
 */
@Entity({ name: "audit_log" })
export class AuditLog {
  @PrimaryGeneratedColumn("uuid") id!: string;
  @Column({ name: "occurred_at", type: "timestamptz" }) occurredAt!: Date;

  @Column({ name: "actor_type", type: "text" }) actorType!: ActorType;
  /** Text, not a foreign key: it can be a user, a staff member, a Stripe event id or a service. */
  @Column({ name: "actor_id", type: "text" }) actorId!: string;
  @Column({ name: "actor_email", type: "citext", nullable: true }) actorEmail!: string | null;
  @Column({ name: "actor_ip", type: "inet", nullable: true }) actorIp!: string | null;
  @Column({ name: "user_agent", type: "text", nullable: true }) userAgent!: string | null;
  @Column({ name: "request_id", type: "text", nullable: true }) requestId!: string | null;

  /** e.g. "subscription.canceled", "plan.published" */
  @Column({ type: "text" }) action!: string;
  @Column({ name: "org_id", type: "uuid", nullable: true }) orgId!: string | null;
  @Column({ name: "target_type", type: "text" }) targetType!: TargetType;
  @Column({ name: "target_id", type: "text" }) targetId!: string;

  @Column({ type: "text", nullable: true }) reason!: string | null;
  /** {"status": ["active", "canceled"]}: field -> [before, after] */
  @Column({ type: "jsonb", default: {} }) changes!: Record<string, unknown>;
  @Column({ type: "jsonb", default: {} }) metadata!: Record<string, unknown>;
}
