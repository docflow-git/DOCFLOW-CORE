import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, Res, UploadedFile, UseGuards, UseInterceptors } from "@nestjs/common";
import type { Response } from "express";
import { SkipResponseTransform } from "../../common/decorators/response-message.decorator";
import { FileInterceptor } from "@nestjs/platform-express";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Public } from "../../common/decorators/public.decorator";
import { BillingLimit } from "../../common/decorators/rate-limit.decorator";
import { OwnerGuard } from "../../common/guards/owner.guard";
import type { AuthUser } from "../auth/auth.types";
import { BankTransferService } from "./bank/bank-transfer.service";
import { BillingAccessService } from "./billing-access.service";
import { CatalogueService } from "./catalogue/catalogue.service";
import { OrdersService, PlaceOrder } from "./orders/orders.service";
import { QuoteRequest, QuoteService } from "./orders/quote.service";
import { RewardsService } from "./rewards/rewards.service";
import { WalletService } from "./wallet/wallet.service";
import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";

class QuoteDto extends ZodDto(QuoteRequest) {}
class PlaceOrderDto extends ZodDto(PlaceOrder) {}
class ReferralApplyDto extends ZodDto(z.object({ code: z.string().trim().min(4).max(32) }).strict()) {}

/** The published catalogue: read by the Store and the website, no sign-in needed. Prices come from the database only. */
@Controller({ path: "catalogue", version: "1" })
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}
  @Get() @Public()
  list(@Query("product") product?: string) { return this.catalogue.publicCatalogue(product && /^[a-z0-9_-]{1,40}$/.test(product) ? product : undefined); }
}

/** Customer billing: organisation owners only. Every handler also checks the organisation in the request is the caller's own. */
@Controller({ path: "billing", version: "1" })
@UseGuards(OwnerGuard)
export class BillingController {
  constructor(
    private readonly quotes: QuoteService, private readonly orders: OrdersService, private readonly bank: BankTransferService,
    private readonly access: BillingAccessService, private readonly wallet: WalletService, private readonly rewards: RewardsService,
  ) {}

  /** Core's price for a cart. Identifiers in, amounts out. */
  @Post("quotes") @HttpCode(200) @BillingLimit()
  quote(@CurrentUser() user: AuthUser, @Body() dto: QuoteDto) { return this.quotes.create(user, dto); }

  @Post("orders") @HttpCode(200) @BillingLimit()
  place(@CurrentUser() user: AuthUser, @Body() dto: PlaceOrderDto, @Headers("idempotency-key") key?: string) { return this.orders.place(user, dto, key); }

  @Get("orders/:orderId")
  order(@CurrentUser() user: AuthUser, @Param("orderId", new ParseUUIDPipe()) id: string) { return this.orders.viewFor(user, id); }

  @Post("orders/:orderId/setup-intent") @HttpCode(200) @BillingLimit()
  setupIntent(@CurrentUser() user: AuthUser, @Param("orderId", new ParseUUIDPipe()) id: string) { return this.orders.newSetupIntent(user, id); }

  @Post("orders/:orderId/confirm") @HttpCode(200) @BillingLimit()
  confirm(@CurrentUser() user: AuthUser, @Param("orderId", new ParseUUIDPipe()) id: string) { return this.orders.confirmCard(user, id); }

  @Post("orders/:orderId/items/:itemId/action") @HttpCode(200) @BillingLimit()
  action(@CurrentUser() user: AuthUser, @Param("orderId", new ParseUUIDPipe()) id: string, @Param("itemId", new ParseUUIDPipe()) itemId: string) { return this.orders.actionSecret(user, id, itemId); }

  @Get("organisations/:orgId/orders")
  async list(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string) { return this.orders.list(user, orgId); }

  @Get("organisations/:orgId/wallet")
  async walletOf(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string) {
    const o = await this.access.requireOwner(user, orgId);
    return this.wallet.summary(o.orgId);
  }

  // ---- referral ----
  @Get("organisations/:orgId/referral")
  referral(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string) { return this.rewards.mySummary(user, orgId); }
  @Post("organisations/:orgId/referral/code") @HttpCode(200) @BillingLimit()
  referralCode(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string) { return this.rewards.getOrCreateCode(user, orgId); }
  @Post("organisations/:orgId/referral/apply") @HttpCode(200) @BillingLimit()
  referralApply(@CurrentUser() user: AuthUser, @Param("orgId", new ParseUUIDPipe()) orgId: string, @Body() dto: ReferralApplyDto) { return this.rewards.applyCode(user, orgId, dto.code); }

  // ---- bank transfer ----
  // Param is proformaId, not id. OwnerGuard treats :id as an organisation id.
  @Get("proformas/:proformaId")
  proforma(@CurrentUser() user: AuthUser, @Param("proformaId", new ParseUUIDPipe()) id: string) { return this.bank.proformaFor(user, id); }

  @Get("proformas/:proformaId/receipt/file") @SkipResponseTransform()
  async receiptFile(@CurrentUser() user: AuthUser, @Param("proformaId", new ParseUUIDPipe()) id: string, @Res() res: Response) {
    const f = await this.bank.ownReceiptFile(user, id);
    res.setHeader("Content-Type", f.contentType); res.setHeader("Content-Disposition", `attachment; filename="${f.name.replace(/"/g, "")}"`);
    res.setHeader("X-Content-Type-Options", "nosniff"); res.setHeader("Cache-Control", "private, no-store"); res.end(f.body);
  }

  @Post("proformas/:proformaId/receipt") @HttpCode(200) @BillingLimit()
  @UseInterceptors(FileInterceptor("file", { limits: { fileSize: 21 * 1024 * 1024, files: 1 } }))
  receipt(@CurrentUser() user: AuthUser, @Param("proformaId", new ParseUUIDPipe()) id: string, @UploadedFile() file: { buffer: Buffer; mimetype: string; originalname: string } | undefined, @Body() body: unknown) {
    return this.bank.uploadReceipt(user, id, file, body);
  }
}
