import { ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository } from "typeorm";
import type { AuthUser } from "../auth/auth.types";
import { KeycloakAdminService, type KcUser } from "./keycloak-admin.service";
import { StaffInvitation, type StaffRole } from "./staff-invitation.entity";
import { STAFF_ROLES } from "./staff.dto";

export interface StaffMemberView {
  id: string;
  email: string;
  name: string | null;
  role: StaffRole;
  status: "active" | "invited";
  invitedBy: { id: string; name: string | null; email: string | null } | null;
  invitedAt: string | null;
  lastSentAt: string | null;
  sendCount: number;
  createdAt: string | null;
}

const isPending = (u: KcUser) => (u.requiredActions ?? []).includes("UPDATE_PASSWORD");
const fullName = (u: KcUser) => [u.firstName, u.lastName].filter(Boolean).join(" ") || null;

@Injectable()
export class StaffService {
  constructor(
    private readonly kc: KeycloakAdminService,
    private readonly ds: DataSource,
    @InjectRepository(StaffInvitation) private readonly invitations: Repository<StaffInvitation>,
  ) {}

  /** Everyone with an admin role, plus who invited them and whether they finished setting up. */
  async list(): Promise<StaffMemberView[]> {
    const byId = new Map<string, { user: KcUser; role: StaffRole }>();
    for (const role of STAFF_ROLES) {
      for (const user of await this.kc.usersWithRole(role)) if (!byId.has(user.id)) byId.set(user.id, { user, role });
    }
    const ids = [...byId.keys()];
    const invs = ids.length ? await this.invitations.find({ where: { keycloakUserId: In(ids) }, order: { invitedAt: "DESC" } }) : [];
    const latest = new Map<string, StaffInvitation>();
    for (const inv of invs) if (!latest.has(inv.keycloakUserId)) latest.set(inv.keycloakUserId, inv);

    // The invitee finished setting up their account -> mark the invitation accepted.
    for (const inv of latest.values()) {
      const u = byId.get(inv.keycloakUserId)?.user;
      if (inv.status === "pending" && u && !isPending(u)) {
        inv.status = "accepted";
        inv.acceptedAt = new Date();
        await this.invitations.update(inv.id, { status: "accepted", acceptedAt: inv.acceptedAt });
      }
    }

    return [...byId.values()]
      .map(({ user, role }): StaffMemberView => {
        const inv = latest.get(user.id);
        return {
          id: user.id,
          email: user.email ?? user.username ?? "",
          name: fullName(user),
          role,
          status: inv?.status === "pending" ? "invited" : "active",
          invitedBy: inv ? { id: inv.invitedById, name: inv.invitedByName, email: inv.invitedByEmail } : null,
          invitedAt: inv?.invitedAt.toISOString() ?? null,
          lastSentAt: inv?.lastSentAt.toISOString() ?? null,
          sendCount: inv?.sendCount ?? 0,
          createdAt: user.createdTimestamp ? new Date(user.createdTimestamp).toISOString() : null,
        };
      })
      .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  }

  async invite(actor: AuthUser, input: { email: string; role: StaffRole }): Promise<StaffMemberView> {
    if (await this.kc.findByEmail(input.email)) {
      throw new ConflictException({ message: "This person already has an admin account or a pending invitation", code: "STAFF_EXISTS" });
    }
    const userId = await this.kc.createStaffUser(input.email);
    let saved: StaffInvitation;
    try {
      await this.kc.assignRole(userId, input.role);
      await this.kc.sendInviteEmail(userId);
      saved = await this.invitations.save(
        this.invitations.create({
          email: input.email,
          role: input.role,
          keycloakUserId: userId,
          invitedById: actor.id,
          invitedByEmail: actor.email ?? null,
          invitedByName: [actor.firstName, actor.lastName].filter(Boolean).join(" ") || null,
        }),
      );
    } catch (e) {
      await this.kc.deleteUser(userId).catch(() => undefined); // do not leave a half-created account behind
      throw e;
    }
    await this.audit(actor, "staff.invited", userId, { role: [null, input.role] }, { email: input.email });
    return {
      id: userId,
      email: input.email,
      name: null,
      role: input.role,
      status: "invited",
      invitedBy: { id: actor.id, name: saved.invitedByName, email: saved.invitedByEmail },
      invitedAt: saved.invitedAt.toISOString(),
      lastSentAt: saved.lastSentAt.toISOString(),
      sendCount: saved.sendCount,
      createdAt: saved.invitedAt.toISOString(),
    };
  }

