import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { Pagination, type PaginationQuery } from "../../common/decorators/pagination.decorator";
import { ListOrganisationsQueryDto } from "./organisations.dto";
import { AdminOrganisationsService } from "./admin-organisations.service";

/** /v1/admin/organisations: read-only. docflow-admin tokens only (the guard enforces it for every /admin path). */
@Controller({ path: "admin/organisations", version: "1" })
export class AdminOrganisationsController {
  constructor(private readonly organisations: AdminOrganisationsService) {}

  /** GET /v1/admin/organisations?status=active&q=acme&page=1&limit=20, newest first. */
  @Get()
  list(@Query() query: ListOrganisationsQueryDto, @Pagination({ defaultLimit: 20, maxLimit: 100 }) p: PaginationQuery) {
    return this.organisations.list(query, p);
  }

  @Get(":id")
  get(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.organisations.get(id);
  }
}
