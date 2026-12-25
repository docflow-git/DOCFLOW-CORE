import { BadRequestException } from "@nestjs/common";
import type { DataSource } from "typeorm";
import { z } from "zod";

/**
 * Transaction History of My DocFlow: paid and refunded transactions plus bank transfers that are not paid yet
 * (proformas of new orders and of renewals). One database query merges, filters, searches, sorts and pages both.
 *
 * An approved proforma is left out: its paid transaction already stands for it, so a bank transfer appears once.
 * Void proformas are left out. Unpaid proformas are never invoices: only this endpoint returns them, and
 * invoices() (totals, Recent payments) stays transactions-only.
 */
export const HISTORY_STATUSES = ["paid", "refunded", "awaiting_payment", "under_review", "rejected", "expired"] as const;
export type HistoryStatus = (typeof HISTORY_STATUSES)[number];

/** Proforma status in the database -> history status. approved and void are not listed. */
export const PROFORMA_HISTORY_STATUS: Record<string, HistoryStatus> = {
  open: "awaiting_payment",
  receipt_submitted: "under_review",
  awaiting_second_approval: "under_review",
  rejected: "rejected",
  expired: "expired",
};

export const HistoryQuery = z.object({
  status: z.enum(HISTORY_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export interface HistoryRow {
  kind: "transaction" | "proforma";
  id: string;
  number: string | null;
  status: HistoryStatus;
  product: string;
  date: string;
  amount: string;
  currency: string;
  paymentMethod: string;
  proformaId: string | null;
  hostedInvoiceUrl: string | null;
  invoicePdfUrl: string | null;
  receiptUrl: string | null;
  rejectionReason: string | null;
}

const listed = Object.keys(PROFORMA_HISTORY_STATUS);
const statusCase = `CASE p.status ${Object.entries(PROFORMA_HISTORY_STATUS).map(([db, h]) => `WHEN '${db}' THEN '${h}'`).join(" ")} END`;

/** Product display names come from the catalogue (products, plans), never from code. */
export const HISTORY_SQL = `
WITH items AS (
  SELECT 'transaction'::text AS kind, t.id::text AS id, COALESCE(t.core_invoice_number, t.invoice_number) AS number, t.status::text AS status,
         COALESCE(pr.name, t.product_code, 'DocFlow') || COALESCE(' · ' || t.plan_name, '') AS product,
         t.issued_at AS date, t.amount_due::text AS amount, t.currency, t.payment_method AS "paymentMethod", t.proforma_id::text AS "proformaId",
         t.hosted_invoice_url AS "hostedInvoiceUrl", t.invoice_pdf_url AS "invoicePdfUrl", t.receipt_url AS "receiptUrl", NULL::text AS "rejectionReason"
    FROM transactions t LEFT JOIN products pr ON pr.code = t.product_code
   WHERE t.org_id = $1 AND t.status IN ('paid', 'refunded')
  UNION ALL
  SELECT 'proforma', p.id::text, p.number, ${statusCase},
         COALESCE((SELECT string_agg(DISTINCT pr.name || COALESCE(' · ' || pl.name, ''), ', ')
                     FROM proforma_lines l JOIN products pr ON pr.code = l.product_code
                     LEFT JOIN subscriptions s ON s.id = l.subscription_id LEFT JOIN plans pl ON pl.id = s.plan_id
                    WHERE l.proforma_id = p.id), 'Bank transfer'),
         p.created_at, p.amount_due::text, 'AED', 'bank_transfer', p.id::text, NULL, NULL, NULL,
         CASE WHEN p.status = 'rejected' THEN (SELECT d.comment FROM finance_decisions d WHERE d.proforma_id = p.id AND d.decision = 'reject' ORDER BY d.created_at DESC LIMIT 1) END
    FROM proformas p
   WHERE p.org_id = $1 AND p.status IN (${listed.map((s) => `'${s}'`).join(", ")})
)
SELECT *, count(*) OVER ()::int AS "totalCount" FROM items
 WHERE ($2::text IS NULL OR status = $2)
   AND ($3::text IS NULL OR number ILIKE $3 ESCAPE '\\' OR product ILIKE $3 ESCAPE '\\')
 ORDER BY date DESC, id
 LIMIT $4 OFFSET $5`;

const like = (q?: string) => (q ? `%${q.replace(/[\\%_]/g, "\\$&")}%` : null);

export async function transactionHistory(ds: Pick<DataSource, "query">, orgId: string, query: unknown) {
  const parsed = HistoryQuery.safeParse(query ?? {});
  if (!parsed.success) throw new BadRequestException({ message: "Invalid filter", code: "INVALID_QUERY" });
  const { status, q, page, pageSize } = parsed.data;
  const rows: (HistoryRow & { totalCount: number })[] = await ds.query(HISTORY_SQL, [orgId, status ?? null, like(q), pageSize, (page - 1) * pageSize]);
  return {
    items: rows.map(({ totalCount: _t, ...r }) => r as HistoryRow),
    total: rows[0]?.totalCount ?? 0,
    page, pageSize,
  };
}
