import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { firstRow } from "../../common/utils/db";
import type { AuthUser } from "../auth/auth.types";
import { UsersService } from "../users/users.service";
import { assertMayManage } from "./member-rules";
import {
  type Actor, assertKnownProducts, assertLive, assertSeats, audit, lockSeats, MEMBER_COLUMNS, type MemberRow, type Queryable, returned, seatOverview, writeMemberEvents,
} from "./member-store";
import type { MemberRole, MemberStatus, MemberView, SeatView } from "./members.dto";

/** The caller's place in the organisation, checked on every /v1/organisations/:id/members|invitations call. */
export interface OrgCaller {
  userId: string;
  email: string;
  orgId: string;
  orgName: string;
  orgStatus: "active" | "suspended";
  role: MemberRole;
}

const notFound = () => new NotFoundException({ message: "Organisation not found", code: "ORG_NOT_FOUND" });
const memberNotFound = () => new NotFoundException({ message: "Member not found", code: "MEMBER_NOT_FOUND" });

/** The signed-in customer's Core profile (created on first use from the token). */
export async function profileOf(users: UsersService, auth: AuthUser) {
  const profile = await users.syncFromToken(auth);
  if (!profile) throw new ForbiddenException("Only customer accounts can manage members");
  return profile;
}

/**
 * The caller must be an ACTIVE owner or admin of the organisation:
 *  - unknown or closed organisation, or not an active member -> 404 ORG_NOT_FOUND (the organisation's existence is not revealed)
 *  - active plain member                                     -> 403 NOT_ORG_ADMIN, unless `allowMember` (read-only routes)
 */
export async function authorizeCaller(q: Queryable, orgId: string, user: { id: string; email: string }, opts: { allowMember?: boolean } = {}): Promise<OrgCaller> {
  const [row] = (await q.query(
    `SELECT o.name, o.status AS org_status, m.role, m.status
       FROM organisations o
       LEFT JOIN organisation_members m ON m.org_id = o.id AND m.user_id = $2
      WHERE o.id = $1`,
    [orgId, user.id],
  )) as { name: string; org_status: string; role: MemberRole | null; status: MemberStatus | null }[];
  if (!row || row.org_status === "closed" || row.status !== "active") throw notFound();
  if (row.role === "member" && !opts.allowMember) throw new ForbiddenException({ message: "Only the owner and admins can manage members", code: "NOT_ORG_ADMIN" });
  return { userId: user.id, email: user.email, orgId, orgName: row.name, orgStatus: row.org_status as OrgCaller["orgStatus"], role: row.role as MemberRole };
}

