import { Body, Controller, Get, HttpCode, Post } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { OrgCreateLimit } from "../../common/decorators/rate-limit.decorator";
import type { AuthUser } from "../auth/auth.types";
import { CreateOrganisationDto } from "./organisations.dto";
import { OrganisationsService } from "./organisations.service";

/** /v1/organisations: a signed-in customer's own organisations. */
@Controller({ path: "organisations", version: "1" })
export class OrganisationsController {
  constructor(private readonly organisations: OrganisationsService) {}

  /** GET /v1/organisations: the organisations the caller owns. The store uses an id from here as the customer-id in its URL. */
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.organisations.listMine(user);
  }

  /**
   * POST /v1/organisations { name, billingEmail?, product? }.
   * `product` (saved as created_from_product) comes from the calling client when it belongs to a product (a different one in the body: 403);
   * otherwise the body must send it (422 PRODUCT_REQUIRED). Names are unique per owner per product.
   * 409 ORG_LIMIT_REACHED at the per-user limit (ORG_LIMIT_PER_USER, default 5), 409 ORG_NAME_TAKEN for a duplicate name.
   * Rate limited: the normal write limit plus RL_ORG_CREATE_PER_HOUR per user.
   */
  @Post()
  @OrgCreateLimit()
  @HttpCode(201)
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateOrganisationDto) {
    return this.organisations.create(user, dto);
  }
}
