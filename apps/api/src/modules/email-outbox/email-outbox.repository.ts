import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { firstRow } from "../../common/utils/db";
import type { EmailOutboxFilter, EmailStatus } from "./email-outbox.dto";

export interface EmailOutboxRow {
  id: string; kind: string; toEmail: string; orgId: string | null; orgName: string | null; orgCode: string | null;
  subscriptionId: string | null; status: "pending" | "sent" | "dead"; attempts: number; maxAttempts: number;
  nextAttemptAt: Date; lastError: string | null; messageId: string | null; createdAt: Date; sentAt: Date | null;
  payload: Record<string, unknown>;
}

const SELECT = `
  e.id, e.kind, e.to_email AS "toEmail", e.org_id AS "orgId", o.name AS "orgName", o.public_code AS "orgCode",
  e.subscription_id AS "subscriptionId", e.status, e.attempts, e.max_attempts AS "maxAttempts",
  e.next_attempt_at AS "nextAttemptAt", e.last_error AS "lastError", e.message_id AS "messageId",
  e.created_at AS "createdAt", e.sent_at AS "sentAt", e.payload`;
const FROM = `FROM email_outbox e LEFT JOIN organisations o ON o.id = e.org_id`;
const TZ = "Asia/Dubai";

/** The table says "dead", the admin says "failed". */
export const toDbStatus = (s: EmailStatus) => (s === "failed" ? "dead" : s);

/** WHERE clause + parameters. Every value is a bound parameter; search text is escaped so it is never a pattern. */
export function buildWhere(f: EmailOutboxFilter): { sql: string; params: unknown[] } {
  const where: string[] = [];
  const params: unknown[] = [];
  const bind = (v: unknown) => `$${params.push(v)}`;
  if (f.status) where.push(`e.status = ${bind(toDbStatus(f.status))}`);
  if (f.kind) where.push(`e.kind = ${bind(f.kind)}`);
  if (f.orgId) where.push(`e.org_id = ${bind(f.orgId)}::uuid`);
  if (f.from) where.push(`e.created_at >= (${bind(f.from)}::date::timestamp AT TIME ZONE '${TZ}')`);
  if (f.to) where.push(`e.created_at < ((${bind(f.to)}::date + 1)::timestamp AT TIME ZONE '${TZ}')`);
  if (f.q) {
    const p = bind(`%${f.q.replace(/[\\%_]/g, "\\$&")}%`);
    where.push(`(e.to_email ILIKE ${p} OR o.name ILIKE ${p} OR o.public_code ILIKE ${p})`);
  }
  return { sql: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

/** All database access for the email outbox page. */
@Injectable()
export class EmailOutboxRepository {
  constructor(private readonly ds: DataSource) {}

  async findPage(filter: EmailOutboxFilter, limit: number, offset: number): Promise<{ rows: EmailOutboxRow[]; total: number }> {
    const { sql: where, params } = buildWhere(filter);
    const [{ total }] = await this.ds.query(`SELECT count(*)::int AS total ${FROM} ${where}`, params);
    const rows: EmailOutboxRow[] = await this.ds.query(
      `SELECT ${SELECT} ${FROM} ${where} ORDER BY e.created_at DESC, e.seq DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );
    return { rows, total };
  }

  async findOne(id: string): Promise<EmailOutboxRow | undefined> {
    const rows: EmailOutboxRow[] = await this.ds.query(`SELECT ${SELECT} ${FROM} WHERE e.id = $1`, [id]);
    return rows[0];
  }

  async distinctKinds(): Promise<string[]> {
    const rows: { kind: string }[] = await this.ds.query(`SELECT DISTINCT kind FROM email_outbox ORDER BY kind`);
    return rows.map((r) => r.kind);
  }

  /**
   * Puts a failed ('dead') email back in the queue, with a fresh set of tries, and writes the audit line, in one transaction.
   * Returns the row as it was BEFORE (so the audit line can say what changed), or undefined when it was not failed.
   */
  async resend(id: string, actor: { id: string; email?: string }): Promise<{ attempts: number; lastError: string | null; kind: string; toEmail: string; orgId: string | null } | undefined> {
    return this.ds.transaction(async (m) => {
      // Lock the row first: two admins clicking Resend together must not queue it twice.
      const before = firstRow<{ attempts: number; last_error: string | null; kind: string; to_email: string; org_id: string | null; status: string }>(
        await m.query(`SELECT attempts, last_error, kind, to_email, org_id, status FROM email_outbox WHERE id = $1 FOR UPDATE`, [id]),
      );
      if (!before || before.status !== "dead") return undefined;
      await m.query(`UPDATE email_outbox SET status='pending', attempts=0, next_attempt_at=now(), locked_until=NULL WHERE id=$1`, [id]);
      await m.query(
        `INSERT INTO audit_log (actor_type, actor_id, actor_email, action, org_id, target_type, target_id, changes, metadata)
         VALUES ('staff', $1, $2, 'email.resent', $3, 'email', $4, $5::jsonb, $6::jsonb)`,
        [
          actor.id, actor.email ?? null, before.org_id, id,
          JSON.stringify({ status: ["failed", "pending"], attempts: [before.attempts, 0] }),
          JSON.stringify({ kind: before.kind, to: before.to_email, previousError: before.last_error }),
        ],
      );
      return { attempts: before.attempts, lastError: before.last_error, kind: before.kind, toEmail: before.to_email, orgId: before.org_id };
    });
  }
}
