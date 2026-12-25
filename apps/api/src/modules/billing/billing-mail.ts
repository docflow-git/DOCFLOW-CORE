import type { DataSource, EntityManager } from "typeorm";
import type { BillingNoticeData } from "../mail/templates/billing-notice";

/** Queues a billing email inside the caller's transaction. One email per dedupeKey, however often an event is replayed. */
export async function queueNotice(m: EntityManager | DataSource, o: { dedupeKey: string; to: string; orgId?: string | null; subscriptionId?: string | null; notice: BillingNoticeData }): Promise<boolean> {
  const rows = await m.query(
    `INSERT INTO email_outbox (dedupe_key, kind, to_email, org_id, subscription_id, payload)
     VALUES ($1, 'billing_notice', $2, $3, $4, $5::jsonb) ON CONFLICT (dedupe_key) DO NOTHING RETURNING id`,
    [o.dedupeKey, o.to, o.orgId ?? null, o.subscriptionId ?? null, JSON.stringify(o.notice)],
  );
  return rows.length > 0;
}

/** A page of My DocFlow for email buttons (MY_DOCFLOW_URL). The email shows the button only for an https address. */
export const myDocflowLink = (path = "/") => `${(process.env.MY_DOCFLOW_URL ?? "http://localhost:3003").replace(/\/+$/, "")}${path}`;

/** The owner's email for an organisation: the owner account if there is one, else the billing email. */
export async function ownerEmail(m: EntityManager | DataSource, orgId: string): Promise<{ to: string; name: string }> {
  const [r] = await m.query(
    `SELECT COALESCE(u.email, o.billing_email) AS email, COALESCE(NULLIF(btrim(concat_ws(' ', u.first_name, u.last_name)), ''), o.name) AS name
       FROM organisations o LEFT JOIN users u ON u.id = o.owner_user_id WHERE o.id = $1`, [orgId]);
  return { to: r.email, name: r.name };
}
