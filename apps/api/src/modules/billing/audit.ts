import type { DataSource, EntityManager } from "typeorm";
import type { AuthUser } from "../auth/auth.types";

type Q = EntityManager | DataSource;
export type AuditTarget = "coupon" | "campaign" | "order" | "proforma" | "wallet" | "reward_program" | "extra" | "settings" | "transaction" | "exception" | "subscription" | "plan" | "organisation";

/** One audit_log row for a staff action: who, what, on which object, with the before/after values. */
export function auditStaff(q: Q, actor: AuthUser, action: string, targetType: AuditTarget, targetId: string, o: { changes?: object; metadata?: object; reason?: string | null; orgId?: string | null } = {}) {
  return q.query(
    `INSERT INTO audit_log (actor_type, actor_id, actor_email, org_id, action, target_type, target_id, changes, metadata, reason)
     VALUES ('staff', $1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9)`,
    [actor.id, actor.email ?? null, o.orgId ?? null, action, targetType, targetId, JSON.stringify(o.changes ?? {}), JSON.stringify(o.metadata ?? {}), o.reason?.trim().slice(0, 500) || null],
  );
}

/** An automatic or customer action. `actorType` 'user' needs the user's id; 'system' / 'stripe' use a job or event id. */
export function auditAuto(q: Q, actorType: "user" | "system" | "stripe", actorId: string, action: string, targetType: AuditTarget, targetId: string, o: { changes?: object; metadata?: object; orgId?: string | null } = {}) {
  return q.query(
    `INSERT INTO audit_log (actor_type, actor_id, org_id, action, target_type, target_id, changes, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb)`,
    [actorType, actorId, o.orgId ?? null, action, targetType, targetId, JSON.stringify(o.changes ?? {}), JSON.stringify(o.metadata ?? {})],
  );
}
