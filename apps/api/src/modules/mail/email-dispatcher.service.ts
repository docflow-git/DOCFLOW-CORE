import { Injectable, Logger, OnApplicationShutdown, OnModuleInit } from "@nestjs/common";
import { DataSource } from "typeorm";
import { MailService, type MailMessage } from "./mail.service";
import { renderMemberInvitationEmail, type MemberInvitationData } from "./templates/member-invitation";
import { renderBillingNoticeEmail, type BillingNoticeData } from "./templates/billing-notice";
import { renderPaymentSuccessEmail, type PaymentSuccessData } from "./templates/payment-success";

interface Due {
  id: string; kind: string; to_email: string; payload: PaymentSuccessData | MemberInvitationData | BillingNoticeData; attempts: number; max_attempts: number;
}

/** Payload fields that carry a secret (an invitation token in a link): removed once the email has been sent. */
const SENT_SCRUB: Record<string, string[]> = { member_invitation: ["acceptUrl"] };

/** Seconds to wait after the Nth failed try: 30 s, 1 min, 2 min, 4 min ... */
export const retryDelaySeconds = (failedAttempts: number) => 30 * 2 ** Math.max(0, failedAttempts - 1);

const POLL_MS = 10_000;
const PDF_TIMEOUT_MS = 15_000;

/**
 * Sends the emails waiting in `email_outbox`. Several API instances can run it at once: a row is claimed with
 * FOR UPDATE SKIP LOCKED and a 2-minute lock. A failure is saved (attempts, last_error) and retried with backoff;
 * after max_attempts the row becomes 'dead' and stays visible for support.
 */
@Injectable()
export class EmailDispatcher implements OnModuleInit, OnApplicationShutdown {
  private readonly log = new Logger("EmailDispatcher");
  private timer?: NodeJS.Timeout;
  private busy = false;

  /** Downloads Stripe's invoice PDF. A property, not a constructor argument (Nest would try to inject it); tests replace it. */
  fetchPdf: (url: string, signal: AbortSignal) => Promise<Response> = (url, signal) => fetch(url, { signal });

  constructor(
    private readonly ds: DataSource,
    private readonly mail: MailService,
  ) {}

  onModuleInit() {
    if (process.env.QUEUES_DISABLED === "true") return; // tests and one-off scripts
    this.timer = setInterval(() => void this.tick(), POLL_MS);
    this.timer.unref();
    void this.tick(); // do not wait 10 s after a restart
  }

  onApplicationShutdown() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      while ((await this.runOnce()) > 0) { /* keep going while there is work */ }
    } catch (e) {
      this.log.error(e instanceof Error ? e.message : String(e));
    } finally {
      this.busy = false;
    }
  }

  /** Sends one batch (up to 5 emails: each may wait for Azure, and a claimed row is locked for 2 minutes). Returns how many it picked up. */
  async runOnce(): Promise<number> {
    // WITH ... SELECT so TypeORM answers with plain rows (a bare UPDATE ... RETURNING comes back as [rows, rowCount]).
    const due: Due[] = await this.ds.query(
      `WITH due AS (
         SELECT id FROM email_outbox
          WHERE status = 'pending' AND next_attempt_at <= now() AND (locked_until IS NULL OR locked_until < now())
          ORDER BY seq LIMIT 5 FOR UPDATE SKIP LOCKED
       ), claimed AS (
         UPDATE email_outbox e SET locked_until = now() + interval '2 minutes' FROM due WHERE e.id = due.id
         RETURNING e.id, e.kind, e.to_email, e.payload, e.attempts, e.max_attempts, e.seq
       ) SELECT id, kind, to_email, payload, attempts, max_attempts FROM claimed ORDER BY seq`,
    );

    for (const row of due) {
      try {
        const messageId = await this.mail.send(await this.build(row));
        await this.ds.query(
          `UPDATE email_outbox SET status='sent', sent_at=now(), message_id=$2, locked_until=NULL, last_error=NULL, attempts=attempts+1,
                  payload = payload - $3::text[]
            WHERE id=$1`,
          [row.id, messageId, SENT_SCRUB[row.kind] ?? []],
        );
        this.log.log(`Sent ${row.kind} to ${row.to_email}`);
      } catch (e) {
        const message = (e instanceof Error ? e.message : String(e)).slice(0, 500);
        const failed = row.attempts + 1;
        await this.ds.query(
          `UPDATE email_outbox SET attempts=$2, last_error=$3, locked_until=NULL,
                  status = CASE WHEN $2 >= max_attempts THEN 'dead' ELSE 'pending' END,
                  next_attempt_at = now() + ($4 || ' seconds')::interval
            WHERE id=$1`,
          [row.id, failed, message, String(retryDelaySeconds(failed))],
        );
        this.log.warn(`${row.kind} to ${row.to_email} failed (try ${failed}/${row.max_attempts}): ${message}`);
      }
    }
    return due.length;
  }

  private async build(row: Due): Promise<MailMessage> {
    if (row.kind === "member_invitation") {
      return { to: row.to_email, ...renderMemberInvitationEmail(row.payload as MemberInvitationData) };
    }
    if (row.kind === "billing_notice") {
      return { to: row.to_email, ...renderBillingNoticeEmail(row.payload as BillingNoticeData) };
    }
    if (row.kind !== "payment_success") throw new Error(`Unknown email kind ${row.kind}`);
    const payload = row.payload as PaymentSuccessData;
    const { subject, html, text } = renderPaymentSuccessEmail(payload);
    const msg: MailMessage = { to: row.to_email, subject, html, text };

    // The invoice PDF is a bonus: if Stripe's file cannot be fetched the email still goes out, with the "View invoice" link.
    if (payload.invoicePdfUrl) {
      try {
        const res = await this.fetchPdf(payload.invoicePdfUrl, AbortSignal.timeout(PDF_TIMEOUT_MS));
        if (res.ok) msg.attachments = [{ filename: `Invoice-${payload.invoiceNumber}.pdf`, content: Buffer.from(await res.arrayBuffer()), contentType: "application/pdf" }];
        else this.log.warn(`Invoice PDF not attached (HTTP ${res.status})`);
      } catch (e) {
        this.log.warn(`Invoice PDF not attached: ${e instanceof Error ? e.message : e}`);
      }
    }
    return msg;
  }
}
