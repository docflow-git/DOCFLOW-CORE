import { Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from "@nestjs/common";
import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Pagination, type PaginationQuery } from "../../common/decorators/pagination.decorator";
import type { AuthUser } from "../auth/auth.types";
import { Roles } from "../auth/roles.decorator";
import { ListEmailOutboxQueryDto } from "./email-outbox.dto";
import { EmailOutboxService } from "./email-outbox.service";

/** /v1/admin/email-outbox: platform_admin and support can look; only platform_admin can resend. */
@Controller({ path: "admin/email-outbox", version: "1" })
export class EmailOutboxController {
  constructor(private readonly emails: EmailOutboxService) {}

  /** GET /v1/admin/email-outbox?status=&kind=&q=&orgId=&from=&to=&page=1&limit=50, newest first. */
  @Get()
  list(@Query() query: ListEmailOutboxQueryDto, @Pagination({ defaultLimit: 50, maxLimit: 200 }) p: PaginationQuery) {
    return this.emails.list(query, p);
  }

  /** GET /v1/admin/email-outbox/kinds: every email type that has been queued (for the filter box). */
  @Get("kinds")
  kinds() {
    return this.emails.kinds();
  }

  @Get(":id")
  get(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.emails.get(id);
  }

  /** POST /v1/admin/email-outbox/:id/retry: failed -> pending, sent again within seconds. */
  @Post(":id/retry")
  @Roles("platform_admin")
  @HttpCode(200)
  retry(@CurrentUser() actor: AuthUser, @Param("id", new ParseUUIDPipe()) id: string) {
    return this.emails.resend(actor, id);
  }
}