  async resend(actor: AuthUser, userId: string): Promise<{ sentAt: string }> {
    const inv = await this.invitations.findOne({ where: { keycloakUserId: userId, status: "pending" } });
    if (!inv) throw new NotFoundException("No pending invitation for this person");
    await this.kc.sendInviteEmail(userId);
    const now = new Date();
    await this.invitations.update(inv.id, { lastSentAt: now, sendCount: inv.sendCount + 1 });
    await this.audit(actor, "staff.resent", userId, {}, { email: inv.email });
    return { sentAt: now.toISOString() };
  }

  /**
   * Resets a staff member's MFA: removes their TOTP credentials, adds CONFIGURE_TOTP (they set up a new authenticator at
   * their next login) and ends their sessions. Only for people who hold a staff role (never the core-admin-api service
   * account or any other realm user), never on yourself. Recorded as staff.mfa_reset with the reason.
   */
  async resetMfa(actor: AuthUser, userId: string, reason: string): Promise<{ removedCredentials: number; sessionsEnded: true }> {
    if (userId === actor.id) {
      throw new ForbiddenException({ message: "You cannot reset your own MFA. Ask another platform admin.", code: "MFA_RESET_SELF" });
    }
    const user = await this.kc.getUser(userId);
    const roles = user ? await this.kc.realmRoles(userId) : [];
    if (!user || !roles.some((r) => (STAFF_ROLES as readonly string[]).includes(r))) throw new NotFoundException("Staff member not found");

    const removedCredentials = await this.kc.removeOtpCredentials(userId);
    await this.kc.addRequiredAction(userId, "CONFIGURE_TOTP");
    await this.kc.logoutUser(userId);
    await this.audit(actor, "staff.mfa_reset", userId, {}, { email: user.email ?? null, reason, removedCredentials });
    return { removedCredentials, sessionsEnded: true };
  }

  /** Revokes a pending invitation or removes an active staff member (deletes their admin login). */
  async remove(actor: AuthUser, userId: string): Promise<void> {
    if (userId === actor.id) throw new ForbiddenException("You cannot remove yourself");
    const user = await this.kc.getUser(userId);
    if (!user) throw new NotFoundException("Staff member not found");
    const admins = await this.kc.usersWithRole("platform_admin");
    if (admins.length === 1 && admins[0]!.id === userId) throw new ConflictException("You cannot remove the last platform admin");

    await this.kc.deleteUser(userId);
    const pending = await this.invitations.findOne({ where: { keycloakUserId: userId, status: "pending" } });
    if (pending) await this.invitations.update(pending.id, { status: "revoked", revokedAt: new Date() });
    await this.audit(actor, pending ? "staff.revoked" : "staff.removed", userId, {}, { email: user.email ?? null });
  }

  private audit(actor: AuthUser, action: string, targetId: string, changes: object, metadata: object) {
    return this.ds.query(
      `INSERT INTO audit_log (actor_type, actor_id, actor_email, action, target_type, target_id, changes, metadata)
       VALUES ('staff', $1, $2, $3, 'user', $4, $5::jsonb, $6::jsonb)`,
      [actor.id, actor.email ?? null, action, targetId, JSON.stringify(changes), JSON.stringify(metadata)],
    );
  }
}
