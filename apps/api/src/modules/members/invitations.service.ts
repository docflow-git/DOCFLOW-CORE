import { ConflictException, ForbiddenException, GoneException, Inject, Injectable, Logger, NotFoundException } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { InjectDataSource } from "@nestjs/typeorm";
import { createHash, randomBytes } from "node:crypto";
import { DataSource } from "typeorm";
import { firstRow } from "../../common/utils/db";
import type { AuthUser } from "../auth/auth.types";
import type { MemberInvitationData } from "../mail/templates/member-invitation";
import { KeycloakAdminService } from "../staff/keycloak-admin.service";
import { CUSTOMER_KEYCLOAK, INVITE_ACTIONS, INVITE_LIFESPAN_SECONDS } from "../users/invite.service";
import { UsersService } from "../users/users.service";
import {
  type Actor, assertKnownProducts, assertSeats, audit, lockSeats, MEMBER_COLUMNS, type MemberRow, type Queryable, returned, writeMemberEvents,
} from "./member-store";
import membersConfig from "./members.config";
import type { InvitationStatus, InvitationView } from "./members.dto";
import { profileOf } from "./members.service";

interface InvitationRow {
  id: string;
  org_id: string;
  email: string;
  role: "admin" | "member";
  products: string[];
  status: InvitationStatus;
  expires_at: Date;
  invited_by: string;
  version: number;
  /** { product: [role codes] } chosen in the product (never validated by Core). */
  product_roles: Record<string, string[]>;
  /** The product the invitation came from (NULL: My DocFlow, deprecated). */
  source_product: string | null;
}

export type AccountState = "none" | "active" | "no_password";

const INV_COLUMNS = `id, org_id, email, role, products, status, expires_at, invited_by, version, product_roles, source_product`;
const VIEW = `
  i.id, i.email, i.role, i.products,
  CASE WHEN i.status = 'pending' AND i.expires_at <= now() THEN 'expired' ELSE i.status END AS status,
  i.expires_at AS "expiresAt", json_build_object('userId', i.invited_by, 'email', u.email) AS "invitedBy",
  i.created_at AS "createdAt",
  (SELECT max(e.created_at) FROM email_outbox e WHERE e.dedupe_key LIKE 'member_invitation:' || i.id || ':%') AS "lastSentAt",
  i.product_roles AS "productRoles", i.source_product AS "sourceProduct",
  i.version`;

/** A new invitation token: 32 random bytes (base64url, 43 characters). Only its SHA-256 is stored. */
export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token, "utf8").digest();

const invitationNotFound = () => new NotFoundException({ message: "Invitation not found", code: "INVITATION_NOT_FOUND" });
const gone = (status: InvitationStatus) =>
  new GoneException({
    message: status === "accepted" ? "This invitation was already used" : status === "revoked" ? "This invitation was cancelled" : "This invitation has expired. Ask for a new one.",
    code: `INVITATION_${status.toUpperCase()}`,
  });
const suspended = () => new ConflictException({ message: "This organisation is suspended", code: "ORG_SUSPENDED" });

