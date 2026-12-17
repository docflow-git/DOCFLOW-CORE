import { ConflictException, UnprocessableEntityException } from "@nestjs/common";
import { firstRow } from "../../common/utils/db";
import { accessStatus, BEST_SUBSCRIPTION_ORDER, isLiveAccess } from "../access/access-status";
import { writeOutboxEvent } from "../outbox/outbox-writer";
import type { SubscriptionStatus } from "../subscriptions/subscription.entity";
import { memberEvents, type MemberState } from "./member-events";
import type { MemberRole, MemberStatus, SeatView } from "./members.dto";

/** Anything that runs SQL: a transaction's EntityManager, or a DataSource. */
export interface Queryable {
  query(sql: string, params?: unknown[]): Promise<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
}

/** Who made a change, for audit_log. */
export interface Actor {
  /** user = a customer (users.id); staff = Core Admin (Keycloak sub of the docflow-admin realm); service = a product backend (azp). */
  type: "user" | "staff" | "service" | "stripe" | "system";
  id: string;
  email?: string | null;
}

/** A row of organisation_members as the services use it. */
export interface MemberRow {
  id: string;
  org_id: string;
  user_id: string;
  role: MemberRole;
  status: MemberStatus;
  products: string[];
  version: number;
}

export const MEMBER_COLUMNS = `id, org_id, user_id, role, status, products, version`;

/**
 * Seat locks: one transaction-scoped advisory lock per (organisation, product), always taken in product-code order so two
 * requests that need the same products cannot deadlock. Take them BEFORE any row lock (FOR UPDATE) in the same transaction.
 */
export async function lockSeats(m: Queryable, orgId: string, products: string[]): Promise<void> {
  for (const p of [...new Set(products)].sort()) {
    await m.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [`seat:${orgId}:${p}`]);
  }
}

/** 422 UNKNOWN_PRODUCT for a code that is not a product, or a retired one. */
export async function assertKnownProducts(m: Queryable, products: string[]): Promise<void> {
  if (!products.length) return;
  const rows: { code: string }[] = await m.query(`SELECT code FROM products WHERE code = ANY($1::text[]) AND status <> 'retired'`, [products]);
  const missing = products.filter((p) => !rows.some((r) => r.code === p));
  if (missing.length) throw new UnprocessableEntityException({ message: `Unknown product(s): ${missing.join(", ")}`, code: "UNKNOWN_PRODUCT", products: missing });
}

/** The subscription that counts for (organisation, product), whether it is live, and its plan's seat limit (null = unlimited). */
export async function productSeatLimit(m: Queryable, orgId: string, product: string): Promise<{ live: boolean; limit: number | null }> {
  const [row] = (await m.query(
    `SELECT s.status, s.trial_end, p.seats_included
       FROM subscriptions s JOIN plans p ON p.id = s.plan_id
      WHERE s.org_id = $1 AND s.product_code = $2
      ORDER BY ${BEST_SUBSCRIPTION_ORDER} LIMIT 1`,
    [orgId, product],
  )) as { status: SubscriptionStatus; trial_end: Date | null; seats_included: number | null }[];
  const live = !!row && isLiveAccess(accessStatus(row.status, row.trial_end));
  return { live, limit: live ? row!.seats_included : null };
}

/** Seats in use for one product: active members with it + pending, unexpired invitations for it (optionally not counting one). */
export async function seatsUsed(m: Queryable, orgId: string, product: string, excludeInvitationId: string | null = null): Promise<number> {
  const [{ used }] = await m.query(
    `SELECT (SELECT count(*) FROM organisation_members
              WHERE org_id = $1 AND status = 'active' AND $2 = ANY(products))
          + (SELECT count(*) FROM organisation_invitations
              WHERE org_id = $1 AND status = 'pending' AND expires_at > now() AND $2 = ANY(products)
                AND ($3::uuid IS NULL OR id <> $3::uuid))::int AS used`,
    [orgId, product, excludeInvitationId],
  );
  return Number(used);
}

/**
 * One more seat is about to be taken in each of `products` (call lockSeats for them first, in the same transaction).
 *  - no live subscription to a product -> 409 PRODUCT_NOT_ACTIVE
 *  - used + 1 > plans.seats_included   -> 409 SEAT_LIMIT { product, limit, used }   (NULL limit = unlimited)
 */
export async function assertSeats(m: Queryable, orgId: string, products: string[], excludeInvitationId: string | null = null): Promise<void> {
  for (const product of [...new Set(products)].sort()) {
    const { live, limit } = await productSeatLimit(m, orgId, product);
    if (!live) {
      throw new ConflictException({ message: `The organisation has no active subscription to ${product}`, code: "PRODUCT_NOT_ACTIVE", product });
    }
    if (limit === null) continue;
    const used = await seatsUsed(m, orgId, product, excludeInvitationId);
    if (used + 1 > limit) {
      throw new ConflictException({ message: `All ${limit} seats for ${product} are taken`, code: "SEAT_LIMIT", product, limit, used });
    }
  }
}

/** 409 PRODUCT_NOT_ACTIVE unless the organisation has a live subscription to each product (no seat is taken). */
export async function assertLive(m: Queryable, orgId: string, products: string[]): Promise<void> {
  for (const product of [...new Set(products)].sort()) {
    if (!(await productSeatLimit(m, orgId, product)).live) {
      throw new ConflictException({ message: `The organisation has no active subscription to ${product}`, code: "PRODUCT_NOT_ACTIVE", product });
    }
  }
}

