import { Injectable, NotFoundException } from "@nestjs/common";
import type { PaginationQuery } from "../../common/decorators/pagination.decorator";
import type { TransactionFilter, TransactionPage, TransactionView } from "./transactions.dto";
import { TransactionsRepository, type TransactionRow } from "./transactions.repository";

/**
 * Stripe's receipt PDF is the receipt page URL with "/pdf" before the query string. That pattern is not in Stripe's docs
 * (checked on a real receipt: HTTP 200, application/pdf), so the page URL is always returned as well.
 */
export function receiptPdfUrl(url: string | null): string | null {
  if (!url) return null;
  const [path, query] = url.split("?", 2);
  return `${path!.replace(/\/+$/, "")}/pdf${query !== undefined ? `?${query}` : ""}`;
}

export function toView(r: TransactionRow): TransactionView {
  return {
    id: r.id,
    invoiceNumber: r.invoiceNumber,
    status: r.status,
    organisation: { id: r.orgId, name: r.orgName, publicCode: r.orgCode },
    product: { code: r.productCode },
    plan: { name: r.planName },
    subscriptionId: r.subscriptionId,
    amount: { currency: r.currency, due: r.amountDue, paid: r.amountPaid, tax: r.taxAmount },
    billingReason: r.billingReason,
    attemptCount: r.attemptCount,
    failureReason: r.failureReason,
    period: { start: r.periodStart, end: r.periodEnd },
    issuedAt: r.issuedAt,
    paidAt: r.paidAt,
    invoice: { hostedUrl: r.hostedInvoiceUrl, pdfUrl: r.invoicePdfUrl },
    receipt: { url: r.receiptUrl, pdfUrl: receiptPdfUrl(r.receiptUrl) },
    stripeInvoiceId: r.stripeInvoiceId,
  };
}

@Injectable()
export class TransactionsService {
  constructor(private readonly repo: TransactionsRepository) {}

  async list(filter: TransactionFilter, p: PaginationQuery): Promise<TransactionPage> {
    const { rows, total } = await this.repo.findPage(filter, p.limit, p.offset);
    return { items: rows.map(toView), page: p.page, limit: p.limit, total, totalPages: Math.max(1, Math.ceil(total / p.limit)) };
  }

  async get(id: string): Promise<TransactionView> {
    const row = await this.repo.findById(id);
    if (!row) throw new NotFoundException("Transaction not found");
    return toView(row);
  }
}
