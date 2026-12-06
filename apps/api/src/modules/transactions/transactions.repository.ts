import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { EntityManager, Repository } from "typeorm";
import { Transaction, type TransactionStatus } from "./transaction.entity";
import type { TransactionFilter } from "./transactions.dto";

/** One transaction joined with the organisation's name. */
export interface TransactionRow extends Transaction {
  orgName: string;
  orgCode: string;
}

/** What the webhook writes. Money is already a decimal string. */
export interface TransactionInput {
  stripeInvoiceId: string;
  invoiceNumber: string | null;
  orgId: string;
  subscriptionId: string;
  stripeSubscriptionId: string;
  productCode: string;
  planName: string;
  status: TransactionStatus;
  billingReason: string | null;
  currency: string;
  amountDue: string;
  amountPaid: string;
  taxAmount: string;
  attemptCount: number;
  failureReason: string | null;
  periodStart: Date | null;
  periodEnd: Date | null;
  issuedAt: Date;
  paidAt: Date | null;
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
  receiptUrl: string | null;
  /** Unix seconds of the Stripe event. */
  eventCreated: number;
}

const SELECT = `
  t.id, t.stripe_invoice_id AS "stripeInvoiceId", t.invoice_number AS "invoiceNumber",
  t.org_id AS "orgId", t.subscription_id AS "subscriptionId", t.stripe_subscription_id AS "stripeSubscriptionId",
  t.product_code AS "productCode", t.plan_name AS "planName", t.status, t.billing_reason AS "billingReason", t.currency,
  t.amount_due AS "amountDue", t.amount_paid AS "amountPaid", t.tax_amount AS "taxAmount",
  t.attempt_count AS "attemptCount", t.failure_reason AS "failureReason",
  t.period_start AS "periodStart", t.period_end AS "periodEnd", t.issued_at AS "issuedAt", t.paid_at AS "paidAt",
  t.hosted_invoice_url AS "hostedInvoiceUrl", t.invoice_pdf_url AS "invoicePdfUrl", t.receipt_url AS "receiptUrl",
  t.last_event_at AS "lastEventAt", t.created_at AS "createdAt", t.updated_at AS "updatedAt",
  o.name AS "orgName", o.public_code AS "orgCode"`;

const FROM = `FROM transactions t JOIN organisations o ON o.id = t.org_id`;
const TZ = "Asia/Dubai";

/** WHERE clause + parameters. Every value is a bound parameter; search text is escaped so it is never a pattern. */
export function buildWhere(f: TransactionFilter): { sql: string; params: unknown[] } {
  const where: string[] = [];
  const params: unknown[] = [];
  const bind = (v: unknown) => `$${params.push(v)}`;

  if (f.status?.length) where.push(`t.status = ANY(${bind(f.status)}::text[])`);
  if (f.orgId) where.push(`t.org_id = ${bind(f.orgId)}::uuid`);
  if (f.productCode) where.push(`t.product_code = ${bind(f.productCode)}`);
  if (f.from) where.push(`t.issued_at >= (${bind(f.from)}::date::timestamp AT TIME ZONE '${TZ}')`);
  if (f.to) where.push(`t.issued_at < ((${bind(f.to)}::date + 1)::timestamp AT TIME ZONE '${TZ}')`);
  if (f.q) {
    const like = bind(`%${f.q.replace(/[\\%_]/g, "\\$&")}%`);
    where.push(`(t.invoice_number ILIKE ${like} OR t.stripe_invoice_id ILIKE ${like} OR o.name ILIKE ${like} OR o.public_code ILIKE ${like} OR t.plan_name ILIKE ${like})`);
  }
  return { sql: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

/** All database access for transactions. */
@Injectable()
export class TransactionsRepository {
  constructor(@InjectRepository(Transaction) private readonly repo: Repository<Transaction>) {}

  async findPage(filter: TransactionFilter, limit: number, offset: number): Promise<{ rows: TransactionRow[]; total: number }> {
    const { sql: where, params } = buildWhere(filter);
    const [{ total }] = await this.repo.query(`SELECT count(*)::int AS total ${FROM} ${where}`, params);
    const rows: TransactionRow[] = await this.repo.query(
      `SELECT ${SELECT} ${FROM} ${where} ORDER BY t.issued_at DESC, t.id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );
    return { rows, total };
  }

  async findById(id: string): Promise<TransactionRow | null> {
    const rows: TransactionRow[] = await this.repo.query(`SELECT ${SELECT} ${FROM} WHERE t.id = $1`, [id]);
    return rows[0] ?? null;
  }

  /**
   * Insert the invoice, or update its row. Two guards keep the row right when Stripe's events arrive out of order:
   *  - an event older than the one that wrote the row is ignored
   *  - a paid invoice never goes back to open or failed (events sent in the same second can arrive in either order)
   * Returns true when the row was written, false when the guards skipped it. Call it inside the webhook's transaction.
   */
  async upsert(m: Pick<EntityManager, "query">, t: TransactionInput): Promise<boolean> {
    const rows: { id: string }[] = await m.query(
      `INSERT INTO transactions
         (stripe_invoice_id, invoice_number, org_id, subscription_id, stripe_subscription_id, product_code, plan_name, status, billing_reason,
          currency, amount_due, amount_paid, tax_amount, attempt_count, failure_reason, period_start, period_end, issued_at, paid_at,
          hosted_invoice_url, invoice_pdf_url, receipt_url, last_event_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,to_timestamp($23::double precision))
       ON CONFLICT (stripe_invoice_id) DO UPDATE SET
         invoice_number = COALESCE(EXCLUDED.invoice_number, transactions.invoice_number),
         status = EXCLUDED.status, billing_reason = EXCLUDED.billing_reason,
         amount_due = EXCLUDED.amount_due, amount_paid = EXCLUDED.amount_paid, tax_amount = EXCLUDED.tax_amount,
         attempt_count = EXCLUDED.attempt_count, failure_reason = EXCLUDED.failure_reason,
         period_start = EXCLUDED.period_start, period_end = EXCLUDED.period_end, paid_at = EXCLUDED.paid_at,
         hosted_invoice_url = COALESCE(EXCLUDED.hosted_invoice_url, transactions.hosted_invoice_url),
         invoice_pdf_url = COALESCE(EXCLUDED.invoice_pdf_url, transactions.invoice_pdf_url),
         receipt_url = COALESCE(EXCLUDED.receipt_url, transactions.receipt_url),
         last_event_at = EXCLUDED.last_event_at, updated_at = now()
       WHERE transactions.last_event_at <= EXCLUDED.last_event_at
         AND NOT (transactions.status = 'paid' AND EXCLUDED.status IN ('open', 'failed'))
       RETURNING id`,
      [
        t.stripeInvoiceId, t.invoiceNumber, t.orgId, t.subscriptionId, t.stripeSubscriptionId, t.productCode, t.planName, t.status, t.billingReason,
        t.currency, t.amountDue, t.amountPaid, t.taxAmount, t.attemptCount, t.failureReason, t.periodStart, t.periodEnd, t.issuedAt, t.paidAt,
        t.hostedInvoiceUrl, t.invoicePdfUrl, t.receiptUrl, t.eventCreated,
      ],
    );
    return rows.length > 0;
  }
}
