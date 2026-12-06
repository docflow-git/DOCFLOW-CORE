import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import type { AuditLogFilter } from "./audit-log.dto";
import { AuditLog } from "./audit-log.entity";

/** One audit line joined with the organisation's name. */
export interface AuditLogRow extends AuditLog {
  orgName: string | null;
  orgCode: string | null;
}

const SELECT = `
  a.id, a.occurred_at AS "occurredAt", a.actor_type AS "actorType", a.actor_id AS "actorId", a.actor_email AS "actorEmail",
  host(a.actor_ip) AS "actorIp", a.user_agent AS "userAgent", a.request_id AS "requestId",
  a.action, a.org_id AS "orgId", a.target_type AS "targetType", a.target_id AS "targetId", a.reason, a.changes, a.metadata,
  o.name AS "orgName", o.public_code AS "orgCode"`;

const FROM = `FROM audit_log a LEFT JOIN organisations o ON o.id = a.org_id`;

const TZ = "Asia/Dubai";

/** WHERE clause + parameters. Every value is a bound parameter; search text is escaped so it is never a pattern. */
export function buildWhere(f: AuditLogFilter): { sql: string; params: unknown[] } {
  const where: string[] = [];
  const params: unknown[] = [];
  const bind = (v: unknown) => `$${params.push(v)}`;
  const like = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;

  if (f.action) {
    // "plan." is a prefix, "plan.published" is exact
    where.push(f.action.endsWith(".") ? `a.action LIKE ${bind(`${f.action.replace(/[\\%_]/g, "\\$&")}%`)}` : `a.action = ${bind(f.action)}`);
  }
  if (f.actorType) where.push(`a.actor_type = ${bind(f.actorType)}`);
  if (f.targetType) where.push(`a.target_type = ${bind(f.targetType)}`);
  if (f.orgId) where.push(`a.org_id = ${bind(f.orgId)}::uuid`);
  if (f.from) where.push(`a.occurred_at >= (${bind(f.from)}::date::timestamp AT TIME ZONE '${TZ}')`);
  if (f.to) where.push(`a.occurred_at < ((${bind(f.to)}::date + 1)::timestamp AT TIME ZONE '${TZ}')`);
  if (f.q) {
    const p = bind(like(f.q));
    where.push(`(a.action ILIKE ${p} OR a.actor_email ILIKE ${p} OR a.actor_id ILIKE ${p} OR a.target_id ILIKE ${p} OR a.reason ILIKE ${p} OR o.name ILIKE ${p})`);
  }
  return { sql: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

/** All database access for the audit log. Reads only: rows are written by the code that does the audited thing. */
@Injectable()
export class AuditLogRepository {
  constructor(@InjectRepository(AuditLog) private readonly repo: Repository<AuditLog>) {}

  async findPage(filter: AuditLogFilter, limit: number, offset: number): Promise<{ rows: AuditLogRow[]; total: number }> {
    const { sql: where, params } = buildWhere(filter);
    const [{ total }] = await this.repo.query(`SELECT count(*)::int AS total ${FROM} ${where}`, params);
    const rows: AuditLogRow[] = await this.repo.query(
      `SELECT ${SELECT} ${FROM} ${where} ORDER BY a.occurred_at DESC, a.seq DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );
    return { rows, total };
  }

  /** Every action that appears in the log, for the filter box. */
  async distinctActions(): Promise<string[]> {
    const rows: { action: string }[] = await this.repo.query(`SELECT DISTINCT action FROM audit_log ORDER BY action`);
    return rows.map((r) => r.action);
  }
}
