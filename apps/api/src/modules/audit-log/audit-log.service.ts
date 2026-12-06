import { Injectable } from "@nestjs/common";
import type { PaginationQuery } from "../../common/decorators/pagination.decorator";
import type { AuditLogFilter, AuditLogPage, AuditLogView } from "./audit-log.dto";
import { AuditLogRepository, type AuditLogRow } from "./audit-log.repository";

export function toView(r: AuditLogRow): AuditLogView {
  return {
    id: r.id,
    occurredAt: r.occurredAt,
    action: r.action,
    actor: { type: r.actorType, id: r.actorId, email: r.actorEmail, ip: r.actorIp, userAgent: r.userAgent },
    target: { type: r.targetType, id: r.targetId },
    organisation: r.orgId ? { id: r.orgId, name: r.orgName ?? "", publicCode: r.orgCode ?? "" } : null,
    reason: r.reason,
    changes: r.changes,
    metadata: r.metadata,
    requestId: r.requestId,
  };
}

@Injectable()
export class AuditLogService {
  constructor(private readonly repo: AuditLogRepository) {}

  async list(filter: AuditLogFilter, p: PaginationQuery): Promise<AuditLogPage> {
    const { rows, total } = await this.repo.findPage(filter, p.limit, p.offset);
    return { items: rows.map(toView), page: p.page, limit: p.limit, total, totalPages: Math.max(1, Math.ceil(total / p.limit)) };
  }

  actions(): Promise<string[]> {
    return this.repo.distinctActions();
  }
}
