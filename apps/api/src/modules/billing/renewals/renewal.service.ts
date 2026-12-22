import { HttpException, Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { firstRow } from "../../../common/utils/db";
import { auditAuto } from "../audit";
import { BankTransferService, bankNoticeRows, paymentRef } from "../bank/bank-transfer.service";
import { conflict } from "../billing-errors";
import { ownerEmail, queueNotice } from "../billing-mail";
import { BillingSettingsService, type BillingSettings } from "../billing-settings.service";
import { CatalogueService } from "../catalogue/catalogue.service";
import { addInterval } from "../orders/fulfilment.service";
import { fromFils, toFils } from "../pricing/money";
import type { PriceLine } from "../pricing/pricing";
import { emitSubscriptionEvent, syncItems, type WantedItem } from "../subscriptions/apply-change";
import { StripeCardChanges } from "../subscriptions/card-changes";
import {
  amountsFor, DAY_MS, loadItems, planChangeLines, renewalLinesCurrent, utcDate, type SubItem, type SubRow,
} from "../subscriptions/subscription-pricing";
import { UsageService } from "../subscriptions/usage.service";

/** Days before the end of a paid period when a bank-transfer renewal proforma is issued. */
export const RENEWAL_LEAD_DAYS = 7;
/** Card subscriptions: scheduled downgrades / reductions are pushed to Stripe this long before the period ends. */
export const CARD_CHANGE_LEAD_DAYS = 1;
const PAYING = ["active", "past_due", "unpaid"];
const CORE_BILLED = `('bank_transfer','none')`;

/** Production runs the job for everyone. `orgIds` limits a run to those organisations (tests, support); a scoped run never expires other people's proformas. */
export interface RunOptions { orgIds?: string[] }
export interface RenewalSummary {
  skipped: boolean; runDate: string; proformas: number; linesAdded: number; autoRenewed: number; pastDue: number; restricted: number; cancelled: number;
  cardGrace: number; cardRestricted: number; cardChangesPushed: number; reminders: number; expiredProformas: number; errors: string[];
}
const emptySummary = (runDate: string, skipped = false): RenewalSummary => ({ skipped, runDate, proformas: 0, linesAdded: 0, autoRenewed: 0, pastDue: 0, restricted: 0, cancelled: 0, cardGrace: 0, cardRestricted: 0, cardChangesPushed: 0, reminders: 0, expiredProformas: 0, errors: [] });

/** What the next invoice of one subscription looks like, with scheduled changes (downgrade, add-on reductions) applied. */
export interface Computed {
  lines: PriceLine[]; wanted: WantedItem[]; planId: string; planName: string; features: Record<string, unknown> | null; planChanged: boolean;
  amounts: { subtotal: number; discount: number; net: number; vat: number; total: number };
}
/** The proforma columns the renewal logic reads (BankTransferService passes its own, wider row). */
export interface RenewalProforma { id: string; org_id: string; number: string; kind: string; renewal_date: string | null }

const dateText = (d: Date | string) => (typeof d === "string" ? d : utcDate(d)).slice(0, 10);

/**
 * Renewals of subscriptions that Core bills itself (bank transfer, and free-for-now 'none'), grace handling for both
 * bank-transfer and card, and the daily job that drives them.
 *  - one proforma per organisation per renewal day (partial unique index uq_pf_renewal_day) covering every product due that day
 *  - the discount of the subscription is applied for as many invoices as its coupon allows (renewalAmounts)
 *  - the job claims billing_job_runs (job, run_date); a second run the same day, or a second worker, does nothing
 *  - grace: past_due until current_period_end + grace days, then 'unpaid' + restricted_at (access closes); a receipt waiting for finance pauses restriction
 *  - payment (finance approval) is applied by applyRenewalPayment, hooked into BankTransferService on module init
 */
@Injectable()
export class RenewalService implements OnModuleInit {
  private readonly log = new Logger("Renewals");

  constructor(
    private readonly ds: DataSource, private readonly settings: BillingSettingsService, private readonly catalogue: CatalogueService,
    private readonly usage: UsageService, private readonly bank: BankTransferService, private readonly card: StripeCardChanges,
  ) {}

  /** BankTransferService.approve calls `this.applyRenewalPayment(m, proforma)` for renewal proformas; this fills that slot. */
  onModuleInit() { this.hookIntoBank(); }
  hookIntoBank() { this.bank.applyRenewalPayment = (m, p) => this.applyRenewalPayment(m, p); }

  // ====================================================================== the daily job

  async runDaily(now = new Date(), opts: RunOptions = {}): Promise<RenewalSummary> {
    const runDate = utcDate(now);
    const scope = opts.orgIds ?? null;
    const claimed = firstRow(await this.ds.query(
      `INSERT INTO billing_job_runs (job, run_date) VALUES ('renewals', $1)
       ON CONFLICT (job, run_date) DO UPDATE SET status = 'running', started_at = now(), finished_at = NULL WHERE billing_job_runs.status = 'failed'
       RETURNING job`, [runDate]));
    if (!claimed) return emptySummary(runDate, true);

    const sum = emptySummary(runDate);
    const step = async (name: string, fn: () => Promise<void>) => { try { await fn(); } catch (e) { sum.errors.push(`${name}: ${(e as Error).message}`.slice(0, 300)); this.log.error(`${name}: ${(e as Error).message}`); } };
    const s = await this.settings.get();
    await step("issue", async () => {
      const orgs = await this.ds.query(
        `SELECT DISTINCT org_id FROM subscriptions WHERE payment_method IN ${CORE_BILLED} AND status = ANY($1::text[]) AND NOT cancel_at_period_end AND current_period_end <= $2 AND ($3::uuid[] IS NULL OR org_id = ANY($3))`,
        [PAYING, new Date(now.getTime() + RENEWAL_LEAD_DAYS * DAY_MS), scope]);
      for (const o of orgs) {
        try {
          const r = await this.ds.transaction((m) => this.issueForOrg(m, o.org_id, now));
          sum.proformas += r.proformas; sum.linesAdded += r.lines; sum.autoRenewed += r.autoRenewed;
        } catch (e) { sum.errors.push(`issue ${o.org_id}: ${(e as Error).message}`.slice(0, 300)); }
      }
    });
    await step("cancellations", async () => { sum.cancelled = await this.finishCancellations(now, scope); });
    await step("overdue", async () => { const r = await this.markOverdue(now, s, scope); sum.pastDue = r.pastDue; sum.restricted = r.restricted; });
    await step("card", async () => { const r = await this.cardGrace(now, s, scope); sum.cardGrace = r.grace; sum.cardRestricted = r.restricted; });
    await step("card_changes", async () => { sum.cardChangesPushed = await this.pushCardChanges(now, scope); });
    await step("reminders", async () => { sum.reminders = await this.sendReminders(now, scope); });
    if (!scope) await step("expire", async () => { sum.expiredProformas = (await this.bank.expireDue(now)).expired; });

    await this.ds.query(`UPDATE billing_job_runs SET status = $2, finished_at = now(), summary = $3::jsonb WHERE job = 'renewals' AND run_date = $1 AND status = 'running'`,
      [runDate, sum.errors.length ? "failed" : "done", JSON.stringify(sum)]);
    return sum;
  }

  // ====================================================================== pricing of the next invoice

  /** The next invoice of one subscription. A scheduled downgrade whose usage no longer fits is dropped (and the owner told) instead of applied. */
  async computeRenewal(m: EntityManager, sub: SubRow, now: Date, s?: BillingSettings, o: { recheckUsage?: boolean } = {}): Promise<Computed> {
    const settings = s ?? (await this.settings.get(m));
    const items = await loadItems(m, sub.id);
    const [plan] = await m.query(`SELECT id, name, seats_included, features FROM plans WHERE id = $1`, [sub.plan_id]);

    if (sub.pending_plan_id) {
      try {
        const r = await planChangeLines(m, this.catalogue, sub, items, sub.pending_plan_id);
        const units = await this.addonUnits(m, r.extras.filter((e) => e.kind === "addon").map((e) => ({ extraId: e.extraId, quantity: e.quantity })));
        if (o.recheckUsage !== false) await this.usage.assertFits(m, sub.org_id, sub.product_code, this.usage.limitsFor(r.includedFeatures, r.plan.seats_included, units));
        const lines = r.recurring;
        return {
          lines, planId: r.plan.id, planName: r.plan.name, features: r.includedFeatures, planChanged: true,
          wanted: r.extras.map((e) => ({ extraId: e.extraId, kind: e.kind, quantity: e.quantity, unitPrice: e.unitPrice })),
          amounts: await amountsFor(m, sub, lines, settings.vatBp),
        };
      } catch (e) {
        if (!(e instanceof HttpException)) throw e;
        const body = e.getResponse() as { message?: string };
        await m.query(`UPDATE subscriptions SET pending_plan_id = NULL, pending_change_at = NULL WHERE id = $1`, [sub.id]);
        sub.pending_plan_id = null;
        await auditAuto(m, "system", "renewals", "subscription.downgrade_dropped", "subscription", sub.id, { orgId: sub.org_id, metadata: { reason: body.message ?? "not possible" } });
        await this.notice(m, sub.org_id, `downgrade_dropped:${sub.id}:${dateText(sub.current_period_end ?? now)}`, sub.id, "Your plan change was not applied", "Your scheduled plan change was not applied",
          [`Your plan change could not be applied at renewal: ${body.message ?? "it is no longer possible"}`, "Your current plan continues. You can choose the lower plan again once your usage fits."]);
      }
    }

    // scheduled add-on reductions: only when the lower limits still fit today's usage
    if (o.recheckUsage !== false && items.some((i) => i.status === "active" && i.pending_quantity !== null && i.kind === "addon")) {
      const units = items.filter((i) => i.kind === "addon" && i.status === "active").map((i) => ({ unlocks: i.unlocks, quantity: i.pending_quantity ?? i.quantity }));
      try {
        await this.usage.assertFits(m, sub.org_id, sub.product_code, this.usage.limitsFor(sub.features ?? {}, plan.seats_included, units));
      } catch (e) {
        if (!(e instanceof HttpException)) throw e;
        await m.query(`UPDATE subscription_items SET pending_quantity = NULL WHERE subscription_id = $1`, [sub.id]);
        for (const i of items) i.pending_quantity = null;
        await auditAuto(m, "system", "renewals", "subscription.reduction_dropped", "subscription", sub.id, { orgId: sub.org_id });
        await this.notice(m, sub.org_id, `reduction_dropped:${sub.id}:${dateText(sub.current_period_end ?? now)}`, sub.id, "Your add-on reduction was not applied", "Your add-on reduction was not applied",
          ["You use more than the reduced add-on quantity allows, so your current add-ons continue."]);
      }
    }
    const lines = renewalLinesCurrent(sub, items, plan.name);
    return {
      lines, planId: sub.plan_id, planName: plan.name, features: null, planChanged: false,
      wanted: items.filter((i) => i.status === "active" && (i.pending_quantity ?? i.quantity) >= 1).map((i) => ({ extraId: i.extra_id, kind: i.kind, quantity: i.pending_quantity ?? i.quantity, unitPrice: i.unit_price })),
      amounts: await amountsFor(m, sub, lines, settings.vatBp),
    };
  }

  private async addonUnits(m: EntityManager, addons: { extraId: string; quantity: number }[]) {
    if (!addons.length) return [];
    const rows = await m.query(`SELECT id, unlocks FROM extras WHERE id = ANY($1::uuid[])`, [addons.map((a) => a.extraId)]) as { id: string; unlocks: Record<string, unknown> }[];
    return addons.map((a) => ({ unlocks: rows.find((r) => r.id === a.extraId)?.unlocks ?? {}, quantity: a.quantity }));
  }

  // ====================================================================== bank-transfer renewal proformas

  /** Issues (or extends) the renewal proforma of one organisation. Safe to repeat: a subscription already on a live proforma is not added twice. */
  async issueForOrg(m: EntityManager, orgId: string, now: Date, onlySubId?: string): Promise<{ proformas: number; lines: number; autoRenewed: number; skipped: number }> {
    const out = { proformas: 0, lines: 0, autoRenewed: 0, skipped: 0 };
    const [lock] = await m.query(`SELECT pg_try_advisory_xact_lock(hashtext($1)) AS ok`, [`renewal:${orgId}`]);
    if (!lock.ok) { out.skipped++; return out; }
    await m.query(`SELECT id FROM organisations WHERE id = $1 FOR UPDATE`, [orgId]);
    const s = await this.settings.get(m);
    const subs = await m.query(
      `SELECT s.* FROM subscriptions s
        WHERE s.org_id = $1 AND s.payment_method IN ${CORE_BILLED} AND s.status = ANY($2::text[]) AND NOT s.cancel_at_period_end
          AND s.current_period_end IS NOT NULL AND s.current_period_end <= $3 AND ($4::uuid IS NULL OR s.id = $4)
        ORDER BY s.current_period_end, s.id FOR UPDATE OF s`,
      [orgId, PAYING, new Date(now.getTime() + RENEWAL_LEAD_DAYS * DAY_MS), onlySubId ?? null]) as SubRow[];

    const byDay = new Map<string, SubRow[]>();
    for (const sub of subs) byDay.set(utcDate(sub.current_period_end as Date), [...(byDay.get(utcDate(sub.current_period_end as Date)) ?? []), sub]);

    for (const [day, group] of byDay) {
      const covered = new Set<string>((await m.query(
        `SELECT pl.subscription_id FROM proforma_lines pl JOIN proformas pr ON pr.id = pl.proforma_id
          WHERE pr.org_id = $1 AND pr.kind = 'renewal' AND pr.renewal_date = $2 AND pr.status NOT IN ('void','expired') AND pl.subscription_id IS NOT NULL`, [orgId, day])).map((r: { subscription_id: string }) => r.subscription_id));
      const todo: { sub: SubRow; comp: Computed }[] = [];
      for (const sub of group.filter((x) => !covered.has(x.id))) {
        const comp = await this.computeRenewal(m, sub, now, s);
        if (comp.amounts.total === 0) {
          // 100% off for this invoice: nothing to pay, the period simply continues
          await this.renewSub(m, sub, comp, null, { net: 0, vat: 0, total: 0 }, now);
          out.autoRenewed++;
        } else todo.push({ sub, comp });
      }
      if (!todo.length) continue;

      const [existing] = await m.query(`SELECT * FROM proformas WHERE org_id = $1 AND kind = 'renewal' AND renewal_date = $2 AND status NOT IN ('void','expired') FOR UPDATE`, [orgId, day]);
      if (existing && existing.status !== "open") { out.skipped += todo.length; continue; } // finance is looking at it: it cannot change under them

      const net = todo.reduce((x, t) => x + t.comp.amounts.net, 0); const vat = todo.reduce((x, t) => x + t.comp.amounts.vat, 0);
      let p: { id: string; number: string; public_ref: string; valid_until: Date; amount_due: string; bank_details: Record<string, unknown> };
      if (existing) {
        const [u] = await m.query(`UPDATE proformas SET net_amount = net_amount + $2, vat_amount = vat_amount + $3, amount_due = amount_due + $4 WHERE id = $1 RETURNING *`, [existing.id, fromFils(net), fromFils(vat), fromFils(net + vat)]);
        p = u;
      } else {
        const earliest = new Date(Math.min(...todo.map((t) => (t.sub.current_period_end as Date).getTime())));
        const validUntil = new Date(Math.max(earliest.getTime() + s.gracePeriodDays * DAY_MS, now.getTime() + s.proformaValidityDays * DAY_MS));
        const graceUntil = new Date(earliest.getTime() + s.gracePeriodDays * DAY_MS);
        const number = await this.settings.nextNumber(m, "proforma", now);
        const [ins] = await m.query(
          `INSERT INTO proformas (number, public_ref, kind, org_id, net_amount, vat_amount, amount_due, valid_until, grace_until, renewal_date, bank_details)
           VALUES ($1,$2,'renewal',$3,$4,$5,$6,$7,$8,$9,$10::jsonb) RETURNING *`,
          [number, paymentRef(), orgId, fromFils(net), fromFils(vat), fromFils(net + vat), validUntil, graceUntil, day, JSON.stringify(s.bankDetails)]);
        p = ins; out.proformas++;
      }
      for (const t of todo) {
        const start = t.sub.current_period_end as Date;
        await m.query(
          `INSERT INTO proforma_lines (proforma_id, subscription_id, product_code, description, net, vat, total, period_start, period_end) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [p.id, t.sub.id, t.sub.product_code, `${t.sub.product_code} renewal (${t.comp.planName}, ${t.sub.billing_interval === "year" ? "yearly" : "monthly"})`,
           fromFils(t.comp.amounts.net), fromFils(t.comp.amounts.vat), fromFils(t.comp.amounts.total), start, addInterval(start, t.sub.billing_interval)]);
        out.lines++;
      }
      if (!existing) {
        const who = await ownerEmail(m, orgId);
        await queueNotice(m, {
          dedupeKey: `renewal_proforma:${p.id}`, to: who.to, orgId,
          notice: {
            subject: `Your DocFlow renewal invoice ${p.number}`, heading: "Your renewal invoice is ready",
            paragraphs: [`Hello ${who.name}, your subscription renews on ${day}. Please transfer the amount below using the reference shown, then upload your receipt.`, `You can keep using your products until ${utcDate(new Date(p.valid_until))} while we wait for the payment.`],
            rows: [["Proforma", p.number], ["Payment reference", p.public_ref], ["Amount to transfer", `AED ${p.amount_due}`], ...bankNoticeRows(p.bank_details)],
          },
        });
      }
      await auditAuto(m, "system", "renewals", "proforma.renewal_issued", "proforma", p.id, { orgId, metadata: { renewalDate: day, subscriptions: todo.map((t) => t.sub.id) } });
    }
    return out;
  }

  /**
   * Takes a subscription off the open renewal proforma (cancelled, or its next invoice changed). A proforma with a receipt waiting for
   * finance cannot change: 409. The proforma loses the line and is voided when it has none left.
   */
  async dropFromOpenProforma(m: EntityManager, subId: string): Promise<boolean> {
    const rows = await m.query(
      `SELECT pl.id AS line_id, pr.id AS pid, pr.status FROM proforma_lines pl JOIN proformas pr ON pr.id = pl.proforma_id
        WHERE pl.subscription_id = $1 AND pr.kind = 'renewal' AND pr.status IN ('open','rejected','receipt_submitted','awaiting_second_approval') ORDER BY pr.id FOR UPDATE OF pr`, [subId]);
    if (rows.some((r: { status: string }) => r.status === "receipt_submitted" || r.status === "awaiting_second_approval")) {
      throw conflict("RENEWAL_PAYMENT_IN_PROGRESS", "Your renewal payment is being checked by our finance team. You can change this after they confirm it.");
    }
    for (const r of rows as { line_id: string; pid: string }[]) {
      await m.query(`DELETE FROM proforma_lines WHERE id = $1`, [r.line_id]);
      const [t] = await m.query(`SELECT count(*)::int AS n, COALESCE(sum(net),0) AS net, COALESCE(sum(vat),0) AS vat, COALESCE(sum(total),0) AS total FROM proforma_lines WHERE proforma_id = $1`, [r.pid]);
      if (t.n === 0) await m.query(`UPDATE proformas SET status = 'void', net_amount = 0, vat_amount = 0, amount_due = 0 WHERE id = $1`, [r.pid]);
      else await m.query(`UPDATE proformas SET net_amount = $2, vat_amount = $3, amount_due = $4 WHERE id = $1`, [r.pid, t.net, t.vat, t.total]);
    }
    return rows.length > 0;
  }

  /** After a customer changes what the next invoice contains: drop the subscription from the open proforma and issue it again with the new amounts. */
  async refresh(m: EntityManager, subId: string, now = new Date()): Promise<void> {
    await this.dropFromOpenProforma(m, subId);
    const [s] = await m.query(`SELECT org_id FROM subscriptions WHERE id = $1`, [subId]);
    if (s) await this.issueForOrg(m, s.org_id, now, subId);
  }

  // ====================================================================== payment of a renewal proforma

  /**
   * Finance approved a renewal proforma. For every subscription on it: the paid period continues from the old end, scheduled
   * changes apply, the grace/restriction state clears, and a tax invoice (kind 'renewal') is recorded. Called inside the approval transaction.
   * Repeating it does nothing (a renewal transaction exists / the period already moved). Money for a subscription that can no longer
   * renew (cancelled meanwhile) goes to the wallet.
   */
  async applyRenewalPayment(m: EntityManager, p: RenewalProforma, now = new Date()): Promise<void> {
    const s = await this.settings.get(m);
    const [pf] = await m.query(`SELECT renewal_date::text AS renewal_date FROM proformas WHERE id = $1`, [p.id]);
    const renewalDate: string | null = pf?.renewal_date ?? null;
    const lines = await m.query(`SELECT * FROM proforma_lines WHERE proforma_id = $1 AND subscription_id IS NOT NULL ORDER BY id`, [p.id]) as { subscription_id: string; net: string; vat: string; total: string }[];
    for (const line of lines) {
      const sub = firstRow<SubRow>(await m.query(`SELECT * FROM subscriptions WHERE id = $1 FOR UPDATE`, [line.subscription_id]));
      const done = await m.query(`SELECT 1 FROM transactions WHERE proforma_id = $1 AND subscription_id = $2 AND kind = 'renewal'`, [p.id, line.subscription_id]);
      if (done.length) continue;
      const renewable = sub && PAYING.includes(sub.status) && !sub.cancel_at_period_end && sub.current_period_end && renewalDate && utcDate(sub.current_period_end) === renewalDate;
      if (!renewable) { await this.creditUnapplied(m, p, line.subscription_id, toFils(line.total)); continue; }
      // the invoice is binding: the plan and quantities it was issued for are applied, without re-checking usage (that was checked when the invoice was issued)
      const comp = await this.computeRenewal(m, sub, now, s, { recheckUsage: false });
      if (comp.amounts.total !== toFils(line.total)) {
        await auditAuto(m, "system", "renewals", "subscription.renewal_amount_differs", "subscription", sub.id, { orgId: sub.org_id, metadata: { proforma: p.number, invoiced: line.total, recomputed: fromFils(comp.amounts.total) } });
      }
      await this.renewSub(m, sub, comp, p, { net: toFils(line.net), vat: toFils(line.vat), total: toFils(line.total) }, now);
    }
  }

  private async creditUnapplied(m: EntityManager, p: RenewalProforma, subId: string, total: number) {
    await m.query(`SELECT id FROM organisations WHERE id = $1 FOR UPDATE`, [p.org_id]);
    await m.query(
      `INSERT INTO wallet_ledger (org_id, entry_type, amount, reason, actor, idempotency_key) VALUES ($1,'adjustment',$2,$3,'system',$4) ON CONFLICT (idempotency_key) DO NOTHING`,
      [p.org_id, fromFils(total), `Renewal payment on ${p.number} could not be applied (subscription ended)`, `renewal_unapplied:${p.id}:${subId}`]);
    await auditAuto(m, "system", "renewals", "proforma.renewal_unapplied", "proforma", p.id, { orgId: p.org_id, metadata: { subscriptionId: subId, credited: fromFils(total) } });
  }

  /** Moves one subscription into its next paid period and records the invoice. Shared by payment, and by free (100% off) renewals. */
  private async renewSub(m: EntityManager, sub: SubRow, comp: Computed, p: RenewalProforma | null, paid: { net: number; vat: number; total: number }, now: Date): Promise<void> {
    const prevStatus = sub.status;
    let start = new Date(sub.current_period_end as Date); let end = addInterval(start, sub.billing_interval);
    if (end.getTime() <= now.getTime()) { start = now; end = addInterval(now, sub.billing_interval); } // lapsed for a whole period: it starts today
    const price = comp.lines.reduce((x, l) => x + l.amount, 0);
    const pm = paid.total > 0 ? "bank_transfer" : sub.payment_method;
    const [u] = await m.query(
      `UPDATE subscriptions SET plan_id = $2, features = COALESCE($3::jsonb, features), price_amount = $4, current_period_start = $5, current_period_end = $6, status = 'active',
              restricted_at = NULL, grace_until = NULL, pending_plan_id = NULL, pending_change_at = NULL, payment_method = $7,
              discount_invoices_left = CASE WHEN $8::boolean AND discount_invoices_left IS NOT NULL AND discount_invoices_left > 0 THEN discount_invoices_left - 1 ELSE discount_invoices_left END
        WHERE id = $1 RETURNING version`,
      [sub.id, comp.planId, comp.features ? JSON.stringify(comp.features) : null, fromFils(price), start, end, pm, comp.amounts.discount > 0]);
    if (!u) throw new Error(`Subscription ${sub.id} vanished`);
    await syncItems(m, sub.id, sub.billing_interval, comp.wanted);

    const number = await this.settings.nextNumber(m, "tax_invoice", now);
    await m.query(
      `INSERT INTO transactions (stripe_invoice_id, invoice_number, org_id, subscription_id, product_code, plan_name, status, billing_reason, currency, amount_due, amount_paid, tax_amount,
                                 period_start, period_end, issued_at, paid_at, last_event_at, payment_method, core_invoice_number, order_id, order_item_id, proforma_id, kind, net_amount, discount_amount, wallet_amount)
       VALUES (NULL,$1,$2,$3,$4,$5,'paid','subscription_cycle','AED',$6,$6,$7,$8,$9,now(),now(),now(),$10,$1,NULL,NULL,$11,'renewal',$12,$13,0)`,
      [number, sub.org_id, sub.id, sub.product_code, comp.planName, fromFils(paid.total), fromFils(paid.vat), start, end, pm, p?.id ?? null, fromFils(paid.net), fromFils(comp.amounts.discount)]);
    await auditAuto(m, "system", p ? `proforma:${p.number}` : "renewals", "subscription.renewed", "subscription", sub.id, {
      orgId: sub.org_id, changes: { currentPeriodEnd: [sub.current_period_end, end], ...(prevStatus !== "active" ? { status: [prevStatus, "active"] } : {}) },
      metadata: { invoice: number, total: fromFils(paid.total), planChanged: comp.planChanged },
    });
    if (prevStatus === "unpaid") await emitSubscriptionEvent(m, sub.id, "subscription.activated");
    else if (comp.planChanged || comp.wanted.length !== 0 || prevStatus !== "active") await emitSubscriptionEvent(m, sub.id, "subscription.updated");
  }

  // ====================================================================== grace, restriction, cancellation

  /** Bank / free subscriptions whose period ended: past_due with a grace end counted from the period end; then restricted when grace is over. */
  async markOverdue(now: Date, s: BillingSettings, scope: string[] | null = null): Promise<{ pastDue: number; restricted: number }> {
    let pastDue = 0; let restricted = 0;
    const due = await this.ds.query(
      `SELECT id FROM subscriptions WHERE payment_method IN ${CORE_BILLED} AND status = 'active' AND NOT cancel_at_period_end AND current_period_end <= $1 AND grace_until IS NULL AND ($2::uuid[] IS NULL OR org_id = ANY($2))`, [now, scope]);
    for (const r of due) {
      await this.ds.transaction(async (m) => {
        const u = firstRow<{ id: string; org_id: string }>(await m.query(
          `UPDATE subscriptions SET status = 'past_due', grace_until = current_period_end + make_interval(days => $2)
            WHERE id = $1 AND status = 'active' AND grace_until IS NULL AND NOT cancel_at_period_end RETURNING id, org_id`, [r.id, s.gracePeriodDays]));
        if (!u) return;
        pastDue++;
        await auditAuto(m, "system", "renewals", "subscription.past_due", "subscription", u.id, { orgId: u.org_id, changes: { status: ["active", "past_due"] } });
      });
    }
    const over = await this.ds.query(
      `SELECT s.id FROM subscriptions s WHERE s.payment_method IN ${CORE_BILLED} AND s.status IN ('active','past_due') AND s.grace_until IS NOT NULL AND s.grace_until <= $1 AND ($2::uuid[] IS NULL OR s.org_id = ANY($2))
          AND NOT EXISTS (SELECT 1 FROM proforma_lines pl JOIN proformas pr ON pr.id = pl.proforma_id
                           WHERE pl.subscription_id = s.id AND pr.kind = 'renewal' AND pr.status IN ('receipt_submitted','awaiting_second_approval'))`, [now, scope]);
    for (const r of over) if (await this.restrict(r.id, now, "bank")) restricted++;
    return { pastDue, restricted };
  }

  /** Access closes: status 'unpaid' + restricted_at (access status "expired"). It reopens when the payment is applied. */
  private async restrict(subId: string, now: Date, via: "bank" | "card"): Promise<boolean> {
    return this.ds.transaction(async (m) => {
      const u = firstRow<SubRow>(await m.query(
        `UPDATE subscriptions SET status = 'unpaid', restricted_at = $2 WHERE id = $1 AND status IN ('active','past_due') AND grace_until IS NOT NULL AND grace_until <= $2 RETURNING *`, [subId, now]));
      if (!u) return false;
      await auditAuto(m, "system", "renewals", "subscription.restricted", "subscription", u.id, { orgId: u.org_id, changes: { status: ["past_due", "unpaid"] }, metadata: { via } });
      await emitSubscriptionEvent(m, u.id, "subscription.updated");
      await this.notice(m, u.org_id, `restricted:${u.id}:${(u.grace_until as Date).getTime()}`, u.id, "Access to your DocFlow product is paused", "Your access is paused",
        [`We did not receive the payment for ${u.product_code}, and the grace period has ended, so access is paused.`, via === "card" ? "Update your card in Manage subscriptions to reopen it." : "Pay your renewal proforma and your access reopens as soon as finance confirms it."]);
      return true;
    });
  }

  /** A cancellation requested for the end of the period takes effect for subscriptions Core bills itself. (Card cancellations come from Stripe.) */
  async finishCancellations(now: Date, scope: string[] | null = null): Promise<number> {
    const rows = await this.ds.query(
      `SELECT id FROM subscriptions WHERE payment_method IN ${CORE_BILLED} AND cancel_at_period_end AND current_period_end <= $1 AND status IN ('active','past_due','unpaid') AND ($2::uuid[] IS NULL OR org_id = ANY($2))`, [now, scope]);
    let n = 0;
    for (const r of rows) {
      await this.ds.transaction(async (m) => {
        const u = firstRow<SubRow>(await m.query(`UPDATE subscriptions SET status = 'canceled', ended_at = $2, restricted_at = NULL, grace_until = NULL, pending_plan_id = NULL, pending_change_at = NULL
                                    WHERE id = $1 AND cancel_at_period_end AND status IN ('active','past_due','unpaid') RETURNING *`, [r.id, now]));
        if (!u) return;
        n++;
        await m.query(`UPDATE subscription_items SET status = 'removed', ends_at = $2, pending_quantity = NULL WHERE subscription_id = $1 AND status <> 'removed'`, [u.id, now]);
        await auditAuto(m, "system", "renewals", "subscription.ended", "subscription", u.id, { orgId: u.org_id, changes: { status: [u.status === "canceled" ? "active" : u.status, "canceled"] } });
        await emitSubscriptionEvent(m, u.id, "subscription.canceled");
        await this.notice(m, u.org_id, `ended:${u.id}`, u.id, "Your DocFlow subscription has ended", "Your subscription has ended", [`Your ${u.product_code} subscription ended as you requested.`]);
      });
    }
    return n;
  }

  // ====================================================================== card: past due grace

  /**
   * A card subscription Stripe reports as past_due gets a grace end (once), the owner is told, and when the grace is over the
   * product is restricted ('unpaid'). A card subscription that is paid again loses its grace/restriction markers.
   * Public so the Stripe webhook can call `markCardPastDue` right after it syncs a failed renewal.
   */
  async cardGrace(now: Date, s: BillingSettings, scope: string[] | null = null): Promise<{ grace: number; restricted: number }> {
    let grace = 0; let restricted = 0;
    await this.ds.query(`UPDATE subscriptions SET grace_until = NULL, restricted_at = NULL WHERE payment_method = 'card' AND status = 'active' AND (grace_until IS NOT NULL OR restricted_at IS NOT NULL) AND ($1::uuid[] IS NULL OR org_id = ANY($1))`, [scope]);
    const rows = await this.ds.query(`SELECT id FROM subscriptions WHERE payment_method = 'card' AND stripe_subscription_id IS NOT NULL AND status = 'past_due' AND ($1::uuid[] IS NULL OR org_id = ANY($1))`, [scope]);
    for (const r of rows) {
      const state = await this.ds.transaction((m) => this.markCardPastDue(m, r.id, now, s));
      if (state === "grace_started") grace++;
      if (state === "grace_over") if (await this.restrict(r.id, now, "card")) restricted++;
    }
    return { grace, restricted };
  }

  async markCardPastDue(m: EntityManager, subId: string, now: Date, s?: BillingSettings): Promise<"grace_started" | "in_grace" | "grace_over" | "not_past_due"> {
    const settings = s ?? (await this.settings.get(m));
    const sub = firstRow<SubRow>(await m.query(`SELECT * FROM subscriptions WHERE id = $1 AND payment_method = 'card' FOR UPDATE`, [subId]));
    if (!sub || sub.status !== "past_due") return "not_past_due";
    if (sub.grace_until) return sub.grace_until.getTime() <= now.getTime() ? "grace_over" : "in_grace";
    const until = new Date(now.getTime() + settings.gracePeriodDays * DAY_MS);
    await m.query(`UPDATE subscriptions SET grace_until = $2 WHERE id = $1 AND grace_until IS NULL`, [sub.id, until]);
    await auditAuto(m, "system", "renewals", "subscription.grace_started", "subscription", sub.id, { orgId: sub.org_id, metadata: { graceUntil: until.toISOString() } });
    await this.notice(m, sub.org_id, `card_past_due:${sub.id}:${(sub.current_period_end ?? now).getTime()}`, sub.id, "We could not take your DocFlow payment", "Your card payment failed",
      [`We could not charge your card for ${sub.product_code}. Your access continues until ${utcDate(until)}.`, "Please update your card in Manage subscriptions before then to avoid losing access."]);
    return settings.gracePeriodDays === 0 ? "grace_over" : "grace_started";
  }

  /** Card subscriptions with a downgrade / reduction scheduled: Stripe's items change shortly before the period ends, so the next Stripe invoice is already right. */
  async pushCardChanges(now: Date, scope: string[] | null = null): Promise<number> {
    const subs = await this.ds.query(
      `SELECT s.id FROM subscriptions s WHERE s.payment_method = 'card' AND s.stripe_subscription_id IS NOT NULL AND s.status = 'active' AND s.current_period_end <= $1 AND ($2::uuid[] IS NULL OR s.org_id = ANY($2))
          AND (s.pending_plan_id IS NOT NULL OR EXISTS (SELECT 1 FROM subscription_items i WHERE i.subscription_id = s.id AND i.status = 'active' AND i.pending_quantity IS NOT NULL))`,
      [new Date(now.getTime() + CARD_CHANGE_LEAD_DAYS * DAY_MS), scope]);
    let n = 0;
    for (const r of subs) {
      await this.ds.transaction(async (m) => {
        const sub = firstRow<SubRow>(await m.query(`SELECT * FROM subscriptions WHERE id = $1 FOR UPDATE`, [r.id]));
        if (!sub || sub.status !== "active" || !sub.stripe_subscription_id) return;
        const comp = await this.computeRenewal(m, sub, now);
        const price = comp.lines.reduce((x, l) => x + l.amount, 0);
        await this.card.replaceItems({ stripeSubscriptionId: sub.stripe_subscription_id, interval: sub.billing_interval, lines: comp.lines, idempotencyKey: `pend:${sub.id}:${(sub.current_period_end as Date).getTime()}` });
        await m.query(`UPDATE subscriptions SET plan_id = $2, features = COALESCE($3::jsonb, features), price_amount = $4, pending_plan_id = NULL, pending_change_at = NULL WHERE id = $1`,
          [sub.id, comp.planId, comp.features ? JSON.stringify(comp.features) : null, fromFils(price)]);
        await syncItems(m, sub.id, sub.billing_interval, comp.wanted);
        await auditAuto(m, "system", "renewals", "subscription.change_applied", "subscription", sub.id, { orgId: sub.org_id, metadata: { planChanged: comp.planChanged, via: "card_renewal" } });
        await emitSubscriptionEvent(m, sub.id, "subscription.updated");
        n++;
      });
    }
    return n;
  }

  // ====================================================================== reminders

  /** One reminder per proforma per stage (3 days before, on the day, last day of grace). A late run sends only the latest stage that applies. */
  async sendReminders(now: Date, scope: string[] | null = null): Promise<number> {
    const rows = await this.ds.query(
      `SELECT pr.id, pr.org_id, pr.number, pr.public_ref, pr.amount_due, pr.renewal_date::text AS renewal_date, pr.grace_until, pr.valid_until, pr.status, pr.bank_details
         FROM proformas pr WHERE pr.kind = 'renewal' AND pr.status IN ('open','rejected') AND ($1::uuid[] IS NULL OR pr.org_id = ANY($1))`, [scope]);
    let n = 0;
    for (const p of rows) {
      const due = new Date(`${p.renewal_date}T00:00:00Z`);
      const stage = p.grace_until && now.getTime() >= new Date(p.grace_until).getTime() - DAY_MS ? "last_day"
        : now.getTime() >= due.getTime() ? "due" : now.getTime() >= due.getTime() - 3 * DAY_MS ? "soon" : null;
      if (!stage) continue;
      const who = await ownerEmail(this.ds, p.org_id);
      const text = { soon: ["Your renewal is due in a few days", `Your DocFlow renewal is due on ${p.renewal_date}.`], due: ["Your renewal is due", `Your DocFlow renewal was due on ${p.renewal_date}. Your access continues during the grace period.`],
        last_day: ["Last day before your access is paused", `Your grace period ends on ${utcDate(new Date(p.grace_until))}. After that your products are paused until the payment is confirmed.`] }[stage];
      const queued = await queueNotice(this.ds, {
        dedupeKey: `renewal_reminder:${p.id}:${stage}`, to: who.to, orgId: p.org_id,
        notice: { subject: `${text[0]} (${p.number})`, heading: text[0], paragraphs: [`Hello ${who.name}, ${text[1]}`, p.status === "rejected" ? "Our finance team could not confirm your last transfer. Please upload a new receipt." : "Transfer the amount below with the reference, then upload your receipt."],
          rows: [["Proforma", p.number], ["Payment reference", p.public_ref], ["Amount to transfer", `AED ${p.amount_due}`], ...bankNoticeRows(p.bank_details)] },
      });
      if (queued) n++;
    }
    return n;
  }

  private notice(m: EntityManager, orgId: string, dedupeKey: string, subscriptionId: string, subject: string, heading: string, paragraphs: string[]) {
    return ownerEmail(m, orgId).then((who) => queueNotice(m, { dedupeKey, to: who.to, orgId, subscriptionId, notice: { subject, heading, paragraphs: [`Hello ${who.name},`, ...paragraphs] } }));
  }
}
