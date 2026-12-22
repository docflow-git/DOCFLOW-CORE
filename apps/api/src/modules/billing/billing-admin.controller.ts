import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { z } from "zod";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { SkipResponseTransform } from "../../common/decorators/response-message.decorator";
import { ZodDto } from "../../common/pipes/zod-dto";
import type { AuthUser } from "../auth/auth.types";
import { Roles } from "../auth/roles.decorator";
import { BankTransferService, ApproveInput, RejectInput } from "./bank/bank-transfer.service";
import { BillingSettingsService, SettingsPatch } from "./billing-settings.service";
import { CouponInput, CouponsService } from "./coupons/coupons.service";
import { AdminCatalogueService, ExtraInput, PlanExtraInput } from "./catalogue/admin-catalogue.service";
import { WalletService } from "./wallet/wallet.service";
import { RefundService } from "./orders/refund.service";
import { RewardProgramInput, RewardsService } from "./rewards/rewards.service";

class SettingsDto extends ZodDto(SettingsPatch) {}
class CouponDto extends ZodDto(CouponInput) {}
class CouponPatchDto extends ZodDto(z.record(z.string(), z.unknown())) {}
class ApproveDto extends ZodDto(ApproveInput) {}
class RejectDto extends ZodDto(RejectInput) {}
class ExtraDto extends ZodDto(ExtraInput) {}
class PlanExtraDto extends ZodDto(PlanExtraInput) {}
class CampaignDto extends ZodDto(z.object({ code: z.string().regex(/^[a-z0-9][a-z0-9_-]{1,60}$/), name: z.string().trim().min(2).max(80), description: z.string().max(300).optional(), startsAt: z.string().datetime().optional(), endsAt: z.string().datetime().optional() }).strict()) {}
class GenerateDto extends ZodDto(z.object({ count: z.number().int().min(1).max(5000) }).strict()) {}
class NoteDto extends ZodDto(z.object({ note: z.string().trim().min(3).max(500) }).strict()) {}
class UnmatchedDto extends ZodDto(z.object({ claimedAmount: z.string().regex(/^\d+(\.\d{1,2})?$/), reference: z.string().max(60).optional(), note: z.string().trim().min(3).max(500) }).strict()) {}
class AdjustDto extends ZodDto(z.object({ amount: z.string().regex(/^-?\d+(\.\d{1,2})?$/), reason: z.string().trim().min(3).max(500), key: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/) }).strict()) {}
class ProgramDto extends ZodDto(RewardProgramInput) {}
class ProgramPatchDto extends ZodDto(z.record(z.string(), z.unknown())) {}
class RefundDto extends ZodDto(z.object({ reason: z.string().trim().min(3).max(500) }).strict()) {}

/** Core Admin: billing configuration, coupons and finance. Reads are open to support; every change needs platform_admin and writes an audit row. */
@Controller({ path: "admin/billing", version: "1" })
export class BillingAdminController {
  constructor(
    private readonly settings: BillingSettingsService, private readonly coupons: CouponsService, private readonly bank: BankTransferService,
    private readonly catalogue: AdminCatalogueService, private readonly wallet: WalletService, private readonly refunds: RefundService, private readonly rewards: RewardsService,
  ) {}

  // ---- settings ----
  @Get("settings") getSettings() { return this.settings.get(); }
  @Patch("settings") @Roles("platform_admin") patchSettings(@CurrentUser() a: AuthUser, @Body() dto: SettingsDto) { return this.settings.update(a, dto); }

  // ---- coupons (archive only, never delete) ----
  @Get("coupons") listCoupons(@Query("status") status?: string, @Query("campaignId") campaignId?: string) { return this.coupons.list({ status, campaignId }); }
  @Get("coupons/:id") getCoupon(@Param("id", new ParseUUIDPipe()) id: string) { return this.coupons.get(id); }
  @Post("coupons") @Roles("platform_admin") createCoupon(@CurrentUser() a: AuthUser, @Body() dto: CouponDto) { return this.coupons.create(a, dto); }
  @Patch("coupons/:id") @Roles("platform_admin") updateCoupon(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: CouponPatchDto) { return this.coupons.update(a, id, dto as never); }
  @Post("coupons/:id/publish") @HttpCode(200) @Roles("platform_admin") publishCoupon(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) { return this.coupons.publish(a, id); }
  @Post("coupons/:id/archive") @HttpCode(200) @Roles("platform_admin") archiveCoupon(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) { return this.coupons.archive(a, id); }
  @Post("coupons/:id/codes") @HttpCode(200) @Roles("platform_admin") generate(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: GenerateDto) { return this.coupons.generateCodes(a, id, dto.count); }
  @Get("coupons/:id/codes") codes(@Param("id", new ParseUUIDPipe()) id: string) { return this.coupons.codes(id); }
  @Get("campaigns") campaigns() { return this.coupons.campaigns(); }
  @Post("campaigns") @Roles("platform_admin") createCampaign(@CurrentUser() a: AuthUser, @Body() dto: CampaignDto) { return this.coupons.createCampaign(a, dto); }
  @Post("campaigns/:id/archive") @HttpCode(200) @Roles("platform_admin") archiveCampaign(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) { return this.coupons.archiveCampaign(a, id); }

