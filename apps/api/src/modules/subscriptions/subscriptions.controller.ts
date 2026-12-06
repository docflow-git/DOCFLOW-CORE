import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { Pagination, type PaginationQuery } from "../../common/decorators/pagination.decorator";
import { ListSubscriptionsQueryDto } from "./subscriptions.dto";
import { SubscriptionsService } from "./subscriptions.service";

/** /v1/admin/subscriptions: read-only. docflow-admin tokens only (platform_admin or support). Subscriptions are created by checkout and kept up to date by Stripe's webhook. */
@Controller({ path: "admin/subscriptions", version: "1" })
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  /** GET /v1/admin/subscriptions?status=active&productCode=kyb&orgId=...&q=...&page=1&limit=20, newest first. */
  @Get()
  list(@Query() query: ListSubscriptionsQueryDto, @Pagination({ defaultLimit: 20, maxLimit: 100 }) p: PaginationQuery) {
    return this.subscriptions.list(query, p);
  }

  @Get(":id")
  get(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.subscriptions.get(id);
  }
}
