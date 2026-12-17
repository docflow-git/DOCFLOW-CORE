import { Body, Controller, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import { DataSource } from "typeorm";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { InviteLimit } from "../../common/decorators/rate-limit.decorator";
import type { AccessStatus } from "../access/access-status";
import { OrganisationAccessService } from "../access/organisation-access.service";
import type { AuthUser } from "../auth/auth.types";
import { readMembersSource } from "../members/members.config";
import { InviteUserDto, type InviteUserResult } from "./invite.dto";
import { InviteService } from "./invite.service";

export interface InternalUserContext {
  user: { id: string; email: string; firstName: string | null; lastName: string | null };
  /**
   * MEMBERS_SOURCE=legacy (default): every organisation the person owns, isOwner always true, exactly as before Core had members.
   * MEMBERS_SOURCE=core: also the organisations where the person is an active admin or member WITH the calling product
   * (isOwner false), and every entry carries `role`. Core is the source of truth for members (organisation_members).
   */
  organisations: { id: string; publicCode: string; name: string; isOwner: boolean; role?: "owner" | "admin" | "member"; subscriptionStatus: AccessStatus }[];
}

/** Service clients (Keycloak `azp`) allowed on /v1/internal/*. Comma-separated; default: the KYB and CRM APIs. */
const allowedClients = (): string[] =>
  (process.env.INTERNAL_CLIENTS ?? "kyb-api,crm-api").split(",").map((s) => s.trim()).filter(Boolean);

/** True for a token issued to one of the allowed service clients (client-credentials: no person behind it). */
export const isInternalClient = (user: Pick<AuthUser, "realm" | "azp" | "email">, allowed = allowedClients()): boolean =>
  user.realm === "customer" && !!user.azp && allowed.includes(user.azp) && !user.email;

/**
 * /v1/internal/users: for other DocFlow services (KYB), service tokens only.
 * A person's token (even a valid one) is refused, so this cannot be used to look up other people.
 */
@Controller({ path: "internal/users", version: "1" })
export class InternalUsersController {
  constructor(
    private readonly ds: DataSource,
    private readonly invites: InviteService,
    private readonly access: OrganisationAccessService,
  ) {}

  /**
   * NOT used for membership: members and invitations are Core's (POST /v1/organisations/:id/invitations, organisation_members).
   * This only makes sure an invited person has a DocFlow (Keycloak) account and a Core user id, for the CRM's own invitations.
   *
   * Invite a person to DocFlow on behalf of a product (today: the CRM). Finds the Keycloak user by email; if there is none it
   * creates one (no password) and Keycloak emails a 72-hour link to set a password. The email is verified with the code
   * Keycloak asks for on the first sign-in. An existing Keycloak user is left untouched, except that one who still has no
   * password (invited earlier, never finished) is emailed a fresh link. `emailed` says whether Keycloak sent an email. The
   * reply never contains a link.
   *
   * @deprecated Only the CRM uses this; it must move to the token-link flow (see CORE-GUIDE.md, "Invites"). Do not use it
   * for new products.
   */
  @Post("invite")
  @HttpCode(200)
  @InviteLimit()
  invite(@CurrentUser() caller: AuthUser, @Body() dto: InviteUserDto): Promise<InviteUserResult> {
    if (!isInternalClient(caller)) throw new ForbiddenException("Only DocFlow services may call this");
    return this.invites.invite(caller, dto);
  }

  /**
   * The Core user behind a Keycloak `sub`, and their organisations. `user.id` is Core's users.id (not the sub);
   * services keep a copy of it under the same id. 404 when the person has no active Core profile yet.
   * ALL organisations the person owns are returned (organisations are shared across products), each with the subscription
   * status for the CALLER's product (none = not started there yet). The caller's product is the one whose api_client_id is the
   * token's azp. `?product=` is optional and must match it, else 403.
   * With MEMBERS_SOURCE=core, also the organisations where the person is an active admin or member with the caller's product
   * (see InternalUserContext). Default "legacy": owned only, unchanged, until each product has imported its members into Core.
   */
  @Get("by-sub/:sub")
  async bySub(
    @Param("sub", new ParseUUIDPipe()) sub: string,
    @CurrentUser() caller: AuthUser,
    @Query("product") product?: string,
  ): Promise<InternalUserContext> {
    if (!isInternalClient(caller)) throw new ForbiddenException("Only DocFlow services may call this");
    const [own] = await this.ds.query(`SELECT code FROM products WHERE api_client_id = $1 AND status <> 'retired'`, [caller.azp]);
    if (!own) throw new ForbiddenException("This client belongs to no product");
    if (product !== undefined && product !== own.code) throw new ForbiddenException("A service may only read its own product's organisations");

    const [user] = await this.ds.query(
      `SELECT id, email, first_name AS "firstName", last_name AS "lastName" FROM users WHERE keycloak_sub = $1 AND status = 'active'`,
      [sub],
    );
    if (!user) throw new NotFoundException("No active user for this subject");

    const owned = await this.access.listOwned(user.id, own.code);
    let organisations: InternalUserContext["organisations"] = owned.map((o) => ({
      id: o.id, publicCode: o.publicCode, name: o.name, isOwner: true, subscriptionStatus: o.subscriptionStatus ?? ("none" as const),
    }));
    if (readMembersSource() === "core") {
      const memberOf = await this.access.listByMembership(user.id, ["admin", "member"], own.code, { requireProduct: true });
      organisations = [
        ...organisations.map((o) => ({ ...o, role: "owner" as const })),
        ...memberOf.map((o) => ({
          id: o.id, publicCode: o.publicCode, name: o.name, isOwner: false, role: o.role as "admin" | "member",
          subscriptionStatus: o.subscriptionStatus ?? ("none" as const),
        })),
      ];
    }
    return { user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName }, organisations };
  }
}
