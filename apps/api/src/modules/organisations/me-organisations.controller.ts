import { Body, Controller, Get, Patch, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { MyOrganisationsQueryDto, SetDefaultOrganisationDto } from "./organisations.dto";
import { OrganisationsService } from "./organisations.service";

/** /v1/me/...: the signed-in customer's organisations as My Dashboard and the products show them. GET /v1/me itself is in AppController. */
@Controller({ path: "me", version: "1" })
export class MeOrganisationsController {
  constructor(private readonly organisations: OrganisationsService) {}

  /**
   * GET /v1/me/organisations?product=kyb: ALL organisations the caller owns (organisations are shared across products), each with
   * the status of every product it started, `isDefault`, and, when `product` is given, `subscriptionStatus` for that product
   * (trialing | active | pending | expired | none; none = not started).
   * ?role=owner,admin,member (My DocFlow): instead, the organisations where the caller is an active member with one of those
   * roles, each with `role`.
   * Without `role` the answer is the owned list, exactly as before (KYB and Workspace rely on it).
   */
  @Get("organisations")
  list(@CurrentUser() user: AuthUser, @Query() query: MyOrganisationsQueryDto) {
    return this.organisations.listMineWithProducts(user, query.product, query.role);
  }

  /** PATCH /v1/me/default-organisation { organisationId: uuid | null }. Only an organisation the caller owns that is not closed (else 403 / 422). */
  @Patch("default-organisation")
  setDefault(@CurrentUser() user: AuthUser, @Body() dto: SetDefaultOrganisationDto) {
    return this.organisations.setDefault(user, dto.organisationId);
  }
}
