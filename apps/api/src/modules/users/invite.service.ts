import { ConflictException, ForbiddenException, Inject, Injectable, Logger, UnprocessableEntityException } from "@nestjs/common";
import { DataSource, QueryFailedError } from "typeorm";
import { KeycloakAdminService, type KcUser } from "../staff/keycloak-admin.service";
import type { AuthUser } from "../auth/auth.types";
import type { InviteUserDto, InviteUserResult } from "./invite.dto";

export const CUSTOMER_KEYCLOAK = Symbol("CUSTOMER_KEYCLOAK");

/**
 * What the person must do from the emailed link: set a password only. The email is verified with the 6-digit code that
 * Keycloak asks for on the first sign-in (required action VERIFY_EMAIL_OTP, infra/keycloak/extensions/email-otp), the
 * same as for everyone else. VERIFY_EMAIL is not sent: the realm's link-based verification is off.
 */
export const INVITE_ACTIONS = ["UPDATE_PASSWORD"];
/** How long the emailed link works: 72 hours. */
export const INVITE_LIFESPAN_SECONDS = 72 * 3600;

interface CallingProduct { code: string; appUrl: string; keycloakClientId: string | null }

/**
 * True when `redirect` is the product's own address or a page under it. Compared as URLs, not as text: a plain
 * "starts with" check would accept https://crm.docflow.ae.evil.com when app_url is https://crm.docflow.ae.
 */
export function isInsideAppUrl(redirect: string, appUrl: string): boolean {
  try {
    const r = new URL(redirect);
    const a = new URL(appUrl);
    if (!/^https?:$/.test(r.protocol) || r.origin !== a.origin || r.username || r.password) return false;
    const base = a.pathname.replace(/\/+$/, ""); // "" for the site root
    return r.pathname === base || r.pathname.startsWith(`${base}/`);
  } catch {
    return false;
  }
}

const isUnique = (e: unknown) => e instanceof QueryFailedError && (e.driverError as { code?: string }).code === "23505";

/**
 * @deprecated Keycloak must not create accounts on behalf of products. Kept, with an unchanged contract, only because the
 * CRM still depends on it; KYB and new products use the token-link flow instead (the product emails its own invite link;
 * the person signs in or registers through Keycloak with login_hint and lands on /invite/accept). See CORE-GUIDE.md.
 * Keycloak deletes accounts created here that never set a password 72 hours after creation (the link lifespan).
 */
@Injectable()
export class InviteService {
  private readonly log = new Logger("InviteUser");

  constructor(
    private readonly ds: DataSource,
    @Inject(CUSTOMER_KEYCLOAK) private readonly kc: KeycloakAdminService,
  ) {}

  /** The product whose backend is calling: matched by the token's azp = products.api_client_id. */
  private async callingProduct(caller: AuthUser): Promise<CallingProduct> {
    const [p] = await this.ds.query(
      `SELECT code, app_url AS "appUrl", keycloak_client_id AS "keycloakClientId" FROM products WHERE api_client_id = $1 AND status <> 'retired'`,
      [caller.azp ?? ""],
    );
    if (!p) throw new ForbiddenException("This client may not invite users");
    return p;
  }

  async invite(caller: AuthUser, dto: InviteUserDto): Promise<InviteUserResult> {
    const product = await this.callingProduct(caller);
    if (!isInsideAppUrl(dto.redirectUri, product.appUrl)) throw new UnprocessableEntityException("redirectUri must be inside the product's app URL");
    if (!product.keycloakClientId) throw new UnprocessableEntityException("This product has no login client configured");

    let kcUser: KcUser | undefined = await this.kc.findByEmail(dto.email);
    let isNew = false;
    let emailed = false;
    const sendLink = (id: string) =>
      this.kc.executeActionsEmail(id, { actions: INVITE_ACTIONS, clientId: product.keycloakClientId!, redirectUri: dto.redirectUri, lifespanSeconds: INVITE_LIFESPAN_SECONDS });

    if (kcUser && !(await this.kc.hasPassword(kcUser.id))) {
      // Invited before (by any product) but never finished: the old link may have expired, so send a fresh one.
      // Keycloak's own data is not changed, and nothing is undone if the email fails: the account was already there.
      await sendLink(kcUser.id);
      emailed = true;
    }

    if (!kcUser) {
      const id = await this.kc.createCustomerUser({ email: dto.email, firstName: dto.firstName, lastName: dto.lastName });
      if (id) {
        isNew = true;
        try {
          await sendLink(id);
          emailed = true;
        } catch (e) {
          // Without the email nobody can ever set a password, and a retry would find the account and send nothing. Undo.
          await this.kc.deleteUser(id).catch((err) => this.log.error(`could not undo user ${id}: ${err}`));
          throw e;
        }
        kcUser = { id, email: dto.email, emailVerified: false };
      } else {
        // A parallel invite for the same address created it first: treat the person as existing.
        kcUser = await this.kc.findByEmail(dto.email);
        if (!kcUser) throw new ConflictException("Could not create the account, please retry");
      }
    }

    return { userId: await this.upsertCoreUser(kcUser, dto), isNew, emailed };
  }

  /**
   * Core's profile row for this Keycloak user (matched by keycloak_sub). An existing row is left as it is: the person owns
   * their profile, and inviting must not rewrite it. Runs for existing Keycloak users too, so a missing row is repaired.
   */
  private async upsertCoreUser(kcUser: KcUser, dto: InviteUserDto): Promise<string> {
    const find = async () => (await this.ds.query(`SELECT id FROM users WHERE keycloak_sub = $1`, [kcUser.id]))[0]?.id as string | undefined;
    const existing = await find();
    if (existing) return existing;
    try {
      const [row] = await this.ds.query(
        `INSERT INTO users (keycloak_sub, email, email_verified, first_name, last_name) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (keycloak_sub) DO NOTHING RETURNING id`,
        [kcUser.id, dto.email, kcUser.emailVerified === true, dto.firstName, dto.lastName],
      );
      return row?.id ?? (await find())!; // a parallel call won the insert
    } catch (e) {
      if (isUnique(e)) throw new ConflictException({ message: "This email is already used by another DocFlow account", code: "EMAIL_IN_USE" });
      throw e;
    }
  }
}
