import { Body, Controller, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post, Query, UnprocessableEntityException, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { OrgCreateLimit } from "../../common/decorators/rate-limit.decorator";
import { OwnerGuard } from "../../common/guards/owner.guard";
import type { AuthUser } from "../auth/auth.types";
import { CreateOrganisationDto, PRODUCT_CODE } from "./organisations.dto";
import { OrganisationsService } from "./organisations.service";

/**
 * /v1/organisations: a signed-in customer's own organisations. Organisations are shared across products.
 * GET and POST are open to any customer (a new user owns nothing yet); the per-organisation routes are owner only (OwnerGuard).
 */
@Controller({ path: "organisations", version: "1" })
export class OrganisationsController {
  constructor(private readonly organisations: OrganisationsService) {}

  /** GET /v1/organisations: the organisations the caller owns. The store uses an id from here as the customer-id in its URL. */
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.organisations.listMine(user);
  }

  /**
   * POST /v1/organisations { name, billingEmail? } + optional header Idempotency-Key. Starts no product.
   * The same Idempotency-Key from the same user returns the organisation it created (201 again, no duplicate).
   * 409 ORG_LIMIT_REACHED at the per-user limit (ORG_LIMIT_PER_USER, default 5, across all products), 409 ORG_NAME_TAKEN for a
   * name the owner already uses. LEGACY: `product` in the body (old KYB clients) also starts that product, in the same transaction.
   * Rate limited: the normal write limit plus RL_ORG_CREATE_PER_HOUR per user.
   */
  @Post()
  @OrgCreateLimit()
  @HttpCode(201)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrganisationDto, @Headers("idempotency-key") key?: string) {
    return this.organisations.create(user, dto, key);
  }

  /**
   * POST /v1/organisations/:id/products/:product/start (owner only, idempotent). Creates a trialing subscription (product has
   * trial days) or a pending one (no trial: the product sends the owner to checkout) on the product's default plan.
   * An existing live subscription is returned unchanged. 422 PRODUCT_HAS_NO_PLAN when the product has no plan to start with.
   */
  @Post(":id/products/:product/start")
  @UseGuards(OwnerGuard)
  @HttpCode(200)
  start(@CurrentUser() user: AuthUser, @Param("id", new ParseUUIDPipe()) id: string, @Param("product") product: string) {
    if (!PRODUCT_CODE.test(product)) throw new UnprocessableEntityException({ message: `Unknown product "${product}"`, code: "UNKNOWN_PRODUCT" });
    return this.organisations.start(user, id, product);
  }

  /** GET /v1/organisations/:id/subscriptions (owner only). */
  @Get(":id/subscriptions")
  @UseGuards(OwnerGuard)
  subscriptions(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.organisations.subscriptions(id);
  }

  /** GET /v1/organisations/:id/transactions?status=&q=&page=&pageSize= (owner only). Transaction History. */
  @Get(":id/transactions")
  @UseGuards(OwnerGuard)
  transactions(@Param("id", new ParseUUIDPipe()) id: string, @Query() query: Record<string, string>) {
    return this.organisations.transactions(id, query);
  }

  /** GET /v1/organisations/:id/invoices (owner only). */
  @Get(":id/invoices")
  @UseGuards(OwnerGuard)
  invoices(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.organisations.invoices(id);
  }
}
