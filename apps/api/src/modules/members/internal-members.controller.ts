import { Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Query, UnprocessableEntityException } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Pagination, type PaginationQuery } from "../../common/decorators/pagination.decorator";
import { InviteLimit } from "../../common/decorators/rate-limit.decorator";
import type { AuthUser } from "../auth/auth.types";
import { isInternalClient } from "../users/internal-users.controller";
import { InvitationsService } from "./invitations.service";
import { productSeatLimit, seatsUsed } from "./member-store";
import { ProductActorDto, ProductInviteDto } from "./members.dto";
import { MembersService } from "./members.service";

/** For the products, "no seat left" is 422 SEAT_LIMIT (same code and body as the 409 elsewhere). */
async function seats422<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ConflictException && (e.getResponse() as { code?: string }).code === "SEAT_LIMIT") throw new UnprocessableEntityException(e.getResponse());
    throw e;
  }
}

/**
 * /v1/internal/organisations/:id/... for the products' backends (service tokens only, like every /v1/internal route).
 * The calling product is the one whose api_client_id is the token's azp; a person's token, or a client that belongs to no
 * product, is 403.
 */
@Controller({ path: "internal/organisations", version: "1" })
export class InternalMembersController {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly invitations: InvitationsService,
    private readonly memberService: MembersService,
  ) {}

  /**
   * GET /v1/internal/organisations/:id/members?page=&limit=[&userId=]: the products' daily full sync. Only members (active or
   * deactivated) that have the calling product are listed, with their version. A member MISSING from the full list must be marked
   * removed in the product's copy, never deleted: products keep history that refers to the person.
   * Each item also carries `keycloakSub` (null before their first sign-in) and `productRoles`: the role codes chosen in the
   * calling product's invitation they accepted (null when they didn't join through one), so a product that sees the member before
   * member.added can still give those roles. `userId` lists that one person only (a product's just-in-time sync at sign-in).
   */
  @Get(":id/members")
  async members(
    @CurrentUser() caller: AuthUser,
    @Param("id", new ParseUUIDPipe()) id: string,
    @Pagination({ defaultLimit: 200, maxLimit: 500 }) page: PaginationQuery,
    @Query("userId", new ParseUUIDPipe({ optional: true })) userId?: string,
  ) {
    const product = await this.callingProduct(caller);
    const [org] = await this.ds.query(`SELECT id, status FROM organisations WHERE id = $1`, [id]);
    if (!org) throw new NotFoundException({ message: "Organisation not found", code: "ORG_NOT_FOUND" });

    const where = `m.org_id = $1 AND m.status IN ('active','deactivated') AND $2 = ANY(m.products) AND ($3::uuid IS NULL OR m.user_id = $3::uuid)`;
    const [{ total }] = await this.ds.query(`SELECT count(*)::int AS total FROM organisation_members m WHERE ${where}`, [id, product, userId ?? null]);
    const items = await this.ds.query(
      `SELECT m.user_id AS "userId", u.email, u.first_name AS "firstName", u.last_name AS "lastName", m.role, m.status,
              m.role = 'owner' AS "isOwner", m.products, m.joined_at AS "joinedAt", m.version,
              u.keycloak_sub AS "keycloakSub", inv.roles AS "productRoles"
         FROM organisation_members m JOIN users u ON u.id = m.user_id
         LEFT JOIN LATERAL (
           SELECT i.product_roles -> $2 AS roles FROM organisation_invitations i
            WHERE i.org_id = m.org_id AND i.accepted_by_user_id = m.user_id AND i.status = 'accepted' AND i.product_roles ? $2
            ORDER BY i.accepted_at DESC NULLS LAST, i.id DESC LIMIT 1
         ) inv ON true
        WHERE ${where}
        ORDER BY m.joined_at, m.id
        LIMIT $4 OFFSET $5`,
      [id, product, userId ?? null, page.limit, page.offset],
    );
    return { organisation: { id: org.id, status: org.status }, product, items, total, page: page.page, limit: page.limit };
  }

  /**
   * POST /v1/internal/organisations/:id/invitations { email, invitedByUserId, product, productRoles }: a product invites someone
   * from its own team page. `product` must be the calling service's (403 PRODUCT_MISMATCH). See InvitationsService.inviteFromProduct
   * for the outcomes (already_member | added | invited). Seat check as for every invitation: no seat left is 422 SEAT_LIMIT
 * { product, limit, used }; no live subscription 409 PRODUCT_NOT_ACTIVE.
   * Rate limited per service client (RL_INVITE_PER_MIN).
   */
  @Post(":id/invitations")
  @HttpCode(201)
  @InviteLimit()
  async invite(@CurrentUser() caller: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: ProductInviteDto) {
    const product = await this.callingProduct(caller);
    if (dto.product !== product) {
      throw new ForbiddenException({ message: `This service may only invite to its own product (${product})`, code: "PRODUCT_MISMATCH" });
    }
    return seats422(this.invitations.inviteFromProduct(id, dto));
  }

  /** GET /v1/internal/organisations/:id/invitations: the calling product's pending invitations (expired ones included). */
  @Get(":id/invitations")
  async pending(@CurrentUser() caller: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.invitations.listForProduct(id, await this.callingProduct(caller));
  }

  /** POST /v1/internal/organisations/:id/invitations/:invId/resend { byUserId }: new token, new expiry, new email. */
  @Post(":id/invitations/:invId/resend")
  @HttpCode(200)
  @InviteLimit()
  async resend(
    @CurrentUser() caller: AuthUser, @Param("id", new ParseUUIDPipe()) id: string,
    @Param("invId", new ParseUUIDPipe()) invId: string, @Body() dto: ProductActorDto,
  ) {
    return seats422(this.invitations.resendForProduct(id, invId, await this.callingProduct(caller), dto.byUserId));
  }

  /** POST /v1/internal/organisations/:id/invitations/:invId/revoke { byUserId } */
  @Post(":id/invitations/:invId/revoke")
  @HttpCode(204)
  async revoke(
    @CurrentUser() caller: AuthUser, @Param("id", new ParseUUIDPipe()) id: string,
    @Param("invId", new ParseUUIDPipe()) invId: string, @Body() dto: ProductActorDto,
  ) {
    await this.invitations.revokeForProduct(id, invId, await this.callingProduct(caller), dto.byUserId);
  }

  /**
   * DELETE /v1/internal/organisations/:id/members/:userId/products/:product: the person loses the product (frees the seat) and
   * stays a member. Only the calling product (403 PRODUCT_MISMATCH); never the owner (409 OWNER_IMMUTABLE).
   */
  @Delete(":id/members/:userId/products/:product")
  @HttpCode(204)
  async removeProduct(
    @CurrentUser() caller: AuthUser, @Param("id", new ParseUUIDPipe()) id: string,
    @Param("userId", new ParseUUIDPipe()) userId: string, @Param("product") product: string,
  ) {
    const own = await this.callingProduct(caller);
    if (product !== own) throw new ForbiddenException({ message: `This service may only change its own product (${own})`, code: "PRODUCT_MISMATCH" });
    await this.memberService.removeProduct({ type: "service", id: caller.azp! }, id, userId, own);
  }

  /** GET /v1/internal/organisations/:id/seats?product=: { product, live, limit, used } for "4 of 5 seats used". Own product only. */
  @Get(":id/seats")
  async seats(@CurrentUser() caller: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Query("product") product?: string) {
    const own = await this.callingProduct(caller);
    if (product !== undefined && product !== own) throw new ForbiddenException({ message: `This service may only read its own product (${own})`, code: "PRODUCT_MISMATCH" });
    const [org] = await this.ds.query(`SELECT 1 FROM organisations WHERE id = $1`, [id]);
    if (!org) throw new NotFoundException({ message: "Organisation not found", code: "ORG_NOT_FOUND" });
    const { live, limit } = await productSeatLimit(this.ds, id, own);
    return { product: own, live, limit, used: await seatsUsed(this.ds, id, own) };
  }

  /** The calling service's product (token azp = products.api_client_id), or 403. */
  private async callingProduct(caller: AuthUser): Promise<string> {
    if (!isInternalClient(caller)) throw new ForbiddenException("Only DocFlow services may call this");
    const [own] = await this.ds.query(`SELECT code FROM products WHERE api_client_id = $1 AND status <> 'retired'`, [caller.azp]);
    if (!own) throw new ForbiddenException("This client belongs to no product");
    return own.code;
  }
}