  // ---- modules / add-ons and what each plan gets ----
  @Get("extras") extras(@Query("productCode") p?: string) { return this.catalogue.listExtras(p); }
  @Post("extras") @Roles("platform_admin") createExtra(@CurrentUser() a: AuthUser, @Body() dto: ExtraDto) { return this.catalogue.createExtra(a, dto); }
  @Patch("extras/:id") @Roles("platform_admin") updateExtra(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: CouponPatchDto) { return this.catalogue.updateExtra(a, id, dto); }
  @Post("extras/:id/publish") @HttpCode(200) @Roles("platform_admin") publishExtra(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) { return this.catalogue.setExtraStatus(a, id, "active"); }
  @Post("extras/:id/archive") @HttpCode(200) @Roles("platform_admin") archiveExtra(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) { return this.catalogue.setExtraStatus(a, id, "archived"); }
  @Post("extras/:id/restore") @HttpCode(200) @Roles("platform_admin") restoreExtra(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) { return this.catalogue.restoreExtra(a, id); }
  @Get("plan-extras") planExtras(@Query("productCode") p: string, @Query("family") f: string) { return this.catalogue.planExtras(p, f); }
  @Post("plan-extras") @HttpCode(200) @Roles("platform_admin") setPlanExtra(@CurrentUser() a: AuthUser, @Body() dto: PlanExtraDto) { return this.catalogue.setPlanExtra(a, dto); }
  @Get("plan-families") families(@Query("productCode") p?: string) { return this.catalogue.families(p); }

  // ---- finance: bank transfers ----
  @Get("bank-transfers") queue(@Query("status") status?: string) { return this.bank.queue({ status }); }
  @Get("bank-transfers/:id") detail(@Param("id", new ParseUUIDPipe()) id: string) { return this.bank.detail(id); }
  @Post("bank-transfers/:id/approve") @HttpCode(200) @Roles("platform_admin") approve(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: ApproveDto) { return this.bank.approve(a, id, dto); }
  @Post("bank-transfers/:id/reject") @HttpCode(200) @Roles("platform_admin") reject(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: RejectDto) { return this.bank.reject(a, id, dto); }
  @Get("receipts/:id/file") @SkipResponseTransform()
  async receipt(@Param("id", new ParseUUIDPipe()) id: string, @Res() res: Response) {
    const f = await this.bank.receiptFile(id);
    res.setHeader("Content-Type", f.contentType); res.setHeader("Content-Disposition", `attachment; filename="${f.name.replace(/"/g, "")}"`);
    res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Cache-Control", "private, no-store"); res.end(f.body);
  }
  @Get("exceptions") exceptions(@Query("status") s?: string) { return this.bank.exceptions(s === "resolved" ? "resolved" : "open"); }
  @Post("exceptions") @Roles("platform_admin") logUnmatched(@CurrentUser() a: AuthUser, @Body() dto: UnmatchedDto) { return this.bank.logUnmatched(a, dto); }
  @Post("exceptions/:id/resolve") @HttpCode(200) @Roles("platform_admin") resolve(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: NoteDto) { return this.bank.resolveException(a, id, dto.note); }

  // ---- reward programs (archive only, never delete) ----
  @Get("reward-programs") listPrograms(@Query("status") status?: string) { return this.rewards.listPrograms(status === "draft" || status === "active" || status === "archived" ? status : undefined); }
  @Get("reward-programs/:id") getProgram(@Param("id", new ParseUUIDPipe()) id: string) { return this.rewards.getProgram(id); }
  @Post("reward-programs") @Roles("platform_admin") createProgram(@CurrentUser() a: AuthUser, @Body() dto: ProgramDto) { return this.rewards.createProgram(a, dto); }
  @Patch("reward-programs/:id") @Roles("platform_admin") updateProgram(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: ProgramPatchDto) { return this.rewards.updateProgram(a, id, dto); }
  @Post("reward-programs/:id/publish") @HttpCode(200) @Roles("platform_admin") publishProgram(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) { return this.rewards.publishProgram(a, id); }
  @Post("reward-programs/:id/archive") @HttpCode(200) @Roles("platform_admin") archiveProgram(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) { return this.rewards.archiveProgram(a, id); }

  // ---- wallet and refunds ----
  @Get("organisations/:orgId/wallet") walletOf(@Param("orgId", new ParseUUIDPipe()) orgId: string) { return this.wallet.summary(orgId); }
  @Post("organisations/:orgId/wallet/adjust") @HttpCode(200) @Roles("platform_admin") adjust(@CurrentUser() a: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Body() dto: AdjustDto) { return this.wallet.adjust(a, orgId, dto.amount, dto.reason, dto.key); }
  @Get("orders") orders(@Query("status") status?: string) { return this.refunds.list(status); }
  @Get("orders/:id") orderDetail(@Param("id", new ParseUUIDPipe()) id: string) { return this.refunds.detail(id); }
  @Post("orders/:id/refund") @HttpCode(200) @Roles("platform_admin") refund(@CurrentUser() a: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Body() dto: RefundDto) { return this.refunds.refund(a, id, dto.reason); }
}
