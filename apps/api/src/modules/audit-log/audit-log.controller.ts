import { Controller, Get, Query } from "@nestjs/common";
import { Pagination, type PaginationQuery } from "../../common/decorators/pagination.decorator";
import { ListAuditLogQueryDto } from "./audit-log.dto";
import { AuditLogService } from "./audit-log.service";

/** /v1/admin/audit-log: read-only. docflow-admin tokens only (platform_admin or support). Nothing here can change or delete history. */
@Controller({ path: "admin/audit-log", version: "1" })
export class AuditLogController {
  constructor(private readonly audit: AuditLogService) {}

  /** GET /v1/admin/audit-log?q=&action=&actorType=&targetType=&orgId=&from=&to=&page=1&limit=50, newest first. */
  @Get()
  list(@Query() query: ListAuditLogQueryDto, @Pagination({ defaultLimit: 50, maxLimit: 200 }) p: PaginationQuery) {
    return this.audit.list(query, p);
  }

  /** GET /v1/admin/audit-log/actions: every action that appears in the log (for the filter box). */
  @Get("actions")
  actions() {
    return this.audit.actions();
  }
}
