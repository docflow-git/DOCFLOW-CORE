import { ConflictException, Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { QueryFailedError, Repository } from "typeorm";
import type { AuthUser } from "../auth/auth.types";
import { User } from "./user.entity";

/** last_login_at is refreshed at most this often, so a busy client does not write to the DB on every request. */
const LOGIN_TOUCH_MS = 5 * 60_000;

const clean = (v?: string) => {
  const s = v?.trim();
  return s ? s.slice(0, 80) : null;
};
const isUnique = (e: unknown) => e instanceof QueryFailedError && (e.driverError as { code?: string }).code === "23505";

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly repo: Repository<User>) {}

  /**
   * The `users` table is for CUSTOMERS ONLY (docflow realm). A docflow-admin (staff) token never creates or updates a row.
   * Just-in-time sync of the local profile from a customer-realm token (called from GET /v1/me).
   *  - matched by keycloak_sub only
   *  - missing  -> created (locale taken from the token, default 'en')
   *  - existing -> email, email_verified, first/last name refreshed; locale is never overwritten (the user owns it)
   *  - last_login_at is only written when it is older than 5 minutes; an unchanged profile causes no write at all
   * Returns null for tokens that are not a customer with an email (e.g. service accounts).
   */
  async syncFromToken(auth: AuthUser): Promise<User | null> {
    if (auth.realm !== "customer" || !auth.email) return null;
    const email = auth.email.trim().toLowerCase();
    const emailVerified = auth.emailVerified === true;
    const firstName = clean(auth.firstName);
    const lastName = clean(auth.lastName);

    let row = await this.repo.findOne({ where: { keycloakSub: auth.id } });

    if (!row) {
      await this.repo
        .createQueryBuilder()
        .insert()
        .values({ keycloakSub: auth.id, email, emailVerified, firstName, lastName, locale: auth.locale === "ar" ? "ar" : "en", lastLoginAt: () => "now()" })
        .orIgnore() // a parallel first request may have created it already
        .execute();
      row = await this.repo.findOne({ where: { keycloakSub: auth.id } });
      // Still missing: the insert was ignored because ANOTHER account already uses this email.
      if (!row) throw new ConflictException({ message: "This email is already used by another DocFlow account", code: "EMAIL_IN_USE" });
      return row;
    }

    const patch: Partial<User> = {};
    if (row.email.toLowerCase() !== email) patch.email = email;
    if (row.emailVerified !== emailVerified) patch.emailVerified = emailVerified;
    if (row.firstName !== firstName) patch.firstName = firstName;
    if (row.lastName !== lastName) patch.lastName = lastName;
    if (!row.lastLoginAt || Date.now() - row.lastLoginAt.getTime() > LOGIN_TOUCH_MS) patch.lastLoginAt = new Date();
    if (!Object.keys(patch).length) return row;

    try {
      await this.repo.update({ id: row.id }, patch);
    } catch (e) {
      if (isUnique(e)) throw new ConflictException({ message: "This email is already used by another DocFlow account", code: "EMAIL_IN_USE" });
      throw e;
    }
    return { ...row, ...patch } as User;
  }

  /**
   * For GET /v1/me: whether the user owns at least one organisation that is not closed (My Dashboard is for owners only),
   * and their default organisation, which reads as null once it is closed or no longer theirs. One query.
   */
  async ownerSummary(userId: string): Promise<{ isOwner: boolean; defaultOrganisationId: string | null }> {
    const [row] = await this.repo.query(
      `SELECT EXISTS (SELECT 1 FROM organisations o WHERE o.owner_user_id = u.id AND o.status <> 'closed') AS "isOwner",
              (SELECT o.id FROM organisations o
                WHERE o.id = u.default_organisation_id AND o.owner_user_id = u.id AND o.status <> 'closed') AS "defaultOrganisationId"
         FROM users u WHERE u.id = $1`,
      [userId],
    );
    return { isOwner: row?.isOwner === true, defaultOrganisationId: row?.defaultOrganisationId ?? null };
  }
}
