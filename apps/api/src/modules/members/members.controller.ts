import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import type { AuthUser } from "../auth/auth.types";
import { InvitationsService } from "./invitations.service";
import { InvitationTokenDto, MembersQueryDto, UpdateMemberDto } from "./members.dto";
import { MembersService } from "./members.service";

/**
 * /v1/organisations/:id/members (customer realm). Invitations are sent, resent and revoked by the products (internal API), not
 * here. Not an active member: 404 ORG_NOT_FOUND. A plain member may only read; changes are 403 NOT_ORG_ADMIN for them.
 * Admins manage plain members only.
 */
@Controller({ path: "organisations/:id", version: "1" })
export class OrganisationMembersController {
  constructor(
    private readonly members: MembersService,
    private readonly invitations: InvitationsService,
  ) {}

  /**
   * GET /v1/organisations/:id/members?status=removed: { members, seats: [{ product, live, limit, used }] } for every active member,
   * plus `invitations` (pending and expired, read-only) for the owner and admins.
   */
  @Get("members")
  async list(@CurrentUser() user: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Query() q: MembersQueryDto) {
    const { members, seats, callerRole } = await this.members.list(user, id, q.status);
    if (callerRole === "member") return { members, seats };
    return { members, seats, invitations: await this.invitations.listOf(id, "open") };
  }

  /** PATCH /v1/organisations/:id/members/:userId { version, status?, products? }: no role change (owner and member only). */
  @Patch("members/:userId")
  update(
    @CurrentUser() user: AuthUser, @Param("id", new ParseUUIDPipe()) id: string,
    @Param("userId", new ParseUUIDPipe()) userId: string, @Body() dto: UpdateMemberDto,
  ) {
    return this.members.update(user, id, userId, dto);
  }

  /** DELETE /v1/organisations/:id/members/:userId: "Remove from organisation" (every product at once): owner only. */
  @Delete("members/:userId")
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Param("userId", new ParseUUIDPipe()) userId: string) {
    await this.members.remove(user, id, userId);
  }
}

/** /v1/invitations: the invitation page in My DocFlow (/invite/accept#token=...). The token is always in the body. */
@Controller({ path: "invitations", version: "1" })
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  /** POST /v1/invitations/lookup { token }: public (no sign-in), rate-limited per IP like every public route. */
  @Post("lookup")
  @Public()
  @HttpCode(200)
  lookup(@Body() dto: InvitationTokenDto) {
    return this.invitations.lookup(dto.token);
  }

  /**
   * POST /v1/invitations/set-password { token }: public, rate-limited per IP. For an invited account that has no password yet,
   * Keycloak emails a set-password link (back to /invite/accept). 409 ACCOUNT_NOT_FOUND / ACCOUNT_HAS_PASSWORD otherwise.
   */
  @Post("set-password")
  @Public()
  @HttpCode(200)
  setPassword(@Body() dto: InvitationTokenDto) {
    return this.invitations.sendSetPasswordEmail(dto.token);
  }

  /** POST /v1/invitations/accept { token }: signed in; the verified email must be the invitation's. */
  @Post("accept")
  @HttpCode(200)
  accept(@CurrentUser() user: AuthUser, @Body() dto: InvitationTokenDto) {
    return this.invitations.accept(user, dto.token);
  }
}