/** Seat use per product for GET members: every product with a subscription or in use by a member or invitation. */
export async function seatOverview(m: Queryable, orgId: string): Promise<SeatView[]> {
  const subs: { product_code: string; status: SubscriptionStatus; trial_end: Date | null; seats_included: number | null }[] = await m.query(
    `SELECT DISTINCT ON (s.product_code) s.product_code, s.status, s.trial_end, p.seats_included
       FROM subscriptions s JOIN plans p ON p.id = s.plan_id
      WHERE s.org_id = $1
      ORDER BY s.product_code, ${BEST_SUBSCRIPTION_ORDER}`,
    [orgId],
  );
  const usage: { product: string; used: number }[] = await m.query(
    `SELECT product, count(*)::int AS used FROM (
        SELECT unnest(products) AS product FROM organisation_members WHERE org_id = $1 AND status = 'active'
        UNION ALL
        SELECT unnest(products) FROM organisation_invitations WHERE org_id = $1 AND status = 'pending' AND expires_at > now()
     ) x GROUP BY product`,
    [orgId],
  );
  const products = [...new Set([...subs.map((s) => s.product_code), ...usage.map((u) => u.product)])].sort();
  return products.map((product) => {
    const s = subs.find((x) => x.product_code === product);
    const live = !!s && isLiveAccess(accessStatus(s.status, s.trial_end));
    return { product, live, limit: live ? s!.seats_included : null, used: usage.find((u) => u.product === product)?.used ?? 0 };
  });
}

export function audit(
  m: Queryable, actor: Actor, orgId: string, action: string, target: { type: "member" | "invitation"; id: string },
  changes: object, metadata: object, reason: string | null = null,
) {
  return m.query(
    `INSERT INTO audit_log (actor_type, actor_id, actor_email, org_id, action, target_type, target_id, changes, metadata, reason)
     VALUES ($1, $2, $3, $4::uuid, $5, $6, $7::text, $8::jsonb, $9::jsonb, $10)`,
    [actor.type, actor.id, actor.email ?? null, orgId, action, target.type, target.id, JSON.stringify(changes), JSON.stringify(metadata), reason],
  );
}

/** The person behind a staff token, as an audit actor. */
export const staffActor = (staff: { id: string; email?: string }): Actor => ({ type: "staff", id: staff.id, email: staff.email ?? null });

/**
 * After a membership row changed (`after` = the row as RETURNING gave it, with its new version): one outbox event per product
 * over old ∪ new products (see memberEvents). Payload: { org_id, user_id, email, keycloakSub, status, role, products, version,
 * productRoles }. keycloakSub = the person's Keycloak sub (null before their first sign-in), so products link their copy at once.
 * productRoles = the role codes chosen in that product (`productRoles[product]`), on member.added / member.updated when the
 * change came with them (an invitation from the product); otherwise null: Core does not know them, the product keeps its own.
 */
export async function writeMemberEvents(
  m: Queryable, before: MemberState | null, after: MemberRow, productRoles: Record<string, string[]> = {},
): Promise<number> {
  const events = memberEvents(before, after);
  if (!events.length) return 0;
  const [user] = (await m.query(`SELECT email, keycloak_sub FROM users WHERE id = $1`, [after.user_id])) as { email: string; keycloak_sub: string | null }[];
  for (const e of events) {
    await writeOutboxEvent(m, {
      eventType: e.type,
      aggregateType: "member",
      aggregateId: after.id,
      aggregateVersion: after.version,
      orgId: after.org_id,
      destination: e.product,
      payload: {
        org_id: after.org_id, user_id: after.user_id, email: user?.email ?? null, keycloakSub: user?.keycloak_sub ?? null, status: after.status, role: after.role,
        products: after.products, version: after.version,
        productRoles: e.type !== "member.removed" && productRoles[e.product] ? productRoles[e.product] : null,
      },
    });
  }
  return events.length;
}

/** A row from UPDATE/INSERT ... RETURNING, whichever shape TypeORM answered with. */
export const returned = (result: unknown) => firstRow<MemberRow>(result);

/**
 * A subscription of the organisation to `product` has just become live: the owner gets the product (member.added to that
 * product, audit member.product_added). No seat check: the owner always has a seat. Does nothing when the owner already has
 * it. Run inside the transaction that made the subscription live.
 */
export async function ownerGetsProduct(m: Queryable, orgId: string, product: string, actor: Actor): Promise<boolean> {
  await lockSeats(m, orgId, [product]);
  const before = firstRow<MemberRow>(
    await m.query(`SELECT ${MEMBER_COLUMNS} FROM organisation_members WHERE org_id = $1 AND role = 'owner' FOR UPDATE`, [orgId]),
  );
  if (!before || before.products.includes(product)) return false;
  const after = returned(
    await m.query(
      `UPDATE organisation_members SET products = array_append(products, $2) WHERE id = $1 RETURNING ${MEMBER_COLUMNS}`,
      [before.id, product],
    ),
  )!;
  await writeMemberEvents(m, before, after);
  await audit(m, actor, orgId, "member.product_added", { type: "member", id: after.user_id }, { products: [before.products, after.products] }, { product, reason: "subscription_live" });
  return true;
}
