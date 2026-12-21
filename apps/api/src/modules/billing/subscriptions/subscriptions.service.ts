import { Injectable, Logger } from "@nestjs/common";
import { randomBytes, randomUUID } from "node:crypto";
import { DataSource, EntityManager } from "typeorm";
import { z } from "zod";
import { firstRow } from "../../../common/utils/db";
import type { AuthUser } from "../../auth/auth.types";
import { auditAuto } from "../audit";
import { BankTransferService } from "../bank/bank-transfer.service";
import { BillingAccessService, type Owner } from "../billing-access.service";
import { conflict, notYours, unprocessable } from "../billing-errors";
import { BillingSettingsService, type BillingSettings } from "../billing-settings.service";
import { CatalogueService } from "../catalogue/catalogue.service";
import { fromFils, mulDiv, toFils } from "../pricing/money";
import type { PriceLine } from "../pricing/pricing";
import { RenewalService } from "../renewals/renewal.service";
import { emitSubscriptionEvent, syncItems, type WantedItem } from "./apply-change";
import { StripeCardChanges, type CardInfo } from "./card-changes";
import {
  amountsFor, baseFils, currentLines, loadItems, planChangeLines, prorate, renewalLinesCurrent, utcDate, type SubItem, type SubRow,
} from "./subscription-pricing";
import { UsageService } from "./usage.service";

const MONEY = z.string().regex(/^\d{1,9}(\.\d{1,2})?$/);
/** What the browser may send: ids and quantities. There is no amount field, and unknown keys are refused. `expectedTotal` only asserts what the customer saw. */
export const PlanChangeInput = z.object({ planId: z.string().uuid(), expectedTotal: MONEY.optional() }).strict();
export const AddonChangeInput = z.object({ extraId: z.string().uuid(), quantity: z.number().int().min(0).max(1000), expectedTotal: MONEY.optional() }).strict();
export const CancelAllInput = z.object({ confirm: z.literal(true) }).strict();
export type PlanChangeInputT = z.infer<typeof PlanChangeInput>;
export type AddonChangeInputT = z.infer<typeof AddonChangeInput>;

