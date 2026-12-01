import { Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe } from "@nestjs/common";
import { DataSource } from "typeorm";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";

export interface InternalUserContext {
  user: { id: string; email: string; firstName: string | null; lastName: string | null };
  organisations: { id: string; publicCode: string; name: string; isOwner: boolean }[];
}

/** Service clients (Keycloak `azp`) allowed on /v1/internal/*. Comma-separated; default: the KYB API. */
const allowedClients = (): string[] =>
  (process.env.INTERNAL_CLIENTS ?? "kyb-api").split(",").map((s) => s.trim()).filter(Boolean);

/** True for a token issued to one of the allowed service clients (client-credentials: no person behind it). */
export const isInternalClient = (user: Pick<AuthUser, "realm" | "azp" | "email">, allowed = allowedClients()): boolean =>
  user.realm === "customer" && !!user.azp && allowed.includes(user.azp) && !user.email;

/**
 * /v1/internal/users: for other DocFlow services (KYB), service tokens only.
 * A person's token (even a valid one) is refused, so this cannot be used to look up other people.
 */
@Controller({ path: "internal/users", version: "1" })
export class InternalUsersController {
  constructor(private readonly ds: DataSource) {}

  /**
   * The Core user behind a Keycloak `sub`, and the organisations they own. `user.id` is Core's users.id (not the sub);
   * services keep a copy of it under the same id. 404 when the person has no active Core profile yet.
   */
  @Get("by-sub/:sub")
  async bySub(@Param("sub", new ParseUUIDPipe()) sub: string, @CurrentUser() caller: AuthUser): Promise<InternalUserContext> {
    if (!isInternalClient(caller)) throw new ForbiddenException("Only DocFlow services may call this");

    const [user] = await this.ds.query(
      `SELECT id, email, first_name AS "firstName", last_name AS "lastName" FROM users WHERE keycloak_sub = $1 AND status = 'active'`,
      [sub],
    );
    if (!user) throw new NotFoundException("No active user for this subject");

    const organisations = await this.ds.query(
      `SELECT id, public_code AS "publicCode", name, true AS "isOwner"
         FROM organisations WHERE owner_user_id = $1 AND status <> 'closed' ORDER BY created_at, id`,
      [user.id],
    );
    return { user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName }, organisations };
  }
}