@Injectable()
export class InvitationsService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly users: UsersService,
    @Inject(membersConfig.KEY) private readonly cfg: ConfigType<typeof membersConfig>,
    /** The docflow (customer) realm: does the invited person have an account, and a password? */
    @Inject(CUSTOMER_KEYCLOAK) private readonly kc: KeycloakAdminService,
  ) {}

  private readonly log = new Logger("Invitations");

  /**
   * Whether the invited email already has a DocFlow (Keycloak) account: "none" (register), "active" (sign in) or "no_password"
   * (created earlier, e.g. by an old invite, but the password was never set). null when Keycloak cannot be asked right now:
   * the page then offers sign-in, whose page also links to registration.
   */
  private async accountState(email: string): Promise<AccountState | null> {
    try {
      const user = await this.kc.findByEmail(email);
      if (!user) return "none";
      return (await this.kc.hasPassword(user.id)) ? "active" : "no_password";
    } catch (e) {
      this.log.warn(`Could not read the account state for an invitation: ${e instanceof Error ? e.message : e}`);
      return null;
    }
  }

  /** A pending invitation whose link has not expired, by token; 404 / 410 otherwise. */
  private async openInvitation(token: string): Promise<InvitationRow> {
    const [inv] = (await this.ds.query(`SELECT ${INV_COLUMNS} FROM organisation_invitations WHERE token_hash = $1`, [hashToken(token)])) as InvitationRow[];
    if (!inv) throw invitationNotFound();
    if (inv.status !== "pending") throw gone(inv.status);
    if (new Date(inv.expires_at) <= new Date()) throw gone("expired");
    return inv;
  }

  /**
   * POST /v1/invitations/set-password { token } (public, rate-limited per IP): for an invited account that exists in Keycloak but
   * has no password yet, Keycloak emails a link to set one (the same action email as before: UPDATE_PASSWORD, 72 hours). The link
   * leads back to My DocFlow /invite/accept. 409 ACCOUNT_NOT_FOUND (register instead) or ACCOUNT_HAS_PASSWORD (sign in instead).
   */
  async sendSetPasswordEmail(token: string): Promise<{ sent: true }> {
    const inv = await this.openInvitation(token);
    const user = await this.kc.findByEmail(inv.email);
    if (!user) throw new ConflictException({ message: "There is no DocFlow account for this email yet. Create one instead.", code: "ACCOUNT_NOT_FOUND" });
    if (await this.kc.hasPassword(user.id)) throw new ConflictException({ message: "This account already has a password. Sign in instead.", code: "ACCOUNT_HAS_PASSWORD" });
    await this.kc.executeActionsEmail(user.id, {
      actions: INVITE_ACTIONS, clientId: this.cfg.myDocflowClientId, redirectUri: `${this.cfg.myDocflowUrl}/invite/accept`, lifespanSeconds: INVITE_LIFESPAN_SECONDS,
    });
    await audit(this.ds, { type: "system", id: "invite-page" }, inv.org_id, "member.password_link_sent", { type: "invitation", id: inv.id }, {}, { email: inv.email });
    return { sent: true };
  }

  /**
   * POST /v1/internal/organisations/:id/invitations { email, invitedByUserId, product, productRoles } (a product's backend).
   * The product is the calling service's (403 otherwise, checked by the controller). `invitedByUserId` must be an active member
   * of the organisation with that product (403 INVITER_NOT_MEMBER). Then:
   *  - already an active member WITH the product -> nothing changes: { outcome: "already_member" }
   *  - an active member WITHOUT it -> the product is added under the seat check, no email; the inviting product gets
   *    member.added with productRoles (other products of theirs get member.updated): { outcome: "added", member }
   *  - a deactivated member -> 409 MEMBER_DEACTIVATED (the owner or an admin reactivates them)
   *  - anyone else (also a removed member) -> an invitation as from My DocFlow (seat check, email; org role "member"), with
   *    product_roles and source_product; nothing is emitted until it is accepted: { outcome: "invited", invitation }
   * Core does not validate the role codes: it stores them and forwards them.
   */
  async inviteFromProduct(
    orgId: string,
    dto: { email: string; invitedByUserId: string; product: string; productRoles: string[] },
  ): Promise<{ outcome: "already_member" } | { outcome: "added"; member: MemberRow } | { outcome: "invited"; invitation: InvitationView }> {
    return pendingRace(() =>
      this.ds.transaction(async (m) => {
        const org = await this.activeOrg(m, orgId);
        await assertKnownProducts(m, [dto.product]);
        const inviter = await this.productMember(m, orgId, dto.invitedByUserId, dto.product);
        const roles = { [dto.product]: dto.productRoles };

        const [existing] = (await m.query(
          `SELECT m.id, m.status, m.products FROM organisation_members m JOIN users u ON u.id = m.user_id
            WHERE m.org_id = $1 AND u.email = $2 AND u.status <> 'deleted' AND m.status <> 'removed'`,
          [orgId, dto.email],
        )) as { id: string; status: string; products: string[] }[];
        if (existing?.status === "deactivated") {
          throw new ConflictException({ message: "This person is a deactivated member. The owner or an admin can reactivate them.", code: "MEMBER_DEACTIVATED" });
        }
        if (existing) {
          if (existing.products.includes(dto.product)) return { outcome: "already_member" as const };
          await lockSeats(m, orgId, [dto.product]);
          const before = firstRow<MemberRow>(await m.query(`SELECT ${MEMBER_COLUMNS} FROM organisation_members WHERE id = $1 FOR UPDATE`, [existing.id]))!;
          if (before.products.includes(dto.product)) return { outcome: "already_member" as const };
          await assertSeats(m, orgId, [dto.product]);
          const after = returned(
            await m.query(`UPDATE organisation_members SET products = array_append(products, $2) WHERE id = $1 RETURNING ${MEMBER_COLUMNS}`, [before.id, dto.product]),
          )!;
          await writeMemberEvents(m, before, after, roles);
          await audit(m, { type: "user", id: inviter.id, email: inviter.email }, orgId, "member.updated", { type: "member", id: after.user_id },
            { products: [before.products, after.products] }, { via: dto.product, productRoles: roles });
          return { outcome: "added" as const, member: after };
        }

        const inv = await this.createIn(m, orgId, { email: dto.email, role: "member", products: [dto.product], productRoles: roles, sourceProduct: dto.product }, inviter, org.name);
        return { outcome: "invited" as const, invitation: await this.view(m, inv.id) };
      }),
    );
  }

  /** GET /v1/internal/organisations/:id/invitations: the product's pending (and expired, still resendable) invitations. */
  async listForProduct(orgId: string, product: string): Promise<InvitationView[]> {
    return this.ds.query(
      `SELECT ${VIEW} FROM organisation_invitations i LEFT JOIN users u ON u.id = i.invited_by
        WHERE i.org_id = $1 AND i.status = 'pending' AND $2 = ANY(i.products) ORDER BY i.created_at DESC, i.id LIMIT 500`,
      [orgId, product],
    );
  }

  /** POST /v1/internal/organisations/:id/invitations/:invId/resend { byUserId }: an invitation for the calling product. */
  async resendForProduct(orgId: string, invId: string, product: string, byUserId: string): Promise<InvitationView> {
    return this.ds.transaction(async (m) => {
      const org = await this.activeOrg(m, orgId);
      const by = await this.productMember(m, orgId, byUserId, product);
      const seen = await this.invitation(m, orgId, invId, false);
      if (!seen.products.includes(product)) throw invitationNotFound();
      return this.resendIn(m, orgId, seen, { type: "user", id: by.id, email: by.email }, { orgName: org.name, inviterName: nameOf(by) });
    });
  }

  /** POST /v1/internal/organisations/:id/invitations/:invId/revoke { byUserId }: an invitation for the calling product. */
  async revokeForProduct(orgId: string, invId: string, product: string, byUserId: string): Promise<void> {
    await this.ds.transaction(async (m) => {
      const [org] = await m.query(`SELECT 1 FROM organisations WHERE id = $1`, [orgId]);
      if (!org) throw orgNotFound();
      const by = await this.productMember(m, orgId, byUserId, product);
      const inv = await this.invitation(m, orgId, invId, true);
      if (!inv.products.includes(product)) throw invitationNotFound();
      await this.revokeIn(m, inv, { type: "user", id: by.id, email: by.email });
    });
  }

  /** The person acting in the product: an active member of the organisation with that product, else 403 INVITER_NOT_MEMBER. */
  private async productMember(m: Queryable, orgId: string, userId: string, product: string) {
    const [row] = (await m.query(
      `SELECT u.id, u.email, u.first_name AS "firstName", u.last_name AS "lastName"
         FROM organisation_members m JOIN users u ON u.id = m.user_id
        WHERE m.org_id = $1 AND m.user_id = $2 AND m.status = 'active' AND $3 = ANY(m.products) AND u.status = 'active'`,
      [orgId, userId, product],
    )) as { id: string; email: string; firstName: string | null; lastName: string | null }[];
    if (!row) throw new ForbiddenException({ message: "The inviting person is not an active member of this organisation with this product", code: "INVITER_NOT_MEMBER" });
    return row;
  }

  /**
   * Creates a pending invitation and queues its email, under the seat locks: an expired one for the same email is marked expired
   * first (so inviting again works), a pending one is 409 INVITATION_PENDING, the seats are checked (409 SEAT_LIMIT /
   * PRODUCT_NOT_ACTIVE). Audit member.invited by the inviter.
   */
  private async createIn(
    m: Queryable, orgId: string,
    dto: { email: string; role: "admin" | "member"; products: string[]; productRoles: Record<string, string[]>; sourceProduct: string | null },
    inviter: { id: string; email: string; firstName: string | null; lastName: string | null }, orgName: string,
  ): Promise<InvitationRow> {
    await lockSeats(m, orgId, dto.products);
    await m.query(
      `UPDATE organisation_invitations SET status = 'expired' WHERE org_id = $1 AND email = $2 AND status = 'pending' AND expires_at <= now()`,
      [orgId, dto.email],
    );
    const [pending] = await m.query(`SELECT id FROM organisation_invitations WHERE org_id = $1 AND email = $2 AND status = 'pending'`, [orgId, dto.email]);
    if (pending) throw pendingExists(pending.id);
    await assertSeats(m, orgId, dto.products);

    const token = newToken();
    const [inv] = (await m.query(
      `INSERT INTO organisation_invitations (org_id, email, role, products, token_hash, invited_by, expires_at, product_roles, source_product)
       VALUES ($1, $2, $3, $4::text[], $5, $6, now() + make_interval(days => $7::int), $8::jsonb, $9) RETURNING ${INV_COLUMNS}`,
      [orgId, dto.email, dto.role, dto.products, hashToken(token), inviter.id, this.cfg.inviteTtlDays, JSON.stringify(dto.productRoles), dto.sourceProduct],
    )) as InvitationRow[];
    await this.queueEmail(m, inv!, token, orgName, nameOf(inviter));
    await audit(m, { type: "user", id: inviter.id, email: inviter.email }, orgId, "member.invited", { type: "invitation", id: inv!.id }, {},
      { email: inv!.email, role: inv!.role, products: inv!.products, ...(dto.sourceProduct ? { via: dto.sourceProduct, productRoles: dto.productRoles } : {}) });
    return inv!;
  }

  /** Invitations of an organisation, without any caller check (Core Admin: the staff guard has checked the caller). */
  async listOf(orgId: string, status: InvitationStatus | "all" | "open" = "pending"): Promise<InvitationView[]> {
    const where = {
      pending: `i.status = 'pending' AND i.expires_at > now()`,
      expired: `(i.status = 'expired' OR (i.status = 'pending' AND i.expires_at <= now()))`,
      accepted: `i.status = 'accepted'`,
      revoked: `i.status = 'revoked'`,
      all: `true`,
      /** Still waiting: pending, and expired (a product can resend those). */
      open: `i.status IN ('pending','expired')`,
    }[status];
    return this.ds.query(
      `SELECT ${VIEW} FROM organisation_invitations i LEFT JOIN users u ON u.id = i.invited_by
        WHERE i.org_id = $1 AND ${where} ORDER BY i.created_at DESC, i.id LIMIT 500`,
      [orgId],
    );
  }

  /**
   * POST /v1/admin/organisations/:id/invitations/:invId/resend (Core Admin, platform_admin). Same as the owner's resend (new
   * token and expiry, seat check, email); the email still names the person who invited. actor_type 'staff' in the audit log.
   */
  async resendByStaff(staff: Actor, orgId: string, invId: string): Promise<InvitationView> {
    return this.ds.transaction(async (m) => {
      const org = await this.activeOrg(m, orgId);
      const seen = await this.invitation(m, orgId, invId, false);
      const [inviter] = await m.query(`SELECT first_name AS "firstName", last_name AS "lastName", email FROM users WHERE id = $1`, [seen.invited_by]);
      return this.resendIn(m, orgId, seen, staff, { orgName: org.name, inviterName: inviter ? nameOf(inviter) : "DocFlow" });
    });
  }

  private async resendIn(m: Queryable, orgId: string, seen: InvitationRow, actor: Actor, email: { orgName: string; inviterName: string }): Promise<InvitationView> {
    await lockSeats(m, orgId, seen.products);
    const inv = await this.invitation(m, orgId, seen.id, true);
    if (inv.status !== "pending") throw notPending(inv.status);
    await assertSeats(m, orgId, inv.products, inv.id);

    const token = newToken();
    const updated = firstRow<InvitationRow>(
      await m.query(
        `UPDATE organisation_invitations SET token_hash = $2, expires_at = now() + make_interval(days => $3::int)
          WHERE id = $1 RETURNING ${INV_COLUMNS}`,
        [inv.id, hashToken(token), this.cfg.inviteTtlDays],
      ),
    )!;
    await this.queueEmail(m, updated, token, email.orgName, email.inviterName);
    await audit(m, actor, orgId, "member.invitation_resent", { type: "invitation", id: inv.id }, { expiresAt: [inv.expires_at, updated.expires_at] }, { email: inv.email });
    return this.view(m, inv.id);
  }

  /** DELETE /v1/admin/organisations/:id/invitations/:invId (Core Admin, platform_admin): revoked_by_staff = the staff member. */
  async revokeByStaff(staff: Actor, orgId: string, invId: string): Promise<void> {
    await this.ds.transaction(async (m) => {
      const [org] = await m.query(`SELECT 1 FROM organisations WHERE id = $1`, [orgId]);
      if (!org) throw orgNotFound();
      await this.revokeIn(m, await this.invitation(m, orgId, invId, true), staff);
    });
  }

  private async revokeIn(m: Queryable, inv: InvitationRow, actor: Actor): Promise<void> {
    if (inv.status !== "pending") throw notPending(inv.status);
    await m.query(
      `UPDATE organisation_invitations SET status = 'revoked', revoked_at = now(), revoked_by = $2, revoked_by_staff = $3 WHERE id = $1`,
      [inv.id, actor.type === "user" ? actor.id : null, actor.type === "user" ? null : actor.id],
    );
    await audit(m, actor, inv.org_id, "member.invitation_revoked", { type: "invitation", id: inv.id }, { status: ["pending", "revoked"] }, { email: inv.email });
  }

  /** The organisation, which must exist (404) and be active (409 ORG_SUSPENDED): a staff resend sends an email for it. */
  private async activeOrg(m: Queryable, orgId: string): Promise<{ name: string }> {
    const [org] = await m.query(`SELECT name, status FROM organisations WHERE id = $1`, [orgId]);
    if (!org || org.status === "closed") throw orgNotFound();
    if (org.status !== "active") throw suspended();
    return org;
  }

  /**
   * POST /v1/invitations/lookup { token } (public, rate-limited per IP): what the invitation page shows before the person
   * signs in. 404 INVITATION_NOT_FOUND for an unknown token or a closed organisation.
   */
  async lookup(token: string) {
    const [row] = await this.ds.query(
      `SELECT i.email, i.role, i.status, i.expires_at, i.product_roles, o.id AS org_id, o.name AS org_name, o.status AS org_status,
              (SELECT json_build_object('code', p.code, 'name', p.name) FROM products p WHERE p.code = i.source_product) AS source,
              NULLIF(btrim(concat_ws(' ', u.first_name, u.last_name)), '') AS inviter_name,
              (SELECT json_agg(json_build_object('code', p.code, 'name', p.name) ORDER BY p.name) FROM products p WHERE p.code = ANY(i.products)) AS products
         FROM organisation_invitations i
         JOIN organisations o ON o.id = i.org_id
         LEFT JOIN users u ON u.id = i.invited_by
        WHERE i.token_hash = $1`,
      [hashToken(token)],
    );
    if (!row || row.org_status === "closed") throw invitationNotFound();
    const status: InvitationStatus = row.status === "pending" && new Date(row.expires_at) <= new Date() ? "expired" : row.status;
    const view = {
      organisation: { id: row.org_id, name: row.org_name },
      invitedBy: { name: row.inviter_name },
      email: row.email,
      role: row.role,
      products: row.products ?? [],
      status,
      expiresAt: row.expires_at,
      /** The product the invitation came from (null: My DocFlow). */
      product: row.source ?? null,
    };
    // Account state and roles only for an invitation that can still be accepted: never for used, revoked or expired ones.
    if (status !== "pending") return view;
    return { ...view, productRoles: (row.product_roles ?? {}) as Record<string, string[]>, accountState: await this.accountState(row.email) };
  }

  /**
   * POST /v1/invitations/accept { token }, signed in with the docflow realm. The signed-in email must be verified and the same as
   * the invitation's (403 EMAIL_NOT_VERIFIED / INVITATION_EMAIL_MISMATCH). Used, cancelled or expired: 410 INVITATION_<STATUS>
   * (an expired one is marked expired first). Creates the Core user row if needed, then, in one transaction under the seat locks:
   *  - no membership yet      -> new active member with the invitation's role and products
   *  - removed or deactivated -> active again, with the invitation's role and products
   *  - already active         -> the invitation's products are added; the role stays
   * Seat check for the products the person gains (409 PRODUCT_NOT_ACTIVE / SEAT_LIMIT), the invitation itself not counted.
   */
  async accept(auth: AuthUser, token: string) {
    if (auth.realm !== "customer" || !auth.email) throw new ForbiddenException("Sign in with your DocFlow account to accept an invitation");
    const hash = hashToken(token);
    const [found] = (await this.ds.query(`SELECT ${INV_COLUMNS} FROM organisation_invitations WHERE token_hash = $1`, [hash])) as InvitationRow[];
    if (!found) throw invitationNotFound();
    if (found.status !== "pending") throw gone(found.status);
    if (new Date(found.expires_at) <= new Date()) {
      await this.ds.query(`UPDATE organisation_invitations SET status = 'expired' WHERE id = $1 AND status = 'pending'`, [found.id]);
      throw gone("expired");
    }
    if (auth.emailVerified !== true) throw new ForbiddenException({ message: "Verify your email address first", code: "EMAIL_NOT_VERIFIED" });
    if (auth.email.trim().toLowerCase() !== found.email.toLowerCase()) {
      throw new ForbiddenException({ message: "This invitation is for another email address. Sign in with that address.", code: "INVITATION_EMAIL_MISMATCH" });
    }
    const me = await profileOf(this.users, auth);

    return this.ds.transaction(async (m) => {
      const [org] = await m.query(`SELECT name, status FROM organisations WHERE id = $1`, [found.org_id]);
      if (!org || org.status === "closed") throw invitationNotFound();
      if (org.status !== "active") throw suspended();

      await lockSeats(m, found.org_id, found.products);
      const inv = firstRow<InvitationRow>(await m.query(`SELECT ${INV_COLUMNS} FROM organisation_invitations WHERE id = $1 FOR UPDATE`, [found.id]))!;
      if (inv.status !== "pending") throw gone(inv.status);
      if (new Date(inv.expires_at) <= new Date()) throw gone("expired");

      const before = firstRow<MemberRow>(
        await m.query(`SELECT ${MEMBER_COLUMNS} FROM organisation_members WHERE org_id = $1 AND user_id = $2 FOR UPDATE`, [inv.org_id, me.id]),
      );
      const active = before?.status === "active";
      const products = active ? [...new Set([...before!.products, ...inv.products])].sort() : inv.products;
      await assertSeats(m, inv.org_id, active ? inv.products.filter((p) => !before!.products.includes(p)) : inv.products, inv.id);

      const after = before
        ? returned(
            await m.query(
              `UPDATE organisation_members
                  SET status = 'active', role = $2, products = $3::text[], removed_at = NULL, deactivated_at = NULL,
                      joined_at = CASE WHEN status = 'removed' THEN now() ELSE joined_at END,
                      invited_by = CASE WHEN status = 'active' THEN invited_by ELSE $4 END
                WHERE id = $1 RETURNING ${MEMBER_COLUMNS}`,
              [before.id, active ? before.role : inv.role, products, inv.invited_by],
            ),
          )!
        : ((await m.query(
            `INSERT INTO organisation_members (org_id, user_id, role, status, products, invited_by)
             VALUES ($1, $2, $3, 'active', $4::text[], $5) RETURNING ${MEMBER_COLUMNS}`,
            [inv.org_id, me.id, inv.role, products, inv.invited_by],
          )) as MemberRow[])[0]!;

      await m.query(
        `UPDATE organisation_invitations SET status = 'accepted', accepted_at = now(), accepted_by_user_id = $2 WHERE id = $1`,
        [inv.id, me.id],
      );
      await writeMemberEvents(m, before ?? null, after, inv.product_roles);
      await audit(m, actorOf(me), inv.org_id, "member.joined", { type: "member", id: me.id },
        before ? { status: [before.status, after.status], role: [before.role, after.role], products: [before.products, after.products] } : { status: [null, "active"] },
        { invitationId: inv.id, role: after.role, products: after.products });

      // Where to send the person next: the product the invitation came from (null: My DocFlow).
      const [product] = inv.source_product
        ? ((await m.query(`SELECT code, name, app_url AS "appUrl" FROM products WHERE code = $1`, [inv.source_product])) as { code: string; name: string; appUrl: string }[])
        : [];
      return { organisation: { id: inv.org_id, name: org.name }, role: after.role, status: after.status, products: after.products, product: product ?? null };
    });
  }

  private async invitation(m: Queryable, orgId: string, invId: string, lock: boolean): Promise<InvitationRow> {
    const row = firstRow<InvitationRow>(
      await m.query(`SELECT ${INV_COLUMNS} FROM organisation_invitations WHERE id = $1 AND org_id = $2${lock ? " FOR UPDATE" : ""}`, [invId, orgId]),
    );
    if (!row) throw invitationNotFound();
    return row;
  }

  private async view(m: Queryable, id: string): Promise<InvitationView> {
    const [v] = await m.query(`SELECT ${VIEW} FROM organisation_invitations i LEFT JOIN users u ON u.id = i.invited_by WHERE i.id = $1`, [id]);
    return v;
  }

  /** The invitation email, through email_outbox (one per token: a resend is a new row). The link carries the token in the fragment. */
  private async queueEmail(m: Queryable, inv: InvitationRow, token: string, organisationName: string, inviterName: string) {
    const names: { name: string }[] = await m.query(`SELECT name FROM products WHERE code = ANY($1::text[]) ORDER BY name`, [inv.products]);
    const data: MemberInvitationData = {
      organisationName,
      inviterName,
      inviteeEmail: inv.email,
      role: inv.role,
      productNames: names.map((n) => n.name),
      acceptUrl: `${this.cfg.myDocflowUrl}/invite/accept#token=${token}`,
      expiresAt: new Date(inv.expires_at).toISOString(),
    };
    await m.query(
      `INSERT INTO email_outbox (dedupe_key, kind, to_email, org_id, payload) VALUES ($1, 'member_invitation', $2, $3, $4::jsonb)`,
      [`member_invitation:${inv.id}:${inv.version}`, inv.email, inv.org_id, JSON.stringify(data)],
    );
  }
}

const actorOf = (me: { id: string; email: string }): Actor => ({ type: "user", id: me.id, email: me.email });
/** Two invitations for the same email at the same moment: the unique index answers for the second one. */
async function pendingRace<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if ((e as { constraint?: string }).constraint === "uq_oi_pending") throw pendingExists(null);
    throw e;
  }
}
const nameOf = (u: { firstName: string | null; lastName: string | null; email: string }) => [u.firstName, u.lastName].filter(Boolean).join(" ") || u.email;
const orgNotFound = () => new NotFoundException({ message: "Organisation not found", code: "ORG_NOT_FOUND" });
const pendingExists = (invitationId: string | null) =>
  new ConflictException({ message: "This person already has a pending invitation. Resend it instead.", code: "INVITATION_PENDING", invitationId });
const notPending = (status: InvitationStatus) => new ConflictException({ message: `This invitation is ${status}`, code: "INVITATION_NOT_PENDING", status });