@Injectable()
export class MembersService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly users: UsersService,
  ) {}

  /**
   * GET /v1/organisations/:id/members: members (removed ones only with ?status=removed) and seat use per product, plus the
   * caller's role (the controller adds the pending invitations for owners and admins). Read-only, so every active member may
   * call it (plain members too); every change stays owner/admin.
   */
  async list(auth: AuthUser, orgId: string, status?: MemberStatus): Promise<{ members: MemberView[]; seats: SeatView[]; callerRole: MemberRole }> {
    const me = await profileOf(this.users, auth);
    const caller = await authorizeCaller(this.ds, orgId, me, { allowMember: true });
    return { ...(await this.listOf(orgId, status)), callerRole: caller.role };
  }

  /** Members and seats of an organisation, without any caller check (Core Admin: the staff guard has checked the caller). */
  async listOf(orgId: string, status?: MemberStatus): Promise<{ members: MemberView[]; seats: SeatView[] }> {
    const members: MemberView[] = await this.ds.query(
      `SELECT m.user_id AS "userId", u.email, u.first_name AS "firstName", u.last_name AS "lastName", m.role, m.status,
              m.role = 'owner' AS "isOwner", m.products, m.joined_at AS "joinedAt", m.version
         FROM organisation_members m JOIN users u ON u.id = m.user_id
        WHERE m.org_id = $1 AND ($2::text IS NULL AND m.status <> 'removed' OR m.status = $2)
        ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.joined_at, m.id`,
      [orgId, status ?? null],
    );
    return { members, seats: await seatOverview(this.ds, orgId) };
  }

  /**
   * PATCH /v1/organisations/:id/members/:userId { version, status?, products? } (no role change: owner and member only).
   * Seat check (409 PRODUCT_NOT_ACTIVE / SEAT_LIMIT) for products the person gains while active, and for all of them when
   * they are reactivated. A stale version is 409 VERSION_CONFLICT. Lock order: seat locks, then the member row.
   */
  async update(
    auth: AuthUser, orgId: string, userId: string,
    dto: { version: number; status?: "active" | "deactivated"; products?: string[] },
  ): Promise<MemberView> {
    const me = await profileOf(this.users, auth);
    return this.ds.transaction(async (m) => {
      const caller = await authorizeCaller(m, orgId, me);
      const seen = await this.member(m, orgId, userId, false);
      assertMayManage(caller, { userId: seen.user_id, role: seen.role }, { status: dto.status, products: dto.products });
      if (dto.products) await assertKnownProducts(m, dto.products);

      const plan = (row: MemberRow) => {
        const status = dto.status ?? (row.status as "active" | "deactivated");
        const products = dto.products ?? row.products;
        const gained = products.filter((p) => !row.products.includes(p));
        // Seats are taken only while active: a reactivation needs a seat in every product, an active member one in each new one.
        const needSeat = status === "active" ? (row.status === "active" ? gained : products) : [];
        return { status, products, gained, needSeat };
      };
      const first = plan(seen);
      await lockSeats(m, orgId, [...first.needSeat, ...first.gained]);

      const row = await this.member(m, orgId, userId, true);
      if (row.version !== dto.version) {
        throw new ConflictException({ message: "This member was changed by someone else. Reload and try again.", code: "VERSION_CONFLICT", version: row.version });
      }
      const p = plan(row);
      await assertSeats(m, orgId, p.needSeat);
      // A deactivated member takes no seat, but can only be given a product the organisation has (seat checked on reactivation).
      await assertLive(m, orgId, p.gained.filter((x) => !p.needSeat.includes(x)));

      const after = returned(
        await m.query(
          `UPDATE organisation_members
              SET status = $2, products = $3::text[],
                  deactivated_at = CASE WHEN $2 = 'deactivated' THEN COALESCE(deactivated_at, now()) END
            WHERE id = $1 RETURNING ${MEMBER_COLUMNS}`,
          [row.id, p.status, p.products],
        ),
      )!;
      await writeMemberEvents(m, row, after);
      await audit(m, { type: "user", id: me.id, email: me.email }, orgId, "member.updated", { type: "member", id: row.user_id }, diff(row, after), {});
      return this.view(m, orgId, after.user_id);
    });
  }

  /** DELETE /v1/organisations/:id/members/:userId: status removed (the row stays; inviting them again brings it back). */
  async remove(auth: AuthUser, orgId: string, userId: string): Promise<void> {
    const me = await profileOf(this.users, auth);
    await this.ds.transaction(async (m) => {
      const caller = await authorizeCaller(m, orgId, me);
      const row = await this.member(m, orgId, userId, true);
      assertMayManage(caller, { userId: row.user_id, role: row.role }, { remove: true });
      await this.removeRow(m, row, { type: "user", id: me.id, email: me.email });
    });
  }

  /**
   * DELETE /v1/admin/organisations/:id/members/:userId { reason } (Core Admin, platform_admin). Same removal, events and audit
   * as the owner's, with actor_type 'staff' and the reason. The owner is never removed (409 OWNER_IMMUTABLE).
   */
  async removeByStaff(staff: Actor, orgId: string, userId: string, reason: string): Promise<void> {
    await this.ds.transaction(async (m) => {
      const [org] = await m.query(`SELECT 1 FROM organisations WHERE id = $1`, [orgId]);
      if (!org) throw notFound();
      const row = await this.member(m, orgId, userId, true);
      if (row.role === "owner") throw new ConflictException({ message: "The owner cannot be removed", code: "OWNER_IMMUTABLE" });
      await this.removeRow(m, row, staff, reason);
    });
  }

  /**
   * DELETE /v1/internal/organisations/:id/members/:userId/products/:product (a product's backend): the person loses that product
   * (their seat is freed) and stays a member of the organisation. 404 MEMBER_NOT_FOUND / PRODUCT_NOT_ASSIGNED; the owner never
   * loses a product this way (409 OWNER_IMMUTABLE). Events over old ∪ new products (memberEvents). Audit member.updated.
   */
  async removeProduct(actor: Actor, orgId: string, userId: string, product: string): Promise<MemberRow> {
    return this.ds.transaction(async (m) => {
      const [org] = await m.query(`SELECT 1 FROM organisations WHERE id = $1`, [orgId]);
      if (!org) throw notFound();
      const row = await this.member(m, orgId, userId, true);
      if (row.role === "owner") throw new ConflictException({ message: "The owner keeps every product of the organisation", code: "OWNER_IMMUTABLE" });
      if (!row.products.includes(product)) {
        throw new NotFoundException({ message: "This member does not have this product", code: "PRODUCT_NOT_ASSIGNED" });
      }
      const after = returned(
        await m.query(`UPDATE organisation_members SET products = array_remove(products, $2) WHERE id = $1 RETURNING ${MEMBER_COLUMNS}`, [row.id, product]),
      )!;
      await writeMemberEvents(m, row, after);
      await audit(m, actor, orgId, "member.updated", { type: "member", id: row.user_id }, { products: [row.products, after.products] }, { via: product, removedProduct: product });
      return after;
    });
  }

  private async removeRow(m: Queryable, row: MemberRow, actor: Actor, reason: string | null = null): Promise<void> {
    const after = returned(
      await m.query(
        `UPDATE organisation_members SET status = 'removed', removed_at = now(), deactivated_at = NULL
          WHERE id = $1 RETURNING ${MEMBER_COLUMNS}`,
        [row.id],
      ),
    )!;
    await writeMemberEvents(m, row, after);
    await audit(m, actor, row.org_id, "member.removed", { type: "member", id: row.user_id }, { status: [row.status, "removed"] }, { products: row.products }, reason);
  }

  /** The member row (not removed), optionally locked. 404 MEMBER_NOT_FOUND otherwise. */
  private async member(m: Queryable, orgId: string, userId: string, lock: boolean): Promise<MemberRow> {
    const row = firstRow<MemberRow>(
      await m.query(
        `SELECT ${MEMBER_COLUMNS} FROM organisation_members WHERE org_id = $1 AND user_id = $2 AND status <> 'removed'${lock ? " FOR UPDATE" : ""}`,
        [orgId, userId],
      ),
    );
    if (!row) throw memberNotFound();
    return row;
  }

  private async view(m: Queryable, orgId: string, userId: string): Promise<MemberView> {
    const [v] = await m.query(
      `SELECT m.user_id AS "userId", u.email, u.first_name AS "firstName", u.last_name AS "lastName", m.role, m.status,
              m.role = 'owner' AS "isOwner", m.products, m.joined_at AS "joinedAt", m.version
         FROM organisation_members m JOIN users u ON u.id = m.user_id WHERE m.org_id = $1 AND m.user_id = $2`,
      [orgId, userId],
    );
    return v;
  }
}

/** { field: [before, after] } for the fields that changed. */
export function diff(before: MemberRow, after: MemberRow): Record<string, [unknown, unknown]> {
  const out: Record<string, [unknown, unknown]> = {};
  if (before.status !== after.status) out.status = [before.status, after.status];
  if (before.role !== after.role) out.role = [before.role, after.role];
  if (before.products.join(",") !== after.products.join(",")) out.products = [before.products, after.products];
  return out;
}
