import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { Roles } from "../auth/roles.decorator";
import { InviteStaffDto, ResetStaffMfaDto } from "./staff.dto";
import { StaffService } from "./staff.service";

/** /v1/admin/staff — admin realm only. Reading is open to support; inviting/removing needs platform_admin. */
@Controller({ path: "admin/staff", version: "1" })
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  @Get()
  list() {
    return this.staff.list();
  }

  @Post("invitations")
  @Roles("platform_admin")
  invite(@CurrentUser() actor: AuthUser, @Body() dto: InviteStaffDto) {
    return this.staff.invite(actor, dto);
  }

  @Post(":id/resend")
  @HttpCode(200)
  @Roles("platform_admin")
  resend(@CurrentUser() actor: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.staff.resend(actor, id);
  }

  /**
   * Lost phone / authenticator: removes the person's TOTP, makes them set up a new one at their next login, and ends their
   * sessions. platform_admin only, never on yourself, reason required (audit log: staff.mfa_reset).
   */
  @Post(":id/reset-mfa")
  @HttpCode(200)
  @Roles("platform_admin")
  resetMfa(@CurrentUser() actor: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: ResetStaffMfaDto) {
    return this.staff.resetMfa(actor, id, dto.reason);
  }

  @Delete(":id")
  @HttpCode(204)
  @Roles("platform_admin")
  async remove(@CurrentUser() actor: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) {
    await this.staff.remove(actor, id);
  }
}
