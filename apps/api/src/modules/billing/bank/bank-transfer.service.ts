import { Injectable } from "@nestjs/common";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { DataSource, EntityManager } from "typeorm";
import { z } from "zod";
import { firstRow } from "../../../common/utils/db";
import type { AuthUser } from "../../auth/auth.types";
import { StorageService } from "../../storage/storage.service";
import { auditStaff, auditAuto } from "../audit";
import { BillingAccessService, type Owner } from "../billing-access.service";
import { conflict, notFound, notYours, unprocessable } from "../billing-errors";
import { myDocflowLink, ownerEmail, queueNotice } from "../billing-mail";
import { BillingSettingsService } from "../billing-settings.service";
import { fromFils, mulDiv, toFils } from "../pricing/money";
import { FulfilmentService, type ItemRow } from "../orders/fulfilment.service";
import { WalletService } from "../wallet/wallet.service";
import { RECEIPT_TYPES, scanReceipt, sniffType } from "./receipt-scanner";
import { itemRows, type ProformaRowOut, type StoredLine } from "./proforma-rows";
import { toRule, type CouponRow } from "../coupons/coupons.service";
import { inScope, itemMatches } from "../pricing/pricing";

const REF_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
/** Unique, non-sequential payment reference the customer writes on the transfer. */
export const paymentRef = () => "DFP-" + Array.from(randomBytes(12), (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("").slice(0, 10);

/** Bank lines copied onto a proforma, for the payment email. Empty values are left out. */
export function bankNoticeRows(details: Record<string, unknown> | null | undefined): [string, string][] {
  return Object.entries(details ?? {}).flatMap(([k, v]) => (typeof v === "string" && v.trim() ? [[k, v.trim()] as [string, string]] : []));
}

export const ReceiptFields = z.object({
  claimedAmount: z.string().regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter the amount you transferred, for example 1250.00"),
  claimedReference: z.string().trim().max(60).optional(),
  payerName: z.string().trim().max(120).optional(),
}).strict();
export const ApproveInput = z.object({
  amountConfirmed: z.string().regex(/^\d{1,9}(\.\d{1,2})?$/),
  referenceMatched: z.boolean(),
  comment: z.string().trim().max(500).optional(),
  creditExcess: z.boolean().default(false),
}).strict();
export const RejectInput = z.object({ comment: z.string().trim().min(3).max(500) }).strict();

interface ProformaRow {
  id: string; number: string; public_ref: string; kind: "order" | "renewal"; order_id: string | null; org_id: string; amount_due: string; vat_amount: string; net_amount: string;
  status: string; valid_until: Date; renewal_date: string | null; bank_details: Record<string, unknown>; approved_at: Date | null; created_at: Date;
}

/**
 * Bank transfer, handled entirely by Core (no Stripe object is ever created). Core issues the proforma with a unique reference,
 * the customer uploads a receipt and states the amount (a claim, not proof), finance matches reference / amount / currency / payer,
 * and only an approval opens the products. Approvals are audited and idempotent; large ones need a second approver.
 */
@Injectable()
export class BankTransferService {
  constructor(
    private readonly ds: DataSource, private readonly settings: BillingSettingsService, private readonly access: BillingAccessService, private readonly fulfilment: FulfilmentService,
    private readonly wallet: WalletService, private readonly storage: StorageService,
  ) {}

  // ---------- Issue ----------

  async issueOrderProforma(m: EntityManager, order: { id: string; org_id: string; due_now: string; expires_at: Date; public_ref: string }, items: ItemRow[], _owner?: Owner) {
    const s = await this.settings.get(m);
    if (!Object.keys(s.bankDetails).length) throw unprocessable("BANK_NOT_CONFIGURED", "Bank transfer is not available right now. Please pay by card.");
    const due = toFils(order.due_now);
    const lines = items.map((it) => {
      const total = toFils(it.total); const charge = toFils(it.charge_amount);
      const vat = total === 0 ? 0 : mulDiv(toFils(it.vat), charge, total);
      return { it, total: charge, vat, net: charge - vat };
    });
    const vat = lines.reduce((x, l) => x + l.vat, 0);
    const number = await this.settings.nextNumber(m, "proforma");
    const [p] = await m.query(
      `INSERT INTO proformas (number, public_ref, kind, order_id, org_id, net_amount, vat_amount, amount_due, valid_until, bank_details)
       VALUES ($1,$2,'order',$3,$4,$5,$6,$7,$8,$9::jsonb) RETURNING *`,
      [number, paymentRef(), order.id, order.org_id, fromFils(due - vat), fromFils(vat), fromFils(due), order.expires_at, JSON.stringify(s.bankDetails)],
    );
    for (const l of lines) {
      if (l.total <= 0) continue;
      await m.query(`INSERT INTO proforma_lines (proforma_id, order_item_id, subscription_id, product_code, description, net, vat, total) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [p.id, l.it.id, l.it.subscription_id, l.it.product_code, `${l.it.product_code} (${l.it.billing_interval === "year" ? "yearly" : "monthly"})`, fromFils(l.net), fromFils(l.vat), fromFils(l.total)]);
    }
    const who = await ownerEmail(m, order.org_id);
    await queueNotice(m, {
      dedupeKey: `proforma_issued:${p.id}`, to: who.to, orgId: order.org_id,
      notice: {
        subject: `Your DocFlow proforma ${number}`, heading: "Your proforma invoice is ready", tone: "info",
        paragraphs: [`Hello ${who.name}, thank you for your order. Please transfer the amount below to our bank account and write the payment reference on the transfer.`, "When the transfer is done, upload the receipt in My DocFlow. Your products open as soon as our finance team confirms the payment."],
        highlight: { label: "Amount to transfer", value: `AED ${p.amount_due}`, note: `Payment reference: ${p.public_ref}` },
        rowsTitle: "Bank details",
        rows: [["Proforma", number], ["Payment reference", p.public_ref], ["Valid until", new Date(p.valid_until).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Dubai" })], ...bankNoticeRows(p.bank_details)],
        ctaUrl: myDocflowLink(`/products/checkout/bank-transfer?proforma=${p.id}`), ctaLabel: "Upload your receipt",
        footnote: "Without the payment reference we cannot match your transfer.",
      },
    });
    return p as ProformaRow;
  }

  // ---------- Customer ----------

  async proformaFor(user: AuthUser, id: string) {
    const p = await this.ownedProforma(user, id);
    const [receipt] = await this.ds.query(`SELECT id, original_name AS "originalName", claimed_amount AS "claimedAmount", scan_status AS "scanStatus", uploaded_at AS "uploadedAt" FROM bank_receipts WHERE proforma_id = $1 ORDER BY uploaded_at DESC LIMIT 1`, [p.id]);
    const [rej] = await this.ds.query(`SELECT comment, created_at AS "at" FROM finance_decisions WHERE proforma_id = $1 AND decision = 'reject' ORDER BY created_at DESC LIMIT 1`, [p.id]);
    const lines = await this.ds.query(`SELECT product_code AS "productCode", description, net, vat, total FROM proforma_lines WHERE proforma_id = $1`, [p.id]);
    const [org] = await this.ds.query(`SELECT name, legal_name, address_line1, address_line2, city, emirate, po_box, country, trn FROM organisations WHERE id = $1`, [p.org_id]);
    const invoice = await this.invoiceRows(p, lines);
    const [paid] = await this.ds.query(
      `SELECT COALESCE(core_invoice_number, invoice_number) AS number, paid_at AS "paidAt" FROM transactions WHERE proforma_id = $1 AND status = 'paid' ORDER BY paid_at DESC LIMIT 1`, [p.id]);
    return {
      id: p.id, number: p.number, reference: p.public_ref, kind: p.kind, status: p.status, currency: "AED", amountDue: p.amount_due, vat: p.vat_amount, net: p.net_amount,
      validUntil: p.valid_until, issuedAt: p.created_at, bankDetails: p.bank_details, orderId: p.order_id, lines, receipt: receipt ?? null,
      billTo: org ? {
        name: org.legal_name || org.name,
        addressLines: [org.address_line1, org.address_line2, [org.po_box ? `PO Box ${org.po_box}` : null, org.city, org.emirate].filter(Boolean).join(", ")].filter((x: string | null) => x && x.trim()),
        trn: org.trn,
      } : null,
      rows: invoice.rows, totals: invoice.totals,
      /** The tax invoice issued when finance approved the transfer, or null. */
      invoice: p.status === "approved" && paid ? { number: paid.number, paidAt: paid.paidAt } : null,
      rejection: p.status === "rejected" && rej ? { comment: rej.comment, at: rej.at } : null,
    };
  }

  /**
   * The detailed table of a proforma: quantity, unit price, discount and VAT per line, like a tax invoice.
   * Order proformas are rebuilt from the order's stored lines (amounts before any wallet credit, which is shown as its own
   * line); renewal proformas have one row per renewed subscription.
   */
  private async invoiceRows(p: ProformaRow, lines: { description: string; net: string; vat: string; total: string }[]) {
    const rows: ProformaRowOut[] = [];
    let gross = 0, discount = 0, net = 0, vat = 0;
    if (p.kind === "order" && p.order_id) {
      const items = await this.ds.query(
        `SELECT oi.product_code, oi.plan_id, oi.billing_interval, oi.lines, oi.subtotal, oi.discount, oi.net, oi.vat, pr.name AS product_name
           FROM order_items oi JOIN products pr ON pr.code = oi.product_code WHERE oi.order_id = $1 ORDER BY oi.position, oi.id`, [p.order_id]);
      const [q] = await this.ds.query(`SELECT q.vat_rate, c.* FROM orders o LEFT JOIN quotes q ON q.id = o.quote_id LEFT JOIN coupons c ON c.id = q.coupon_id WHERE o.id = $1`, [p.order_id]);
      const rule = q?.discount_type ? toRule(q as CouponRow) : null;
      const vatPercent = q?.vat_rate != null ? String(Number(q.vat_rate) * 100) : "5";
      for (const it of items) {
        const stored = ((it.lines as { lines?: StoredLine[] })?.lines ?? []);
        const cart = { productCode: it.product_code, planId: it.plan_id, interval: it.billing_interval, lines: stored.map((l) => ({ ...l, refId: "" })) };
        rows.push(...itemRows({
          lines: stored, interval: it.billing_interval, productName: it.product_name, discount: toFils(it.discount), vat: toFils(it.vat), vatPercent,
          discounted: (t) => !rule || (itemMatches(rule, cart) && inScope(rule, t)),
        }));
        gross += toFils(it.subtotal); discount += toFils(it.discount); net += toFils(it.net); vat += toFils(it.vat);
      }
    }
    if (!rows.length) {
      for (const l of lines) {
        const n = toFils(l.net), v = toFils(l.vat);
        rows.push({ description: l.description, detail: null, quantity: 1, uom: "Service", unitPrice: l.net, gross: l.net, discountPercent: "0", discount: "0.00", subtotal: l.net,
          vatPercent: n > 0 ? String(Math.round((v * 10000) / n) / 100) : "0", vat: l.vat, total: l.total });
        gross += n; net += n; vat += v;
      }
    }
    const total = net + vat;
    const wallet = Math.max(0, total - toFils(p.amount_due));
    return { rows, totals: { gross: fromFils(gross), discount: fromFils(discount), net: fromFils(net), vat: fromFils(vat), total: fromFils(total), walletApplied: fromFils(wallet), amountDue: p.amount_due } };
  }

  private async ownedProforma(user: AuthUser, id: string): Promise<ProformaRow> {
    const [p] = (await this.ds.query(`SELECT * FROM proformas WHERE id = $1`, [/^[0-9a-f-]{36}$/i.test(id) ? id : randomUUID()])) as ProformaRow[];
    if (!p) throw notYours();
    await this.access.requireOwner(user, p.org_id);
    return p;
  }

  /** Receipt upload. The amount typed is stored as a claim. Type, size and content are checked; the file is stored privately. */
  async uploadReceipt(user: AuthUser, proformaId: string, file: { buffer: Buffer; mimetype: string; originalname: string } | undefined, fields: unknown) {
    const p = await this.ownedProforma(user, proformaId);
    const f = ReceiptFields.parse(fields);
    const s = await this.settings.get();
    if (!file?.buffer?.length) throw unprocessable("RECEIPT_REQUIRED", "Attach your transfer receipt (PDF, PNG or JPG).");
    if (file.buffer.length > s.receiptMaxBytes) throw unprocessable("RECEIPT_TOO_LARGE", `The file is too large. The limit is ${Math.floor(s.receiptMaxBytes / 1048576)} MB.`);
    const sniffed = sniffType(file.buffer);
    if (!sniffed || !(file.mimetype in RECEIPT_TYPES) || sniffed !== file.mimetype) throw unprocessable("RECEIPT_TYPE", "Only PDF, PNG or JPG receipts are accepted.");
    if (!["open", "rejected", "receipt_submitted"].includes(p.status)) throw conflict("PROFORMA_NOT_PAYABLE", `This proforma is ${p.status.replace(/_/g, " ")}.`);
    if (new Date(p.valid_until) <= new Date() && p.status !== "receipt_submitted") throw unprocessable("PROFORMA_EXPIRED", "This proforma has expired.");

    const scan = await scanReceipt(file.buffer, sniffed);
    if (scan === "infected") throw unprocessable("RECEIPT_REJECTED", "This file could not be accepted. Please upload the original bank receipt.");
    const key = `receipts/${p.org_id}/${p.id}/${randomUUID()}.${RECEIPT_TYPES[sniffed]}`;
    await this.storage.put(key, file.buffer, sniffed);
    const name = file.originalname.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || `receipt.${RECEIPT_TYPES[sniffed]}`;
    const sha = createHash("sha256").update(file.buffer).digest("hex");
    const claimed = toFils(f.claimedAmount);

    return this.ds.transaction(async (m) => {
      const [locked] = await m.query(`SELECT * FROM proformas WHERE id = $1 FOR UPDATE`, [p.id]);
      if (!["open", "rejected", "receipt_submitted"].includes(locked.status)) throw conflict("PROFORMA_NOT_PAYABLE", `This proforma is ${locked.status.replace(/_/g, " ")}.`);
      const [owner] = await m.query(`SELECT id FROM users WHERE keycloak_sub = $1`, [user.id]);
      const [r] = await m.query(
        `INSERT INTO bank_receipts (proforma_id, storage_key, original_name, content_type, size_bytes, sha256, claimed_amount, claimed_reference, payer_name, scan_status, uploaded_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
        [p.id, key, name, sniffed, file.buffer.length, sha, f.claimedAmount, f.claimedReference ?? null, f.payerName ?? null, scan, owner.id]);
      await m.query(`UPDATE proformas SET status = 'receipt_submitted' WHERE id = $1`, [p.id]);

      // anything finance must look at goes to the exception queue; approval stays blocked until it is resolved
      const due = toFils(p.amount_due);
      if (scan === "failed") await this.exception(m, p.id, "scan_failed", claimed, due, f.claimedReference);
      if (claimed < due) await this.exception(m, p.id, "underpayment", claimed, due, f.claimedReference);
      if (claimed > due) await this.exception(m, p.id, "overpayment", claimed, due, f.claimedReference);
      if (!f.claimedReference || f.claimedReference.trim().toUpperCase() !== p.public_ref) await this.exception(m, p.id, "missing_reference", claimed, due, f.claimedReference);

      await auditAuto(m, "user", owner.id, "proforma.receipt_uploaded", "proforma", p.id, { orgId: p.org_id, metadata: { receiptId: r.id, claimed: f.claimedAmount, sha256: sha } });
      const fin = (await this.settings.get(m)) && (await m.query(`SELECT finance_email FROM billing_settings WHERE id`));
      if (fin?.[0]?.finance_email) {
        await queueNotice(m, { dedupeKey: `finance_receipt:${r.id}`, to: fin[0].finance_email, orgId: p.org_id, notice: { subject: `Receipt to review: ${p.number}`, heading: "A bank-transfer receipt needs review", paragraphs: ["A customer uploaded a receipt. Open Core Admin > Bank transfers to review it."], rows: [["Proforma", p.number], ["Reference", p.public_ref], ["Expected", `AED ${p.amount_due}`], ["Claimed", `AED ${f.claimedAmount}`]] } });
      }
      return { receiptId: r.id, status: "receipt_submitted", scanStatus: scan };
    });
  }

  private async exception(m: EntityManager, proformaId: string | null, type: string, claimed: number | null, expected: number | null, reference?: string | null) {
    await m.query(`INSERT INTO finance_exceptions (proforma_id, type, claimed_amount, expected_amount, reference) VALUES ($1,$2,$3,$4,$5)`,
      [proformaId, type, claimed === null ? null : fromFils(claimed), expected === null ? null : fromFils(expected), reference ?? null]);
  }

  // ---------- Finance ----------

  async queue(filter: { status?: string } = {}) {
    return this.ds.query(
      `SELECT p.id, p.number, p.public_ref AS reference, p.kind, p.status, p.amount_due AS "amountDue", p.valid_until AS "validUntil", p.created_at AS "createdAt", o.name AS organisation, p.org_id AS "orgId",
              (SELECT row_to_json(r) FROM (SELECT id, original_name AS "originalName", claimed_amount AS "claimedAmount", claimed_reference AS "claimedReference", payer_name AS "payerName", scan_status AS "scanStatus", uploaded_at AS "uploadedAt" FROM bank_receipts WHERE proforma_id = p.id ORDER BY uploaded_at DESC LIMIT 1) r) AS receipt,
              (SELECT count(*) FROM finance_exceptions e WHERE e.proforma_id = p.id AND e.status = 'open')::int AS "openExceptions",
              (SELECT count(*) FROM finance_decisions d WHERE d.proforma_id = p.id AND d.decision = 'approve')::int AS "firstApprovals"
         FROM proformas p JOIN organisations o ON o.id = p.org_id
        WHERE ($1::text IS NULL OR p.status = $1) ORDER BY p.created_at DESC LIMIT 200`, [filter.status ?? null]);
  }

  async detail(id: string) {
    const [p] = await this.ds.query(`SELECT p.*, o.name AS organisation FROM proformas p JOIN organisations o ON o.id = p.org_id WHERE p.id = $1`, [id]);
    if (!p) throw notFound("Proforma not found");
    const receipts = await this.ds.query(`SELECT id, original_name AS "originalName", content_type AS "contentType", size_bytes AS "sizeBytes", claimed_amount AS "claimedAmount", claimed_reference AS "claimedReference", payer_name AS "payerName", scan_status AS "scanStatus", uploaded_at AS "uploadedAt" FROM bank_receipts WHERE proforma_id = $1 ORDER BY uploaded_at DESC`, [id]);
    const decisions = await this.ds.query(`SELECT decision, actor, amount_confirmed AS "amountConfirmed", reference_matched AS "referenceMatched", comment, created_at AS "createdAt" FROM finance_decisions WHERE proforma_id = $1 ORDER BY created_at`, [id]);
    const exceptions = await this.ds.query(`SELECT id, type, claimed_amount AS "claimedAmount", expected_amount AS "expectedAmount", reference, status, note, created_at AS "createdAt" FROM finance_exceptions WHERE proforma_id = $1 ORDER BY created_at`, [id]);
    const lines = await this.ds.query(`SELECT product_code AS "productCode", description, net, vat, total FROM proforma_lines WHERE proforma_id = $1`, [id]);
    return { ...p, receipts, decisions, exceptions, lines };
  }

  /** The customer's own latest receipt for a proforma (owner only). */
  async ownReceiptFile(user: AuthUser, proformaId: string) {
    const p = await this.ownedProforma(user, proformaId);
    const [r] = await this.ds.query(`SELECT id FROM bank_receipts WHERE proforma_id = $1 ORDER BY uploaded_at DESC LIMIT 1`, [p.id]);
    if (!r) throw notFound("Receipt not found");
    return this.receiptFile(r.id);
  }

  async receiptFile(receiptId: string) {
    const [r] = await this.ds.query(`SELECT storage_key, content_type, original_name FROM bank_receipts WHERE id = $1`, [receiptId]);
    if (!r) throw notFound("Receipt not found");
    const f = await this.storage.get(r.storage_key);
    if (!f) throw notFound("Receipt file not found");
    return { body: f.body, contentType: r.content_type as string, name: r.original_name as string };
  }

  /**
   * Finance approval. Repeating it changes nothing (decision rows are unique per person; an approved proforma is final).
   * Needs: a clean scan, the reference matched, no open exception, and the confirmed amount equal to the invoice (an overpayment
   * can be approved when the excess is credited to the wallet). At or above the threshold a different person must approve too.
   */
  async approve(actor: AuthUser, proformaId: string, input: z.infer<typeof ApproveInput>) {
    const i = ApproveInput.parse(input);
    return this.ds.transaction(async (m) => {
      const p = firstRow<ProformaRow>(await m.query(`SELECT * FROM proformas WHERE id = $1 FOR UPDATE`, [proformaId]));
      if (!p) throw notFound("Proforma not found");
      if (p.status === "approved") return { status: "approved", duplicate: true };
      if (!["receipt_submitted", "awaiting_second_approval"].includes(p.status)) throw conflict("PROFORMA_NOT_APPROVABLE", `This proforma is ${p.status.replace(/_/g, " ")}.`);

      const [open] = await m.query(`SELECT count(*)::int AS n FROM finance_exceptions WHERE proforma_id = $1 AND status = 'open'`, [p.id]);
      if (open.n > 0) throw unprocessable("EXCEPTION_OPEN", "Resolve the open exceptions on this proforma before approving it.");
      const [rc] = await m.query(`SELECT scan_status FROM bank_receipts WHERE proforma_id = $1 ORDER BY uploaded_at DESC LIMIT 1`, [p.id]);
      if (!rc) throw unprocessable("NO_RECEIPT", "There is no receipt to approve.");
      if (rc.scan_status !== "clean") throw unprocessable("RECEIPT_NOT_CLEAN", "The receipt has not passed the security scan.");
      if (!i.referenceMatched) {
        await this.exception(m, p.id, "missing_reference", toFils(i.amountConfirmed), toFils(p.amount_due), null);
        throw unprocessable("REFERENCE_NOT_MATCHED", "The payment reference does not match. It was added to the exception queue.");
      }
      const confirmed = toFils(i.amountConfirmed); const due = toFils(p.amount_due);
      if (confirmed < due) { await this.exception(m, p.id, "underpayment", confirmed, due, null); throw unprocessable("AMOUNT_MISMATCH", "The confirmed amount is less than the invoice. It was added to the exception queue."); }
      if (confirmed > due && !i.creditExcess) { await this.exception(m, p.id, "overpayment", confirmed, due, null); throw unprocessable("AMOUNT_MISMATCH", "The confirmed amount is more than the invoice. Approve with credit-excess, or it stays in the exception queue."); }

      const s = await this.settings.get(m);
      const needsSecond = s.secondApprovalThreshold !== null && due >= toFils(s.secondApprovalThreshold);
      const prior = await m.query(`SELECT actor FROM finance_decisions WHERE proforma_id = $1 AND decision = 'approve'`, [p.id]);
      const mine = await m.query(`SELECT 1 FROM finance_decisions WHERE proforma_id = $1 AND actor = $2 AND decision IN ('approve','second_approve')`, [p.id, actor.id]);

      if (needsSecond && prior.length === 0) {
        await m.query(`INSERT INTO finance_decisions (proforma_id, decision, actor, amount_confirmed, reference_matched, comment) VALUES ($1,'approve',$2,$3,true,$4)`, [p.id, actor.id, i.amountConfirmed, i.comment ?? null]);
        await m.query(`UPDATE proformas SET status = 'awaiting_second_approval' WHERE id = $1`, [p.id]);
        await auditStaff(m, actor, "proforma.first_approved", "proforma", p.id, { orgId: p.org_id, metadata: { amount: i.amountConfirmed, reference: p.public_ref }, reason: i.comment });
        return { status: "awaiting_second_approval", duplicate: false };
      }
      if (needsSecond) {
        if (mine.length) {
          if (prior.some((x: { actor: string }) => x.actor === actor.id)) return { status: "awaiting_second_approval", duplicate: true };
          return { status: "awaiting_second_approval", duplicate: true };
        }
        await m.query(`INSERT INTO finance_decisions (proforma_id, decision, actor, amount_confirmed, reference_matched, comment) VALUES ($1,'second_approve',$2,$3,true,$4)`, [p.id, actor.id, i.amountConfirmed, i.comment ?? null]);
      } else {
        await m.query(`INSERT INTO finance_decisions (proforma_id, decision, actor, amount_confirmed, reference_matched, comment) VALUES ($1,'approve',$2,$3,true,$4)`, [p.id, actor.id, i.amountConfirmed, i.comment ?? null]);
      }

      await m.query(`UPDATE proformas SET status = 'approved', approved_at = now() WHERE id = $1`, [p.id]);
      if (confirmed > due) {
        await this.wallet.lock(m, p.org_id);
        await m.query(`INSERT INTO wallet_ledger (org_id, entry_type, amount, reason, actor, idempotency_key) VALUES ($1,'adjustment',$2,$3,$4,$5) ON CONFLICT (idempotency_key) DO NOTHING`,
          [p.org_id, fromFils(confirmed - due), `Overpayment on ${p.number}`, actor.id, `overpay:${p.id}`]);
      }
      await auditStaff(m, actor, "proforma.approved", "proforma", p.id, { orgId: p.org_id, metadata: { amount: i.amountConfirmed, reference: p.public_ref, secondApproval: needsSecond }, reason: i.comment });

      if (p.kind === "order") {
        const items = (await m.query(`SELECT oi.* FROM order_items oi WHERE oi.order_id = $1 ORDER BY position, id`, [p.order_id])) as ItemRow[];
        for (const it of items) await this.fulfilment.markPaid(m, it, "bank", p.id);
      } else {
        await this.applyRenewalPayment(m, p);
      }
      return { status: "approved", duplicate: false };
    });
  }

  async reject(actor: AuthUser, proformaId: string, input: z.infer<typeof RejectInput>) {
    const i = RejectInput.parse(input);
    return this.ds.transaction(async (m) => {
      const p = firstRow<ProformaRow>(await m.query(`SELECT * FROM proformas WHERE id = $1 FOR UPDATE`, [proformaId]));
      if (!p) throw notFound("Proforma not found");
      if (p.status === "rejected") return { status: "rejected", duplicate: true };
      if (!["receipt_submitted", "awaiting_second_approval", "open"].includes(p.status)) throw conflict("PROFORMA_NOT_REJECTABLE", `This proforma is ${p.status.replace(/_/g, " ")}.`);
      await m.query(`INSERT INTO finance_decisions (proforma_id, decision, actor, comment) VALUES ($1,'reject',$2,$3)`, [p.id, actor.id, i.comment]);
      await m.query(`UPDATE proformas SET status = 'rejected' WHERE id = $1`, [p.id]);
      await m.query(`UPDATE finance_exceptions SET status = 'resolved', resolved_by = $2, resolved_at = now(), note = 'Closed by rejection' WHERE proforma_id = $1 AND status = 'open'`, [p.id, actor.id]);
      await auditStaff(m, actor, "proforma.rejected", "proforma", p.id, { orgId: p.org_id, metadata: { reference: p.public_ref }, reason: i.comment });
      const who = await ownerEmail(m, p.org_id);
      await queueNotice(m, {
        dedupeKey: `proforma_rejected:${p.id}:${randomUUID()}`, to: who.to, orgId: p.org_id,
        notice: {
          subject: `We could not confirm your payment (${p.number})`, heading: "We could not confirm your bank transfer",
          paragraphs: [`Hello ${who.name}, our finance team could not confirm the payment for proforma ${p.number}. Your products stay closed until the payment is confirmed.`, "You can upload a new receipt while the proforma is still valid."],
          comment: i.comment, rows: [["Proforma", p.number], ["Reference", p.public_ref], ["Amount", `AED ${p.amount_due}`]],
        },
      });
      return { status: "rejected", duplicate: false };
    });
  }

  async exceptions(status: "open" | "resolved" = "open") {
    return this.ds.query(
      `SELECT e.id, e.type, e.claimed_amount AS "claimedAmount", e.expected_amount AS "expectedAmount", e.reference, e.status, e.note, e.created_at AS "createdAt", e.proforma_id AS "proformaId", p.number
         FROM finance_exceptions e LEFT JOIN proformas p ON p.id = e.proforma_id WHERE e.status = $1 ORDER BY e.created_at DESC LIMIT 200`, [status]);
  }
  async logUnmatched(actor: AuthUser, i: { claimedAmount: string; reference?: string; note: string }) {
    const [e] = await this.ds.query(`INSERT INTO finance_exceptions (type, claimed_amount, reference, note) VALUES ('unmatched',$1,$2,$3) RETURNING id`, [i.claimedAmount, i.reference ?? null, i.note]);
    await auditStaff(this.ds, actor, "exception.logged", "exception", e.id, { metadata: { type: "unmatched", amount: i.claimedAmount } });
    return e;
  }
  async resolveException(actor: AuthUser, id: string, note: string) {
    if (!note || note.trim().length < 3) throw unprocessable("NOTE_REQUIRED", "Add a note explaining how this was resolved.");
    const r = firstRow<{ id: string; proforma_id: string | null }>(await this.ds.query(`UPDATE finance_exceptions SET status = 'resolved', resolved_by = $2, resolved_at = now(), note = $3 WHERE id = $1 AND status = 'open' RETURNING id, proforma_id`, [id, actor.id, note.trim()]));
    if (!r) throw conflict("EXCEPTION_NOT_OPEN", "This exception is already resolved or does not exist.");
    await auditStaff(this.ds, actor, "exception.resolved", "exception", id, { reason: note });
    return { id, status: "resolved" };
  }

  // ---------- Expiry ----------

  /** Proformas nobody paid by their valid-until date expire. The order expires with them and releases the coupon use and wallet credit. A proforma with a receipt waiting for finance is not expired. */
  async expireDue(now = new Date()): Promise<{ expired: number }> {
    const due = await this.ds.query(`SELECT id, kind, order_id FROM proformas WHERE status IN ('open','rejected') AND valid_until < $1`, [now]);
    let n = 0;
    for (const p of due) {
      await this.ds.transaction(async (m) => {
        const row = firstRow<{ id: string }>(await m.query(`UPDATE proformas SET status = 'expired' WHERE id = $1 AND status IN ('open','rejected') AND valid_until < $2 RETURNING id`, [p.id, now]));
        if (!row) return;
        n++;
        if (p.kind === "order" && p.order_id) {
          await this.fulfilment.closeUnpaid(m, p.order_id, "expired", "Proforma expired unpaid");
          const [o] = await m.query(`SELECT org_id FROM orders WHERE id = $1`, [p.order_id]);
          const who = await ownerEmail(m, o.org_id);
          await queueNotice(m, { dedupeKey: `proforma_expired:${p.id}`, to: who.to, orgId: o.org_id, notice: { subject: "Your DocFlow proforma has expired", heading: "Your proforma has expired", paragraphs: ["We did not receive your payment in time, so the order was cancelled and your products were not opened. You can start a new order at any time."] } });
        }
      });
    }
    return { expired: n };
  }

  // Renewals live in RenewalService (it needs subscription pricing); this hook lets approval apply a renewal payment.
  applyRenewalPayment: (m: EntityManager, p: ProformaRow) => Promise<void> = async () => { throw new Error("RenewalService is not registered"); };
}
