import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { Roles } from "../auth/roles.decorator";
import { CreatePlanDto, UpdatePlanDto } from "./plans.dto";
import { PlansService } from "./plans.service";

/** /v1/admin/plans — platform_admin only. Plans are never hard-deleted: drafts are discarded, live plans archived. */
@Controller({ path: "admin/plans", version: "1" })
@Roles("platform_admin")
export class PlansController {
  constructor(private readonly plans: PlansService) {}

  @Get()
  list(@Query("productCode") productCode?: string) {
    return this.plans.list(productCode || undefined);
  }

  @Get(":id")
  get(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.plans.get(id);
  }

  @Post()
  create(@CurrentUser() actor: AuthUser, @Body() dto: CreatePlanDto) {
    return this.plans.create(actor, dto);
  }

  @Patch(":id")
  update(@CurrentUser() actor: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: UpdatePlanDto) {
    return this.plans.update(actor, id, dto);
  }

  @Post(":id/publish")
  @HttpCode(200)
  publish(@CurrentUser() actor: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.plans.publish(actor, id);
  }

  @Post(":id/archive")
  @HttpCode(200)
  archive(@CurrentUser() actor: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.plans.archive(actor, id);
  }

  @Delete(":id")
  @HttpCode(204)
  async discard(@CurrentUser() actor: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) {
    await this.plans.discard(actor, id);
  }
}
