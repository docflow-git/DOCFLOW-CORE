import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { PaginationQuery } from "../../common/decorators/pagination.decorator";
import type { AuthUser } from "../auth/auth.types";
import type { EmailOutboxDetail, EmailOutboxFilter, EmailOutboxPage, EmailOutboxView, EmailStatus } from "./email-outbox.dto";
import { EmailOutboxRepository, type EmailOutboxRow } from "./email-outbox.repository";

const SECRET_KEY = /url|link|token|secret|password|key|signature/i;
const LOOKS_LIKE_URL = /^[a-z][a-z0-9+.-]*:\/\//i;

/**
 * Template data that is safe to show: anything that looks like a secret, and every link (a hosted-invoice or password-reset
 * link can carry an access token), is left out.
 */
export function safeTemplateData(payload: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(payload)) {
    if (SECRET_KEY.test(k)) continue;
    if (typeof v === "string" && LOOKS_LIKE_URL.test(v)) continue;
    if (v && typeof v === "object" && !Array.isArray(v)) out[k] = safeTemplateData(v as Record<string, unknown>);
    else out[k] = v;
  }
  return out;
}

const statusOf = (s: EmailOutboxRow["status"]): EmailStatus => (s === "dead" ? "failed" : s);

export function toView(r: EmailOutboxRow): EmailOutboxView {
  return {
    id: r.id,
    kind: r.kind,
    to: r.toEmail,
    organisation: r.orgId ? { id: r.orgId, name: r.orgName ?? "", publicCode: r.orgCode ?? "" } : null,
    subscriptionId: r.subscriptionId,
    status: statusOf(r.status),
    attempts: r.attempts,
    maxAttempts: r.maxAttempts,
    nextAttemptAt: r.nextAttemptAt,
    lastError: r.lastError,
    messageId: r.messageId,
    createdAt: r.createdAt,
    sentAt: r.sentAt,
  };
}

@Injectable()
export class EmailOutboxService {
  constructor(private readonly repo: EmailOutboxRepository) {}

  async list(filter: EmailOutboxFilter, p: PaginationQuery): Promise<EmailOutboxPage> {
    const { rows, total } = await this.repo.findPage(filter, p.limit, p.offset);
    return { items: rows.map(toView), page: p.page, limit: p.limit, total, totalPages: Math.max(1, Math.ceil(total / p.limit)) };
  }

  async get(id: string): Promise<EmailOutboxDetail> {
    const row = await this.repo.findOne(id);
    if (!row) throw new NotFoundException("Email not found");
    return { ...toView(row), templateData: safeTemplateData(row.payload) };
  }

  kinds(): Promise<string[]> {
    return this.repo.distinctKinds();
  }

  /** Failed emails only. The worker picks the row up within seconds. */
  async resend(actor: AuthUser, id: string): Promise<EmailOutboxDetail> {
    const done = await this.repo.resend(id, actor);
    if (!done) {
      if (!(await this.repo.findOne(id))) throw new NotFoundException("Email not found");
      throw new ConflictException("Only failed emails can be resent");
    }
    return this.get(id);
  }
}
