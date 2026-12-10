import { Controller, ForbiddenException, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { z } from "zod";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { ZodDto } from "../../common/pipes/zod-dto";
import type { AuthUser } from "../auth/auth.types";
import { isInternalClient } from "../users/internal-users.controller";
import { OrganisationAccessService, type OrganisationAccess } from "./organisation-access.service";

export class AccessQueryDto extends ZodDto(
  z.object({ product: z.string().trim().regex(/^[a-z][a-z0-9_]{1,30}$/, "Not a product code") }),
) {}

/**
 * GET /v1/organisations/:id/access?product=kyb: for product backends, service tokens only (client credentials; the client
 * must be listed in INTERNAL_CLIENTS). A person's token is refused with 403, so customers cannot probe other organisations.
 * One query. Products may cache the answer for 60 seconds.
 */
@Controller({ path: "organisations", version: "1" })
export class OrganisationAccessController {
  constructor(private readonly access: OrganisationAccessService) {}

  @Get(":id/access")
  get(@Param("id", new ParseUUIDPipe()) id: string, @Query() query: AccessQueryDto, @CurrentUser() caller: AuthUser): Promise<OrganisationAccess> {
    if (!isInternalClient(caller)) throw new ForbiddenException("Only DocFlow services may call this");
    return this.access.access(id, query.product);
  }
}
