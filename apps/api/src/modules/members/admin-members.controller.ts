import { Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { Roles } from "../auth/roles.decorator";
import { InvitationsService } from "./invitations.service";
import { staffActor } from "./member-store";
import { InvitationsQueryDto, MembersQueryDto, StaffRemoveMemberDto } from "./members.dto";
import { MembersService } from "./members.service";

/**
 * /v1/admin/organisations/:id/members and /invitations (Core Admin, docflow-admin realm, MFA as enforced for /admin).
 * Reading: support and platform_admin. Changing: platform_admin only. Staff never change roles or products and never touch the
 * owner. The members service does the work, so seat checks, events and audit are the same as for the organisation's own
 * owner and admins (audit actor_type 'staff').
 */
@Controller({ path: "admin/organisations/:id", version: "1" })
export class AdminMembersController {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly members: MembersService,
    private readonly invitations: InvitationsService,
  ) {}

  /** GET /v1/admin/organisations/:id/members?status=removed: members and seats per product. */
  @Get("members")
  async list(@Param("id", new ParseUUIDPipe()) id: string, @Query() q: MembersQueryDto) {
    await this.exists(id);
    return this.members.listOf(id, q.status);
  }

  /** GET /v1/admin/organisations/:id/invitations?status=pending|accepted|revoked|expired|all (default all). */
  @Get("invitations")
  async listInvitations(@Param("id", new ParseUUIDPipe()) id: string, @Query() q: InvitationsQueryDto) {
    await this.exists(id);
    return this.invitations.listOf(id, q.status ?? "all");
  }

  /** POST /v1/admin/organisations/:id/invitations/:invId/resend: new token, new expiry, new email. */
  @Post("invitations/:invId/resend")
  @HttpCode(200)
  @Roles("platform_admin")
  resend(@CurrentUser() staff: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Param("invId", new ParseUUIDPipe()) invId: string) {
    return this.invitations.resendByStaff(staffActor(staff), id, invId);
  }

  /** DELETE /v1/admin/organisations/:id/invitations/:invId: revoke. */
  @Delete("invitations/:invId")
  @HttpCode(204)
  @Roles("platform_admin")
  async revoke(@CurrentUser() staff: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Param("invId", new ParseUUIDPipe()) invId: string) {
    await this.invitations.revokeByStaff(staffActor(staff), id, invId);
  }

  /** DELETE /v1/admin/organisations/:id/members/:userId { reason }: status removed (never the owner: 409 OWNER_IMMUTABLE). */
  @Delete("members/:userId")
  @HttpCode(204)
  @Roles("platform_admin")
  async remove(
    @CurrentUser() staff: AuthUser, @Param("id", new ParseUUIDPipe()) id: string,
    @Param("userId", new ParseUUIDPipe()) userId: string, @Body() dto: StaffRemoveMemberDto,
  ) {
    await this.members.removeByStaff(staffActor(staff), id, userId, dto.reason);
  }

  private async exists(id: string) {
    const [org] = await this.ds.query(`SELECT 1 FROM organisations WHERE id = $1`, [id]);
    if (!org) throw new NotFoundException({ message: "Organisation not found", code: "ORG_NOT_FOUND" });
  }
}
