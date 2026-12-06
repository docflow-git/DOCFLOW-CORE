import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";
import { ACTOR_TYPES, TARGET_TYPES, type ActorType, type TargetType } from "./audit-log.entity";

/** "" (an empty box in a filter form) means "not set". */
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

/**
 * GET /v1/admin/audit-log?q=&action=subscription.&actorType=stripe&targetType=subscription&orgId=&from=2026-12-01&to=2026-12-31&page=1&limit=50
 * (page and limit are read by @Pagination.)
 */
export class ListAuditLogQueryDto extends ZodDto(
  z.object({
    /** Matches action, actor email or id, target id, reason, or organisation name. */
    q: z.preprocess(blank, z.string().trim().max(100).optional()),
    /** An exact action ("plan.published") or a prefix ending in a dot ("plan."). */
    action: z.preprocess(blank, z.string().trim().toLowerCase().regex(/^[a-z_]+(\.([a-z_]+)?)?$/, "Not an action").optional()),
    actorType: z.preprocess(blank, z.enum(ACTOR_TYPES).optional()),
    targetType: z.preprocess(blank, z.enum(TARGET_TYPES).optional()),
    orgId: z.preprocess(blank, z.string().uuid().optional()),
    /** First and last day, inclusive, in Dubai time. */
    from: z.preprocess(blank, day.optional()),
    to: z.preprocess(blank, day.optional()),
  }),
) {}

export interface AuditLogFilter {
  q?: string;
  action?: string;
  actorType?: ActorType;
  targetType?: TargetType;
  orgId?: string;
  from?: string;
  to?: string;
}

export interface AuditLogView {
  id: string;
  occurredAt: Date;
  action: string;
  actor: { type: ActorType; id: string; email: string | null; ip: string | null; userAgent: string | null };
  target: { type: TargetType; id: string };
  organisation: { id: string; name: string; publicCode: string } | null;
  reason: string | null;
  changes: Record<string, unknown>;
  metadata: Record<string, unknown>;
  requestId: string | null;
}

export interface AuditLogPage {
  items: AuditLogView[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