const LIVE = ["active", "past_due", "unpaid", "trialing"];
const REF_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const publicRef = () => "DF-" + Array.from(randomBytes(12), (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("").slice(0, 10);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What a paid change does to the subscription. Stored on the change order so the applied state is exactly what was charged. */
export interface ChangeSnapshot {
  type: "upgrade" | "addon"; fromPlanId: string; toPlanId: string; periodEnd: string; planName: string; priceAmount: string;
  features: Record<string, unknown> | null; items: WantedItem[]; extraId?: string; fromQuantity?: number; toQuantity?: number; sig: string;
}
interface Charge { net: number; vat: number; total: number }
/** The answer to an upgrade / add-on increase. `awaiting_transfer`: bank transfer, pay proformaId and finance approves it. `applied`: done. */
export interface ChangeResult { status: "applied" | "awaiting_transfer"; duplicate: boolean; charge: { net: string; vat: string; total: string }; proformaId?: string | null; orderId?: string }
interface Prepared { change: ChangeSnapshot; charge: Charge; lines: PriceLine[]; before: PriceLine[]; nextInvoice: { net: number; vat: number; total: number } }

/**
 * Customer subscription management. Owner only, own organisation only (BillingAccessService: an unknown, malformed or foreign
 * organisation or subscription id all give the same 403). The browser sends ids and quantities; every amount is computed here
 * from the stored subscription and the current catalogue, in integer fils.
 *  - upgrade: effective immediately after payment; the unused part of the paid period is charged (proration preview first)
 *  - downgrade: scheduled for the renewal, refused while usage does not fit the lower plan
 *  - add-on increase: prorated and charged now; reduction at renewal if usage fits
 *  - cancel: at the end of the paid period; cancel-all repeats that for each product after a confirmation flag
 *  - card subscriptions charge through Stripe off session; bank-transfer subscriptions get a change order + proforma and wait for finance
 */
@Injectable()
export class SubscriptionsService {
  private readonly log = new Logger("Subscriptions");

  constructor(
    private readonly ds: DataSource, private readonly access: BillingAccessService, private readonly settings: BillingSettingsService, private readonly catalogue: CatalogueService,
    private readonly usage: UsageService, private readonly bank: BankTransferService, private readonly renewals: RenewalService, private readonly card: StripeCardChanges,
  ) {}

  // ====================================================================== read

  /** Everything "Manage subscriptions" shows: one row per product, the summary, invoices, the payment method and live usage. */
  async dashboard(user: AuthUser, orgId: string, now = new Date()) {
    const owner = await this.access.requireOwner(user, orgId);
    const s = await this.settings.get();
    const subs = await this.ds.query(
      `SELECT s.*, p.name AS plan_name, p.seats_included, pr.name AS product_name FROM subscriptions s JOIN plans p ON p.id = s.plan_id JOIN products pr ON pr.code = s.product_code
        WHERE s.org_id = $1 AND s.status IN ('trialing','active','past_due','unpaid','paused') ORDER BY pr.name, s.created_at` , [owner.orgId]) as (SubRow & { plan_name: string; seats_included: number | null; product_name: string })[];
    const rows = [];
    for (const sub of subs) {
      const items = await loadItems(this.ds as never, sub.id) as SubItem[];
      const next = await this.nextInvoice(sub, items, s);
      const base = baseFils(sub, items);
      const plans = await this.ds.query(
        `SELECT id, name, price_amount FROM plans WHERE product_code = $1 AND billing_interval = $2 AND interval_count = 1 AND status = 'active' AND is_public AND NOT is_preorder AND id <> $3 ORDER BY price_amount`, [sub.product_code, sub.billing_interval, sub.plan_id]) as { id: string; name: string; price_amount: string }[];
      const limits = this.usage.limitsFor(sub.features ?? {}, sub.seats_included, items.filter((i) => i.kind === "addon").map((i) => ({ unlocks: i.unlocks, quantity: i.quantity })));
      const [pendingPlan] = sub.pending_plan_id ? await this.ds.query(`SELECT id, name FROM plans WHERE id = $1`, [sub.pending_plan_id]) : [];
      const active = ["active", "past_due"].includes(sub.status) && !sub.cancel_at_period_end;
      rows.push({
        id: sub.id, productCode: sub.product_code, productName: sub.product_name, planId: sub.plan_id, planName: sub.plan_name, status: sub.status, interval: sub.billing_interval,
        paymentMethod: sub.payment_method, price: sub.price_amount, renewalDate: sub.current_period_end, nextInvoice: { net: fromFils(next.net), vat: fromFils(next.vat), total: fromFils(next.total) },
        cancelAtPeriodEnd: sub.cancel_at_period_end, restricted: sub.restricted_at !== null, graceUntil: sub.grace_until,
        pendingChange: pendingPlan ? { planId: pendingPlan.id, planName: pendingPlan.name, at: sub.pending_change_at } : null,
        items: items.map((i) => ({ extraId: i.extra_id, name: i.name, kind: i.kind, quantity: i.quantity, pendingQuantity: i.pending_quantity, unitPrice: i.unit_price, maxQuantity: i.max_quantity })),
        usage: await this.usage.view(this.ds as never, owner.orgId, sub.product_code, limits),
        actions: {
          upgrade: active && sub.status === "active" ? plans.filter((p) => toFils(p.price_amount) > base).map((p) => ({ planId: p.id, name: p.name })) : [],
          downgrade: active && sub.status === "active" ? plans.filter((p) => toFils(p.price_amount) < base).map((p) => ({ planId: p.id, name: p.name })) : [],
          cancel: LIVE.includes(sub.status) && !sub.cancel_at_period_end, resume: LIVE.includes(sub.status) && sub.cancel_at_period_end,
        },
      });
    }
    const live = subs.filter((x) => ["active", "past_due"].includes(x.status) && !x.cancel_at_period_end && x.current_period_end);
    const firstEnd = live.length ? new Date(Math.min(...live.map((x) => (x.current_period_end as Date).getTime()))) : null;
    const dueThatDay = live.filter((x) => firstEnd && utcDate(x.current_period_end as Date) === utcDate(firstEnd));
    let dueTotal = 0;
    for (const x of dueThatDay) dueTotal += (await this.nextInvoice(x, await loadItems(this.ds as never, x.id), s)).total;
    const invoices = await this.ds.query(
      `SELECT id, COALESCE(core_invoice_number, invoice_number) AS number, product_code AS "productCode", plan_name AS "planName", status, kind, payment_method AS "paymentMethod", billing_reason AS reason,
              amount_due AS "amountDue", amount_paid AS "amountPaid", tax_amount AS vat, refunded_amount AS "refunded", issued_at AS "issuedAt", paid_at AS "paidAt", period_start AS "periodStart", period_end AS "periodEnd",
              hosted_invoice_url AS "hostedUrl", receipt_url AS "receiptUrl"
         FROM transactions WHERE org_id = $1 AND status IN ('paid', 'refunded') ORDER BY issued_at DESC, id LIMIT 50`, [owner.orgId]);
    const awaiting = await this.ds.query(
      `SELECT id, number, public_ref AS reference, kind, status, amount_due AS "amountDue", valid_until AS "validUntil" FROM proformas WHERE org_id = $1 AND status IN ('open','receipt_submitted','awaiting_second_approval','rejected') ORDER BY created_at DESC LIMIT 20`, [owner.orgId]);
    const cardSub = subs.find((x) => x.payment_method === "card" && x.stripe_subscription_id);
    const card: CardInfo | null = cardSub ? await this.card.card(cardSub.stripe_subscription_id as string).catch(() => null) : null;
    return {
      currency: "AED",
      summary: {
        activeProducts: live.length, nextRenewal: firstEnd ? { date: firstEnd, amountDue: fromFils(dueTotal), products: dueThatDay.map((x) => x.product_code) } : null,
      },
      subscriptions: rows, invoices, awaitingPayment: awaiting,
      paymentMethod: { card, bankTransfer: subs.some((x) => x.payment_method === "bank_transfer"), methods: [...new Set(subs.map((x) => x.payment_method))] },
    };
  }

  /** The next invoice as the customer will see it. Read-only: no scheduled change is dropped here. */
  private async nextInvoice(sub: SubRow & { plan_name?: string }, items: SubItem[], s: BillingSettings) {
    const name = sub.plan_name ?? "";
    let lines = renewalLinesCurrent(sub, items, name);
    if (sub.pending_plan_id) { try { lines = (await planChangeLines(this.ds as never, this.catalogue, sub, items, sub.pending_plan_id)).recurring; } catch { /* the renewal will drop it */ } }
    return amountsFor(this.ds as never, sub, lines, s.vatBp);
  }

  // ====================================================================== upgrade

  async previewUpgrade(user: AuthUser, orgId: string, subId: string, input: unknown, now = new Date()) {
    const i = PlanChangeInput.parse(input);
    const owner = await this.access.requireOwner(user, orgId);
    const sub = await this.owned(this.ds as never, owner, subId, false);
    const p = await this.prepareUpgrade(this.ds as never, sub, i.planId, now);
    return this.previewView(sub, p);
  }

  /** Upgrade now. Card: charged off session on the saved card. Bank transfer: a change proforma, applied when finance approves it. Repeating it never charges twice. */
  async upgrade(user: AuthUser, orgId: string, subId: string, input: unknown, now = new Date()): Promise<ChangeResult> {
    const i = PlanChangeInput.parse(input);
    const owner = await this.access.requireOwner(user, orgId);
    return this.executeChange(owner, subId, now, i.expectedTotal, (m, sub) => this.prepareUpgrade(m, sub, i.planId, now), `upgrade:${i.planId}`);
  }

  private async prepareUpgrade(m: EntityManager, sub: SubRow, targetPlanId: string, now: Date): Promise<Prepared> {
    this.assertChangeable(sub);
    if (sub.plan_id === targetPlanId) throw conflict("ALREADY_ON_PLAN", "You are already on this plan.");
    const s = await this.settings.get(m);
    const items = await loadItems(m, sub.id);
    const before = currentLines(sub, items, sub.plan_name ?? "");
    const target = await planChangeLines(m, this.catalogue, sub, items, targetPlanId);
    if (toFils(target.plan.price_amount) <= baseFils(sub, items)) throw unprocessable("NOT_AN_UPGRADE", "This plan costs the same or less. Choose Downgrade instead.");
    const lines = target.recurring;
    const was = await amountsFor(m, sub, before, s.vatBp); const will = await amountsFor(m, sub, lines, s.vatBp);
    const diff = will.net - was.net;
    if (diff <= 0) throw unprocessable("NOT_AN_UPGRADE", "This change does not increase your price. Choose Downgrade instead.");
    const net = prorate(diff, sub.current_period_start as Date, sub.current_period_end as Date, now);
    const vat = mulDiv(net, s.vatBp, 10000);
    const price = lines.reduce((x, l) => x + l.amount, 0);
    return {
      lines, before, nextInvoice: { net: will.net, vat: will.vat, total: will.total }, charge: { net, vat, total: net + vat },
      change: {
        type: "upgrade", fromPlanId: sub.plan_id, toPlanId: target.plan.id, periodEnd: (sub.current_period_end as Date).toISOString(), planName: target.plan.name, priceAmount: fromFils(price),
        features: target.includedFeatures, items: target.extras.map((e) => ({ extraId: e.extraId, kind: e.kind, quantity: e.quantity, unitPrice: e.unitPrice })), sig: `upgrade:${target.plan.id}`,
      },
    };
  }

  // ====================================================================== downgrade (at renewal)

  /** Takes effect at the next renewal, and only if what the organisation uses today fits the lower plan. */
  async scheduleDowngrade(user: AuthUser, orgId: string, subId: string, input: unknown, now = new Date()) {
    const i = PlanChangeInput.parse(input);
    const owner = await this.access.requireOwner(user, orgId);
    return this.ds.transaction(async (m) => {
      const sub = await this.owned(m, owner, subId, true);
      this.assertChangeable(sub);
      if (sub.plan_id === i.planId) throw conflict("ALREADY_ON_PLAN", "You are already on this plan.");
      const items = await loadItems(m, sub.id);
      const target = await planChangeLines(m, this.catalogue, sub, items, i.planId);
      if (toFils(target.plan.price_amount) >= baseFils(sub, items)) throw unprocessable("NOT_A_DOWNGRADE", "This plan costs the same or more. Choose Upgrade instead.");
      const units = await this.units(m, target.extras.filter((e) => e.kind === "addon"));
      await this.usage.assertFits(m, sub.org_id, sub.product_code, this.usage.limitsFor(target.includedFeatures, target.plan.seats_included, units));
      if (sub.pending_plan_id === target.plan.id) return { status: "scheduled", planId: target.plan.id, at: sub.pending_change_at, duplicate: true };
      await m.query(`UPDATE subscriptions SET pending_plan_id = $2, pending_change_at = current_period_end WHERE id = $1`, [sub.id, target.plan.id]);
      await auditAuto(m, "user", owner.userId, "subscription.downgrade_scheduled", "subscription", sub.id, { orgId: sub.org_id, changes: { pendingPlan: [sub.pending_plan_id, target.plan.id] } });
      await this.renewals.refresh(m, sub.id, now);
      return { status: "scheduled", planId: target.plan.id, planName: target.plan.name, at: sub.current_period_end, duplicate: false };
    });
  }

  async cancelDowngrade(user: AuthUser, orgId: string, subId: string, now = new Date()) {
    const owner = await this.access.requireOwner(user, orgId);
    return this.ds.transaction(async (m) => {
      const sub = await this.owned(m, owner, subId, true);
      if (!sub.pending_plan_id) return { status: "none", duplicate: true };
      await m.query(`UPDATE subscriptions SET pending_plan_id = NULL, pending_change_at = NULL WHERE id = $1`, [sub.id]);
      await auditAuto(m, "user", owner.userId, "subscription.downgrade_cancelled", "subscription", sub.id, { orgId: sub.org_id });
      await this.renewals.refresh(m, sub.id, now);
      return { status: "none", duplicate: false };
    });
  }

  // ====================================================================== add-ons

  async previewAddon(user: AuthUser, orgId: string, subId: string, input: unknown, now = new Date()) {
    const i = AddonChangeInput.parse(input);
    const owner = await this.access.requireOwner(user, orgId);
    const sub = await this.owned(this.ds as never, owner, subId, false);
    const cur = (await loadItems(this.ds as never, sub.id)).find((x) => x.extra_id === i.extraId)?.quantity ?? 0;
    if (i.quantity < cur) {
      await this.assertReductionFits(this.ds as never, sub, i.extraId, i.quantity);
      return { kind: "reduction", effectiveAt: sub.current_period_end, fromQuantity: cur, toQuantity: i.quantity, charge: { net: "0.00", vat: "0.00", total: "0.00" } };
    }
    const p = await this.prepareAddonIncrease(this.ds as never, sub, i.extraId, i.quantity, now);
    return { kind: "increase", ...this.previewView(sub, p), fromQuantity: cur, toQuantity: i.quantity };
  }

  /** More of an add-on: charged now for the unused part of the period. Fewer: scheduled for the renewal when usage fits. */
  async changeAddon(user: AuthUser, orgId: string, subId: string, input: unknown, now = new Date()) {
    const i = AddonChangeInput.parse(input);
    const owner = await this.access.requireOwner(user, orgId);
    const sub0 = await this.owned(this.ds as never, owner, subId, false);
    const cur0 = (await loadItems(this.ds as never, sub0.id)).find((x) => x.extra_id === i.extraId);
    if ((cur0?.quantity ?? 0) < i.quantity) {
      return this.executeChange(owner, subId, now, i.expectedTotal, (m, sub) => this.prepareAddonIncrease(m, sub, i.extraId, i.quantity, now), `addon:${i.extraId}:${i.quantity}`);
    }
    return this.ds.transaction(async (m) => {
      const sub = await this.owned(m, owner, subId, true);
      this.assertChangeable(sub);
      const item = (await loadItems(m, sub.id)).find((x) => x.extra_id === i.extraId && x.kind === "addon");
      if (!item) throw conflict("ADDON_NOT_FOUND", "This add-on is not on your subscription.");
      if (i.quantity === item.quantity) {
        if (item.pending_quantity === null) throw conflict("NO_CHANGE", "That is already your quantity.");
        await m.query(`UPDATE subscription_items SET pending_quantity = NULL, status = 'active' WHERE id = $1`, [item.id]);
        await this.renewals.refresh(m, sub.id, now);
        return { status: "reduction_cancelled", duplicate: false };
      }
      if (item.pending_quantity === i.quantity) return { status: "scheduled", quantity: i.quantity, at: sub.current_period_end, duplicate: true };
      await this.assertReductionFits(m, sub, i.extraId, i.quantity);
      await m.query(`UPDATE subscription_items SET pending_quantity = $2 WHERE id = $1`, [item.id, i.quantity]);
      await auditAuto(m, "user", owner.userId, "subscription.addon_reduction_scheduled", "subscription", sub.id, { orgId: sub.org_id, changes: { quantity: [item.quantity, i.quantity] }, metadata: { extraId: i.extraId } });
      await this.renewals.refresh(m, sub.id, now);
      return { status: "scheduled", quantity: i.quantity, at: sub.current_period_end, duplicate: false };
    });
  }

  private async assertReductionFits(m: EntityManager, sub: SubRow, extraId: string, quantity: number) {
    const items = await loadItems(m, sub.id);
    const item = items.find((x) => x.extra_id === extraId && x.kind === "addon");
    if (!item) throw conflict("ADDON_NOT_FOUND", "This add-on is not on your subscription.");
    const [plan] = await m.query(`SELECT seats_included FROM plans WHERE id = $1`, [sub.plan_id]);
    const units = items.filter((x) => x.kind === "addon").map((x) => ({ unlocks: x.unlocks, quantity: x.extra_id === extraId ? quantity : x.pending_quantity ?? x.quantity }));
    await this.usage.assertFits(m, sub.org_id, sub.product_code, this.usage.limitsFor(sub.features ?? {}, plan.seats_included, units));
  }

  private async prepareAddonIncrease(m: EntityManager, sub: SubRow, extraId: string, quantity: number, now: Date): Promise<Prepared> {
    this.assertChangeable(sub);
    const s = await this.settings.get(m);
    const items = await loadItems(m, sub.id);
    const existing = items.find((x) => x.extra_id === extraId);
    if (existing && existing.kind !== "addon") throw unprocessable("NOT_AN_ADDON", "This item is a module, not an add-on.");
    if (quantity <= (existing?.quantity ?? 0)) throw conflict("NO_CHANGE", "Choose a higher quantity.");
    const [e] = await m.query(`SELECT * FROM extras WHERE id = $1 AND product_code = $2 AND kind = 'addon' AND status = 'active'`, [extraId, sub.product_code]);
    if (!e) throw unprocessable("EXTRA_NOT_AVAILABLE", "This add-on is not available.");
    if (e.max_quantity !== null && quantity > e.max_quantity) throw unprocessable("ADDON_QUANTITY", `You can have at most ${e.max_quantity} × ${e.name}.`);
    let unit: string;
    if (existing) unit = existing.unit_price; // the price copied when it was bought
    else {
      const [pe] = await m.query(
        `SELECT pe.* FROM plan_extras pe JOIN plans p ON p.product_code = pe.product_code AND p.plan_family_code = pe.plan_family_code WHERE p.id = $1 AND pe.extra_id = $2 AND pe.availability = 'paid'`, [sub.plan_id, extraId]);
      if (!pe) throw unprocessable("ADDON_NOT_AVAILABLE", `${e.name} is not available on your plan.`);
      const v = sub.billing_interval === "year" ? (pe.price_yearly ?? e.price_yearly) : (pe.price_monthly ?? e.price_monthly);
      if (v === null || v === undefined) throw unprocessable("EXTRA_NOT_AVAILABLE_INTERVAL", `${e.name} is not sold for this billing period.`);
      unit = fromFils(toFils(v));
    }
    const before = currentLines(sub, items, sub.plan_name ?? "");
    const wanted: WantedItem[] = items.map((x) => ({ extraId: x.extra_id, kind: x.kind, quantity: x.extra_id === extraId ? quantity : x.quantity, unitPrice: x.unit_price }));
    if (!existing) wanted.push({ extraId, kind: "addon", quantity, unitPrice: unit });
    const base = baseFils(sub, items);
    const lines: PriceLine[] = [
      before[0],
      ...wanted.map((w): PriceLine => { const name = items.find((x) => x.extra_id === w.extraId)?.name ?? e.name; return { type: w.kind, refId: w.extraId, name, quantity: w.quantity, unit: toFils(w.unitPrice), amount: toFils(w.unitPrice) * w.quantity }; }),
    ];
    const was = await amountsFor(m, sub, before, s.vatBp); const will = await amountsFor(m, sub, lines, s.vatBp);
    const diff = will.net - was.net;
    if (diff <= 0) throw unprocessable("NO_CHARGE", "This change has no charge. Contact support if you expected one.");
    const net = prorate(diff, sub.current_period_start as Date, sub.current_period_end as Date, now);
    const vat = mulDiv(net, s.vatBp, 10000);
    return {
      lines, before, nextInvoice: { net: will.net, vat: will.vat, total: will.total }, charge: { net, vat, total: net + vat },
      change: {
        type: "addon", fromPlanId: sub.plan_id, toPlanId: sub.plan_id, periodEnd: (sub.current_period_end as Date).toISOString(), planName: sub.plan_name ?? "", priceAmount: fromFils(base + wanted.reduce((x, w) => x + toFils(w.unitPrice) * w.quantity, 0)),
        features: null, items: wanted, extraId, fromQuantity: existing?.quantity ?? 0, toQuantity: quantity, sig: `addon:${extraId}:${quantity}`,
      },
    };
  }

  // ====================================================================== charging and applying a change

  private previewView(sub: SubRow, p: Prepared) {
    return {
      currency: "AED", subscriptionId: sub.id, effective: "immediately after payment", periodEnd: sub.current_period_end, paymentMethod: sub.payment_method,
      fromPlan: sub.plan_name, toPlan: p.change.planName, newPrice: p.change.priceAmount,
      proration: { net: fromFils(p.charge.net), vat: fromFils(p.charge.vat), total: fromFils(p.charge.total) },
      nextInvoice: { net: fromFils(p.nextInvoice.net), vat: fromFils(p.nextInvoice.vat), total: fromFils(p.nextInvoice.total) },
    };
  }

  /** Shared by upgrade and add-on increase. Bank: one open change per subscription (a repeat returns it). Card: deterministic Stripe keys, so a double click charges once. */
  private async executeChange(owner: Owner, subId: string, now: Date, expected: string | undefined, prepare: (m: EntityManager, sub: SubRow) => Promise<Prepared>, _sig: string): Promise<ChangeResult> {
    const check = (p: Prepared) => { if (expected !== undefined && toFils(expected) !== p.charge.total) throw conflict("PRICE_CHANGED", "The amount changed. Review the new total and confirm again.", { total: fromFils(p.charge.total) }); };

    // card: look first without a lock, charge, then apply under the lock
    const peek = await this.owned(this.ds as never, owner, subId, false);
    if (peek.payment_method === "card") {
      const prep = await prepare(this.ds as never, peek);
      check(prep);
      if (prep.charge.total === 0) return this.ds.transaction(async (m) => this.applyLocked(m, owner, subId, prep, now, { via: "none" }));
      if (!peek.stripe_subscription_id || !owner.stripeCustomerId) throw conflict("NO_CARD", "No card is saved for this subscription. Add a card first.");
      const attempt = await this.attempt(peek.id);
      const key = `chg:${peek.id}:${(peek.current_period_end as Date).getTime()}:${prep.change.sig}:${attempt}`;
      const settings = await this.settings.get();
      const res = await this.card.charge({
        customerId: owner.stripeCustomerId, stripeSubscriptionId: peek.stripe_subscription_id, netFils: prep.charge.net, vatRate: settings.vatRate, expectedTotalFils: prep.charge.total,
        description: `DocFlow ${prep.change.type === "upgrade" ? "plan upgrade" : "add-on"} (${peek.product_code})`, idempotencyKey: key,
      });
      if (!res.paid) {
        await auditAuto(this.ds, "user", owner.userId, "subscription.change_failed", "subscription", peek.id, { orgId: peek.org_id, metadata: { invoiceId: res.invoiceId, reason: res.failure ?? "declined", amount: fromFils(prep.charge.total) } });
        if (res.failure === "AMOUNT_MISMATCH") throw conflict("AMOUNT_MISMATCH", "The payment amount did not match. Nothing was charged.");
        throw unprocessable("PAYMENT_FAILED", res.failure ?? "Your card was declined.");
      }
      const out = await this.ds.transaction((m) => this.applyLocked(m, owner, subId, prep, now, { via: "card", invoiceId: res.invoiceId, tax: res.taxFils, amountPaid: res.amountDue, receiptUrl: res.receiptUrl }));
      if (!out.duplicate) await this.pushToStripe(peek, prep, key);
      return out;
    }

    return this.ds.transaction(async (m) => {
      const sub = await this.owned(m, owner, subId, true);
      const pending = await this.pendingChange(m, sub.id);
      const prep = await prepare(m, sub);
      if (pending) { // a replay of the same request is answered from the open change; a different one is refused
        if (pending.lines?.change?.sig === prep.change.sig) return { status: "awaiting_transfer", proformaId: pending.proforma_id, orderId: pending.order_id, duplicate: true, charge: this.chargeView(prep.charge) };
        throw conflict("CHANGE_PENDING", "You already have a plan change waiting for payment. Finish or cancel it first.");
      }
      check(prep);
      if (prep.charge.total === 0) return this.applyLocked(m, owner, subId, prep, now, { via: "none" });
      const s = await this.settings.get(m);
      const expires = new Date(now.getTime() + s.proformaValidityDays * 86400_000);
      const [o] = await m.query(
        `INSERT INTO orders (public_ref, org_id, user_id, quote_id, payment_method, status, vat_rate, subtotal, discount_total, vat_total, total, wallet_applied, due_now, idempotency_key, expires_at)
         VALUES ($1,$2,$3,NULL,'bank_transfer','awaiting_transfer',$4,$5,0,$6,$7,0,$7,$8,$9) RETURNING *`,
        [publicRef(), sub.org_id, owner.userId, s.vatRate, fromFils(prep.charge.net), fromFils(prep.charge.vat), fromFils(prep.charge.total), `chg-${randomUUID()}`, expires]);
      const [it] = await m.query(
        `INSERT INTO order_items (order_id, product_code, plan_id, billing_interval, kind, lines, subtotal, discount, net, vat, total, wallet_applied, charge_amount, subscription_id, position)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,0,$7,$8,$9,0,$9,$10,0) RETURNING *`,
        [o.id, sub.product_code, prep.change.toPlanId, sub.billing_interval, prep.change.type === "upgrade" ? "plan_change" : "addon_change", JSON.stringify({ change: prep.change }),
         fromFils(prep.charge.net), fromFils(prep.charge.vat), fromFils(prep.charge.total), sub.id]);
      const p = await this.bank.issueOrderProforma(m, o, [it], owner);
      await auditAuto(m, "user", owner.userId, "subscription.change_requested", "subscription", sub.id, { orgId: sub.org_id, metadata: { proforma: p.number, type: prep.change.type, total: fromFils(prep.charge.total) } });
      return { status: "awaiting_transfer", proformaId: p.id, orderId: o.id, duplicate: false, charge: this.chargeView(prep.charge) };
    });
  }

  private chargeView(c: Charge) { return { net: fromFils(c.net), vat: fromFils(c.vat), total: fromFils(c.total) }; }

  private async pendingChange(m: EntityManager, subId: string) {
    const [r] = await m.query(
      `SELECT i.id AS item_id, i.lines, o.id AS order_id, (SELECT p.id FROM proformas p WHERE p.order_id = o.id AND p.status NOT IN ('void','expired') LIMIT 1) AS proforma_id
         FROM order_items i JOIN orders o ON o.id = i.order_id
        WHERE i.subscription_id = $1 AND i.kind IN ('plan_change','addon_change') AND i.payment_status = 'pending' AND o.status = 'awaiting_transfer' ORDER BY i.created_at DESC LIMIT 1`, [subId]);
    return r as { item_id: string; lines: { change: ChangeSnapshot }; order_id: string; proforma_id: string | null } | undefined;
  }

  private async attempt(subId: string): Promise<number> {
    const [r] = await this.ds.query(`SELECT count(*)::int AS n FROM audit_log WHERE target_type = 'subscription' AND target_id = $1 AND action = 'subscription.change_failed'`, [subId]);
    return r.n + 1;
  }

  /** Applies a charged (card) or free change under the subscription lock. A second concurrent request finds the change already applied and answers "duplicate". */
  private async applyLocked(m: EntityManager, owner: Owner, subId: string, prep: Prepared, now: Date, how: { via: "card" | "none"; invoiceId?: string; tax?: number; amountPaid?: number; receiptUrl?: string | null }): Promise<ChangeResult> {
    const sub = await this.owned(m, owner, subId, true);
    if (how.invoiceId) {
      const done = await m.query(`SELECT 1 FROM transactions WHERE stripe_invoice_id = $1`, [how.invoiceId]);
      if (done.length) return { status: "applied", duplicate: true, charge: this.chargeView(prep.charge) };
    }
    const stale = prep.change.type === "upgrade" ? sub.plan_id !== prep.change.fromPlanId
      : ((await loadItems(m, sub.id)).find((x) => x.extra_id === prep.change.extraId)?.quantity ?? 0) !== prep.change.fromQuantity;
    if (stale || new Date(sub.current_period_end as Date).toISOString() !== prep.change.periodEnd) {
      if (how.via === "card") throw conflict("SUBSCRIPTION_CHANGED", "Your subscription changed while we were processing. Please refresh and check it.");
      return { status: "applied", duplicate: true, charge: this.chargeView(prep.charge) };
    }
    await this.applyChange(m, sub, prep.change, { owner: owner.userId, via: how.via, invoiceId: how.invoiceId, proformaId: null, total: prep.charge.total, net: prep.charge.net, vat: how.tax ?? prep.charge.vat, paid: how.amountPaid ?? prep.charge.total, receiptUrl: how.receiptUrl, now });
    return { status: "applied", duplicate: false, charge: this.chargeView(prep.charge) };
  }

  /** The state change itself, and the invoice that goes with it. */
  private async applyChange(m: EntityManager, sub: SubRow, c: ChangeSnapshot, o: { owner: string; via: "card" | "bank" | "none"; invoiceId?: string; proformaId: string | null; orderId?: string | null; orderItemId?: string | null; total: number; net: number; vat: number; paid: number; receiptUrl?: string | null; now: Date }) {
    await m.query(
      `UPDATE subscriptions SET plan_id = $2, features = COALESCE($3::jsonb, features), price_amount = $4, pending_plan_id = CASE WHEN $5 THEN NULL ELSE pending_plan_id END, pending_change_at = CASE WHEN $5 THEN NULL ELSE pending_change_at END WHERE id = $1`,
      [sub.id, c.toPlanId, c.features ? JSON.stringify(c.features) : null, c.priceAmount, c.type === "upgrade"]);
    await syncItems(m, sub.id, sub.billing_interval, c.items, c.type === "addon");
    if (o.total > 0) {
      const number = o.via === "bank" ? await this.settings.nextNumber(m, "tax_invoice", o.now) : null;
      await m.query(
        `INSERT INTO transactions (stripe_invoice_id, invoice_number, org_id, subscription_id, product_code, plan_name, status, billing_reason, currency, amount_due, amount_paid, tax_amount, period_start, period_end,
                                   issued_at, paid_at, last_event_at, payment_method, core_invoice_number, order_id, order_item_id, proforma_id, kind, net_amount, discount_amount, wallet_amount, receipt_url)
         VALUES ($1,$2,$3,$4,$5,$6,'paid','subscription_update','AED',$7,$7,$8,$9,$10,now(),now(),now(),$11,$12,$13,$14,$15,'invoice',$16,0,0,$17)`,
        [o.invoiceId ?? null, number ?? o.invoiceId, sub.org_id, sub.id, sub.product_code, c.planName, fromFils(o.paid), fromFils(o.vat), o.now, sub.current_period_end,
         o.via === "bank" ? "bank_transfer" : "card", number, o.orderId ?? null, o.orderItemId ?? null, o.proformaId, fromFils(o.net), o.receiptUrl ?? null]);
    }
    await auditAuto(m, "user", o.owner, c.type === "upgrade" ? "subscription.upgraded" : "subscription.addon_changed", "subscription", sub.id,
      { orgId: sub.org_id, changes: c.type === "upgrade" ? { plan: [c.fromPlanId, c.toPlanId] } : { quantity: [c.fromQuantity, c.toQuantity] }, metadata: { via: o.via, total: fromFils(o.total) } });
    await emitSubscriptionEvent(m, sub.id, "subscription.updated");
  }

  /** The Stripe items follow the change. Core already holds the truth; a failure here is logged and audited for reconciliation, never hidden. */
  private async pushToStripe(sub: SubRow, prep: Prepared, key: string) {
    try {
      await this.card.replaceItems({ stripeSubscriptionId: sub.stripe_subscription_id as string, interval: sub.billing_interval, lines: prep.lines, idempotencyKey: key });
    } catch (e) {
      this.log.error(`Stripe items for ${sub.id} not updated: ${(e as Error).message}`);
      await auditAuto(this.ds, "system", "subscriptions", "subscription.sync_failed", "subscription", sub.id, { orgId: sub.org_id, metadata: { error: (e as Error).message.slice(0, 200) } });
    }
  }

  /**
   * Finance approved the change proforma: apply the change inside the approval transaction. Called by FulfilmentService.markPaid for
   * order items whose kind is not 'new'. Replays are harmless (the item is only marked paid once by markPaid). When the subscription
   * moved on meanwhile, the money goes to the wallet instead of changing a different state.
   */
  async applyChangePayment(m: EntityManager, item: { id: string; order_id: string; subscription_id: string | null; lines: { change: ChangeSnapshot }; total: string; net: string; vat: string }, proformaId: string | null, now = new Date()): Promise<void> {
    const c = item.lines.change;
    const locked = item.subscription_id ? firstRow<SubRow>(await m.query(`SELECT * FROM subscriptions WHERE id = $1 FOR UPDATE`, [item.subscription_id])) : undefined;
    const sub = locked ? { ...locked, plan_name: (await m.query(`SELECT name FROM plans WHERE id = $1`, [locked.plan_id]))[0].name as string } : undefined;
    let ok = !!sub && ["active", "past_due"].includes(sub.status) && !!sub.current_period_end;
    if (ok && c.type === "upgrade") ok = sub!.plan_id === c.fromPlanId;
    if (ok && c.type === "addon") ok = ((await loadItems(m, sub!.id)).find((x) => x.extra_id === c.extraId)?.quantity ?? 0) === c.fromQuantity;
    if (!ok || !sub) {
      const [o] = await m.query(`SELECT org_id FROM orders WHERE id = $1`, [item.order_id]);
      await m.query(`SELECT id FROM organisations WHERE id = $1 FOR UPDATE`, [o.org_id]);
      await m.query(`INSERT INTO wallet_ledger (org_id, entry_type, amount, reason, actor, idempotency_key) VALUES ($1,'adjustment',$2,'Plan change payment could not be applied','system',$3) ON CONFLICT (idempotency_key) DO NOTHING`, [o.org_id, item.total, `change_unapplied:${item.id}`]);
      await auditAuto(m, "system", "subscriptions", "subscription.change_unapplied", "subscription", item.subscription_id ?? item.id, { orgId: o.org_id, metadata: { orderItemId: item.id, credited: item.total } });
      return;
    }
    await this.applyChange(m, sub, c, { owner: "bank-approval", via: "bank", proformaId, orderId: item.order_id, orderItemId: item.id, total: toFils(item.total), net: toFils(item.net), vat: toFils(item.vat), paid: toFils(item.total), now });
  }

  // ====================================================================== cancel

  async cancel(user: AuthUser, orgId: string, subId: string, now = new Date()) {
    const owner = await this.access.requireOwner(user, orgId);
    return this.cancelOne(owner, subId, now);
  }

  private async cancelOne(owner: Owner, subId: string, now: Date) {
    return this.ds.transaction(async (m) => {
      const sub = await this.owned(m, owner, subId, true);
      if (!LIVE.includes(sub.status)) throw conflict("NOT_CANCELLABLE", "This subscription is not active.");
      if (sub.cancel_at_period_end) return { status: "cancelling", endsAt: sub.current_period_end, duplicate: true, subscriptionId: sub.id, productCode: sub.product_code };
      if (sub.status === "trialing" && !sub.stripe_subscription_id) {
        await m.query(`UPDATE subscriptions SET status = 'canceled', canceled_at = $2, ended_at = $2 WHERE id = $1`, [sub.id, now]);
        await emitSubscriptionEvent(m, sub.id, "subscription.canceled");
        await auditAuto(m, "user", owner.userId, "subscription.cancelled", "subscription", sub.id, { orgId: sub.org_id, metadata: { trial: true } });
        return { status: "ended", endsAt: now, duplicate: false, subscriptionId: sub.id, productCode: sub.product_code };
      }
      if (sub.payment_method === "card" && sub.stripe_subscription_id) await this.card.setCancelAtPeriodEnd(sub.stripe_subscription_id, true, `cancel:${sub.id}:${(sub.current_period_end as Date)?.getTime()}`);
      await m.query(`UPDATE subscriptions SET cancel_at_period_end = true, canceled_at = $2, pending_plan_id = NULL, pending_change_at = NULL WHERE id = $1`, [sub.id, now]);
      await m.query(`UPDATE subscription_items SET pending_quantity = NULL WHERE subscription_id = $1`, [sub.id]);
      await this.renewals.dropFromOpenProforma(m, sub.id);
      await auditAuto(m, "user", owner.userId, "subscription.cancel_requested", "subscription", sub.id, { orgId: sub.org_id, changes: { cancelAtPeriodEnd: [false, true] }, metadata: { endsAt: sub.current_period_end } });
      return { status: "cancelling", endsAt: sub.current_period_end, duplicate: false, subscriptionId: sub.id, productCode: sub.product_code };
    });
  }

  async resume(user: AuthUser, orgId: string, subId: string, now = new Date()) {
    const owner = await this.access.requireOwner(user, orgId);
    return this.ds.transaction(async (m) => {
      const sub = await this.owned(m, owner, subId, true);
      if (!sub.cancel_at_period_end || !LIVE.includes(sub.status)) return { status: "active", duplicate: true };
      if (sub.payment_method === "card" && sub.stripe_subscription_id) await this.card.setCancelAtPeriodEnd(sub.stripe_subscription_id, false, `resume:${sub.id}:${(sub.current_period_end as Date)?.getTime()}`);
      await m.query(`UPDATE subscriptions SET cancel_at_period_end = false, canceled_at = NULL WHERE id = $1`, [sub.id]);
      await auditAuto(m, "user", owner.userId, "subscription.cancel_withdrawn", "subscription", sub.id, { orgId: sub.org_id });
      await this.renewals.refresh(m, sub.id, now);
      return { status: "active", duplicate: false };
    });
  }

  /** Cancels every product of the organisation at the end of its own paid period. Needs `{ confirm: true }`. One product failing does not stop the others. */
  async cancelAll(user: AuthUser, orgId: string, input: unknown, now = new Date()) {
    CancelAllInput.parse(input);
    const owner = await this.access.requireOwner(user, orgId);
    const subs = await this.ds.query(`SELECT id FROM subscriptions WHERE org_id = $1 AND status = ANY($2::text[]) AND NOT cancel_at_period_end ORDER BY created_at`, [owner.orgId, LIVE]);
    const results: { subscriptionId: string; productCode?: string; status: string; endsAt?: Date | null; error?: string }[] = [];
    for (const s of subs) {
      try { const r = await this.cancelOne(owner, s.id, now); results.push({ subscriptionId: s.id, productCode: r.productCode, status: r.status, endsAt: r.endsAt }); }
      catch (e) { results.push({ subscriptionId: s.id, status: "failed", error: (e as { message?: string }).message }); }
    }
    return { cancelled: results.filter((r) => r.status !== "failed").length, failed: results.filter((r) => r.status === "failed").length, results };
  }

  // ====================================================================== helpers

  /** The subscription, only when it belongs to the caller's organisation. Anything else is the same 403 as a foreign organisation. */
  private async owned(m: EntityManager, owner: Owner, subId: string, lock: boolean): Promise<SubRow & { plan_name: string }> {
    if (!UUID.test(subId ?? "")) throw notYours();
    // lock the row alone: a locked join is re-checked against the OLD plan row after a concurrent plan change and would come back empty
    const [r] = await m.query(`SELECT * FROM subscriptions WHERE id = $1 AND org_id = $2${lock ? " FOR UPDATE" : ""}`, [subId, owner.orgId]);
    if (!r) throw notYours();
    const [p] = await m.query(`SELECT name FROM plans WHERE id = $1`, [r.plan_id]);
    return { ...r, plan_name: p.name };
  }

  private assertChangeable(sub: SubRow) {
    if (sub.status !== "active") throw conflict("NOT_ACTIVE", sub.status === "past_due" || sub.status === "unpaid" ? "Pay your overdue invoice before changing your plan." : "This subscription cannot be changed right now.");
    if (sub.cancel_at_period_end) throw conflict("CANCEL_SCHEDULED", "This subscription is set to end. Resume it before changing it.");
    if (!sub.current_period_start || !sub.current_period_end) throw conflict("NOT_ACTIVE", "This subscription has no paid period yet.");
  }

  private async units(m: EntityManager, addons: { extraId: string; quantity: number }[]) {
    if (!addons.length) return [];
    const rows = await m.query(`SELECT id, unlocks FROM extras WHERE id = ANY($1::uuid[])`, [addons.map((a) => a.extraId)]) as { id: string; unlocks: Record<string, unknown> }[];
    return addons.map((a) => ({ unlocks: rows.find((r) => r.id === a.extraId)?.unlocks ?? {}, quantity: a.quantity }));
  }
}
