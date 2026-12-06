import { z } from "zod";
import { ZodDto } from "../../common/pipes/zod-dto";
import { TRANSACTION_STATUSES, type TransactionStatus } from "./transaction.entity";

/** "" (an empty box in a filter form) means "not set". */
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

/**
 * GET /v1/admin/transactions?status=paid,failed&orgId=&productCode=kyb&q=&from=2026-12-01&to=2026-12-31&page=1&limit=20
 * (page and limit are read by @Pagination.)
 */
export class ListTransactionsQueryDto extends ZodDto(
  z.object({
    /** One status or a comma-separated list. */
    status: z.preprocess(
      (v) => (typeof v === "string" && v.trim() !== "" ? v.split(",").map((s) => s.trim()).filter(Boolean) : undefined),
      z.array(z.enum(TRANSACTION_STATUSES)).optional(),
    ),
    orgId: z.preprocess(blank, z.string().uuid().optional()),
    productCode: z.preprocess(blank, z.string().trim().regex(/^[a-z][a-z0-9_]{1,30}$/, "Not a product code").optional()),
    /** Matches invoice number, Stripe invoice id, organisation name or code, or plan name. */
    q: z.preprocess(blank, z.string().trim().max(100).optional()),
    /** First and last day (invoice date), inclusive, in Dubai time. */
    from: z.preprocess(blank, day.optional()),
    to: z.preprocess(blank, day.optional()),
  }),
) {}

export interface TransactionFilter {
  status?: TransactionStatus[];
  orgId?: string;
  productCode?: string;
  q?: string;
  from?: string;
  to?: string;
}

export interface TransactionView {
  id: string;
  invoiceNumber: string | null;
  status: TransactionStatus;
  organisation: { id: string; name: string; publicCode: string };
  product: { code: string };
  plan: { name: string };
  subscriptionId: string | null;
  /** Decimal strings ("99.00"), never numbers. */
  amount: { currency: string; due: string; paid: string; tax: string };
  /** subscription_create (first payment), subscription_cycle (renewal), ... */
  billingReason: string | null;
  attemptCount: number;
  failureReason: string | null;
  period: { start: Date | null; end: Date | null };
  issuedAt: Date;
  paidAt: Date | null;
  /** Stripe-hosted invoice page and the invoice PDF: the admin opens or downloads these directly. */
  invoice: { hostedUrl: string | null; pdfUrl: string | null };
  /** The card-payment receipt (paid transactions only): Stripe's receipt page, and a direct PDF of it. */
  receipt: { url: string | null; pdfUrl: string | null };
  stripeInvoiceId: string;
}

export interface TransactionPage {
  items: TransactionView[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
