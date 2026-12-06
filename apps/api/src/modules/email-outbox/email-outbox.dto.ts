import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";

/** "" (an empty box in a filter form) means "not set". */
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

/** What the admin sees. The table stores pending | sent | dead; "dead" (gave up after max attempts) is shown as "failed". */
export const EMAIL_STATUSES = ["pending", "sent", "failed"] as const;
export type EmailStatus = (typeof EMAIL_STATUSES)[number];

/** GET /v1/admin/email-outbox?status=failed&kind=payment_success&q=ali@&orgId=&from=2026-12-01&to=2026-12-31&page=1&limit=50 */
export class ListEmailOutboxQueryDto extends ZodDto(
  z.object({
    status: z.preprocess(blank, z.enum(EMAIL_STATUSES).optional()),
    kind: z.preprocess(blank, z.string().trim().regex(/^[a-z_]+$/, "Not an email type").optional()),
    /** Part of the recipient address, or of the organisation's name or code. */
    q: z.preprocess(blank, z.string().trim().max(100).optional()),
    orgId: z.preprocess(blank, z.string().uuid().optional()),
    /** First and last day (of creation), inclusive, in Dubai time. */
    from: z.preprocess(blank, day.optional()),
    to: z.preprocess(blank, day.optional()),
  }),
) {}

export interface EmailOutboxFilter {
  status?: EmailStatus;
  kind?: string;
  q?: string;
  orgId?: string;
  from?: string;
  to?: string;
}

export interface EmailOutboxView {
  id: string;
  kind: string;
  to: string;
  organisation: { id: string; name: string; publicCode: string } | null;
  subscriptionId: string | null;
  status: EmailStatus;
  attempts: number;
  maxAttempts: number;
  nextAttemptAt: Date;
  lastError: string | null;
  messageId: string | null;
  createdAt: Date;
  sentAt: Date | null;
}

export interface EmailOutboxDetail extends EmailOutboxView {
  /** The data the template was filled with, minus secrets and any link (links can carry access tokens). */
  templateData: Record<string, unknown>;
}

export interface EmailOutboxPage {
  items: EmailOutboxView[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
