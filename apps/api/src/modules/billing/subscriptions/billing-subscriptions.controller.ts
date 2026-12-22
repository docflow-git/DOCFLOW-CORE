import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../../common/decorators/current-user.decorator";
import { BillingLimit } from "../../../common/decorators/rate-limit.decorator";
import { OwnerGuard } from "../../../common/guards/owner.guard";
import { ZodDto } from "../../../common/pipes/zod-dto";
import type { AuthUser } from "../../auth/auth.types";
import { AddonChangeInput, CancelAllInput, PlanChangeInput, SubscriptionsService } from "./subscriptions.service";

class PlanChangeDto extends ZodDto(PlanChangeInput) {}
class AddonChangeDto extends ZodDto(AddonChangeInput) {}
class CancelAllDto extends ZodDto(CancelAllInput) {}

/** "Manage subscriptions": owner only, own organisation only (the service answers a foreign or unknown organisation / subscription with the same 403). */
@Controller({ path: "billing/organisations/:orgId/subscriptions", version: "1" })
@UseGuards(OwnerGuard)
export class BillingSubscriptionsController {
  constructor(private readonly subs: SubscriptionsService) {}

  @Get()
  dashboard(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string) { return this.subs.dashboard(user, orgId); }

  @Post("cancel-all") @HttpCode(200) @BillingLimit()
  cancelAll(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Body() dto: CancelAllDto) { return this.subs.cancelAll(user, orgId, dto); }

  @Post(":subId/upgrade/preview") @HttpCode(200) @BillingLimit()
  previewUpgrade(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Param("subId", new ParseUUIDPipe()) subId: string, @Body() dto: PlanChangeDto) { return this.subs.previewUpgrade(user, orgId, subId, dto); }

  @Post(":subId/upgrade") @HttpCode(200) @BillingLimit()
  upgrade(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Param("subId", new ParseUUIDPipe()) subId: string, @Body() dto: PlanChangeDto) { return this.subs.upgrade(user, orgId, subId, dto); }

  @Post(":subId/downgrade") @HttpCode(200) @BillingLimit()
  downgrade(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Param("subId", new ParseUUIDPipe()) subId: string, @Body() dto: PlanChangeDto) { return this.subs.scheduleDowngrade(user, orgId, subId, dto); }

  @Delete(":subId/downgrade") @HttpCode(200) @BillingLimit()
  cancelDowngrade(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Param("subId", new ParseUUIDPipe()) subId: string) { return this.subs.cancelDowngrade(user, orgId, subId); }

  @Post(":subId/addons/preview") @HttpCode(200) @BillingLimit()
  previewAddon(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Param("subId", new ParseUUIDPipe()) subId: string, @Body() dto: AddonChangeDto) { return this.subs.previewAddon(user, orgId, subId, dto); }

  @Post(":subId/addons") @HttpCode(200) @BillingLimit()
  changeAddon(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Param("subId", new ParseUUIDPipe()) subId: string, @Body() dto: AddonChangeDto) { return this.subs.changeAddon(user, orgId, subId, dto); }

  @Post(":subId/cancel") @HttpCode(200) @BillingLimit()
  cancel(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Param("subId", new ParseUUIDPipe()) subId: string) { return this.subs.cancel(user, orgId, subId); }

  @Post(":subId/resume") @HttpCode(200) @BillingLimit()
  resume(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Param("subId", new ParseUUIDPipe()) subId: string) { return this.subs.resume(user, orgId, subId); }
}
