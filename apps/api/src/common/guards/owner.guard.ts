import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import type { Request } from "express";
import { DataSource } from "typeorm";
import type { AuthUser } from "../../modules/auth/auth.types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const notAnOwner = () =>
  new ForbiddenException({ message: "Only organisation owners can use My Dashboard", code: "NOT_AN_OWNER" });

/**
 * My Dashboard is for organisation owners only. Use with @UseGuards(OwnerGuard) after the global JwtAuthGuard.
 *  - the caller must be a customer who owns at least one organisation that is not closed, else 403 NOT_AN_OWNER
 *  - on routes with an `:id` parameter, that id is an organisation id and the caller must own it (organisations.owner_user_id).
 *    Somebody else's organisation, an unknown id and a malformed id all give the same 403, so ids cannot be probed.
 *    Do not name a non-organisation id `id` on an OwnerGuard route (a proforma uses `:proformaId`). The service still checks that resource.
 * One query. Members invited inside a product are never owners in Core, so they never pass.
 */
@Injectable()
export class OwnerGuard implements CanActivate {
  constructor(private readonly ds: DataSource) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const user = req.user;
    if (!user || user.realm !== "customer" || !user.email) throw notAnOwner();

    const orgId = req.params?.id as string | undefined;
    if (orgId !== undefined && !UUID.test(orgId)) throw notAnOwner();

    const [row] = (await this.ds.query(
      `SELECT EXISTS (SELECT 1 FROM organisations o WHERE o.owner_user_id = u.id AND o.status <> 'closed') AS "isOwner",
              ${orgId ? `EXISTS (SELECT 1 FROM organisations o WHERE o.id = $2 AND o.owner_user_id = u.id)` : "true"} AS "ownsOrg"
         FROM users u WHERE u.keycloak_sub = $1 AND u.status = 'active'`,
      orgId ? [user.id, orgId] : [user.id],
    )) as { isOwner: boolean; ownsOrg: boolean }[];

    if (!row?.isOwner || !row.ownsOrg) throw notAnOwner();
    return true;
  }
}
