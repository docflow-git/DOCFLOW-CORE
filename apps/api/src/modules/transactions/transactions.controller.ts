import { Controller, Get, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { Pagination, type PaginationQuery } from "../../common/decorators/pagination.decorator";
import { ListTransactionsQueryDto } from "./transactions.dto";
import { TransactionsService } from "./transactions.service";

/** /v1/admin/transactions: read-only. docflow-admin tokens only (platform_admin or support). Rows are written by Stripe's webhook. */
@Controller({ path: "admin/transactions", version: "1" })
export class TransactionsController {
  constructor(private readonly transactions: TransactionsService) {}

  /** GET /v1/admin/transactions?status=paid,failed&orgId=&productCode=&q=&from=&to=&page=1&limit=20, newest invoice first. */
  @Get()
  list(@Query() query: ListTransactionsQueryDto, @Pagination({ defaultLimit: 20, maxLimit: 100 }) p: PaginationQuery) {
    return this.transactions.list(query, p);
  }

  /** GET /v1/admin/transactions/:id */
  @Get(":id")
  get(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.transactions.get(id);
  }
}
