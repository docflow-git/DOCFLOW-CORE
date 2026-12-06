import { Controller, ForbiddenException, Get, Header, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import type { AuthUser } from "../auth/auth.types";
import { isInternalClient } from "../users/internal-users.controller";
import { EntitlementsQueryDto } from "./entitlements.dto";
import { EntitlementsService } from "./entitlements.service";

/**
 * /v1/internal/entitlements: for other DocFlow services (KYB), service tokens only (same rule as /v1/internal/users:
 * the Keycloak client must be listed in INTERNAL_CLIENTS, and a person's token is refused).
 */
@Controller({ path: "internal/entitlements", version: "1" })
export class EntitlementsController {
  constructor(private readonly entitlements: EntitlementsService) {}

  /**
   * GET /v1/internal/entitlements?orgId=<uuid>&product=kyb
   * -> { status, planCode, trialEnd, currentPeriodEnd, features } for that one organisation (status "none" when it has no subscription).
   * 404 for an unknown organisation or product.
   * Not cached: KYB calls it when the user opens KYB, and a cancelled subscription must stop access straight away.
   */
  @Get()
  @Header("Cache-Control", "no-store")
  get(@Query() query: EntitlementsQueryDto, @CurrentUser() caller: AuthUser) {
    if (!isInternalClient(caller)) throw new ForbiddenException("Only DocFlow services may call this");
    return this.entitlements.get(query.orgId, query.product);
  }
}
