import { Body, Controller, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import { DataSource } from "typeorm";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { InviteLimit } from "../../common/decorators/rate-limit.decorator";
import type { AuthUser } from "../auth/auth.types";
import { InviteUserDto, type InviteUserResult } from "./invite.dto";
import { InviteService } from "./invite.service";

export interface InternalUserContext {
  user: { id: string; email: string; firstName: string | null; lastName: string | null };
  organisations: { id: string; publicCode: string; name: string; isOwner: boolean }[];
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
  ) {}

  /**
   * Invite a person to DocFlow on behalf of a product (today: the CRM). Finds the Keycloak user by email; if there is none it
   * creates one (no password) and Keycloak emails a 72-hour link to set a password and verify the email. An existing
   * Keycloak user is left untouched. The reply never contains a link.
   */
  @Post("invite")
  @HttpCode(200)
  @InviteLimit()
  invite(@CurrentUser() caller: AuthUser, @Body() dto: InviteUserDto): Promise<InviteUserResult> {
    if (!isInternalClient(caller)) throw new ForbiddenException("Only DocFlow services may call this");
    return this.invites.invite(caller, dto);
  }

  /**
   * The Core user behind a Keycloak `sub`, and the organisations they own. `user.id` is Core's users.id (not the sub);
   * services keep a copy of it under the same id. 404 when the person has no active Core profile yet.
   * Only organisations created from the CALLER's product are returned: the product is the one whose api_client_id is the
   * token's azp. `?product=` is optional and must match it, else 403.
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

    const organisations = await this.ds.query(
      `SELECT id, public_code AS "publicCode", name, true AS "isOwner"
         FROM organisations
        WHERE owner_user_id = $1 AND status <> 'closed' AND created_from_product = $2
        ORDER BY created_at, id`,
      [user.id, own.code],
    );
    return { user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName }, organisations };
  }
}
