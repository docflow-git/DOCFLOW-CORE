import { HttpException, Injectable, Logger } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import type Stripe from "stripe";
import { DataSource, EntityManager } from "typeorm";
import { z } from "zod";
import type { AuthUser } from "../../auth/auth.types";
import { CheckoutService } from "../../checkout/checkout.service";
import { IdempotencyService } from "../../checkout/idempotency.service";
import { StripeService } from "../../stripe/stripe.service";
import { SubscriptionSyncService } from "../../stripe/subscription-sync.service";
import { auditAuto } from "../audit";
import { BankTransferService } from "../bank/bank-transfer.service";
import { BillingAccessService, type Owner } from "../billing-access.service";
import { conflict, notFound, notYours, unprocessable } from "../billing-errors";
import { BillingSettingsService } from "../billing-settings.service";
import { CatalogueService, type CartLineInputT } from "../catalogue/catalogue.service";
import { CouponsService } from "../coupons/coupons.service";
import { fromFils, toFils } from "../pricing/money";
import { WalletService } from "../wallet/wallet.service";
import { FulfilmentService, type ItemRow } from "./fulfilment.service";
import { QuoteService, type QuoteRequestT } from "./quote.service";

export const PlaceOrder = z.object({ quoteId: z.string().uuid(), paymentMethod: z.enum(["card", "bank_transfer"]) }).strict();
export type PlaceOrderT = z.infer<typeof PlaceOrder>;

const REF_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const publicRef = () => "DF-" + Array.from(randomBytes(12), (b) => REF_ALPHABET[b % REF_ALPHABET.length]).join("").slice(0, 10);
const CARD_ORDER_TTL_MS = 24 * 3600_000;
export const MAX_FAILED_PAYMENTS_PER_HOUR = 6;

type OrderRow = {
  id: string; public_ref: string; org_id: string; user_id: string; quote_id: string | null; payment_method: "card" | "bank_transfer" | "none"; status: string;
  total: string; due_now: string; subtotal: string; discount_total: string; vat_total: string; wallet_applied: string; coupon_id: string | null; stripe_setup_intent_id: string | null;
  created_at: Date; paid_at: Date | null; expires_at: Date | null;
};
export type StripeItemOutcome = { itemId: string; status: string; clientSecret?: string; error?: string };

/**
 * One cart, one order, one confirmation. Places the order from a quote (Core rechecks everything), reserves the coupon use and
 * wallet credit, and then either issues a proforma (bank transfer, Core only) or starts the card flow (SetupIntent, then one
 * Stripe subscription per product, off session). Nothing opens a product here: only FulfilmentService does, after payment.
 */
@Injectable()
export class OrdersService {
  private readonly log = new Logger("Orders");

  constructor(
    private readonly ds: DataSource, private readonly access: BillingAccessService, private readonly quotes: QuoteService, private readonly catalogue: CatalogueService,
    private readonly coupons: CouponsService, private readonly wallet: WalletService, private readonly fulfilment: FulfilmentService, private readonly bank: BankTransferService,
    private readonly settings: BillingSettingsService, private readonly stripe: StripeService, private readonly checkout: CheckoutService, private readonly sync: SubscriptionSyncService,
    private readonly idem: IdempotencyService,
  ) {}

  // ---------- Place ----------

  async place(user: AuthUser, dto: PlaceOrderT, rawKey: string | undefined) {
    const key = this.idem.validKey(rawKey);
    const scope = `u:${user.id}`;
    const started = await this.idem.begin<{ id: string } & Record<string, unknown>>(scope, key, "POST", "/v1/orders", dto);
    if (started.replay) {
      // The stored answer never holds a client secret (it would sit in the database for 24 hours): ask Stripe for it again.
      const again = await this.view(started.body.id as string);
      return { ...again, clientSecret: await this.currentSecret(started.body.id as string) };
    }
    try {
      const result = await this.start(user, dto, key);
      const { clientSecret: _secret, ...storable } = result as typeof result & { clientSecret?: string };
      await this.idem.complete(scope, key, 200, storable);
      return result;
    } catch (e) {
      await this.idem.release(scope, key).catch(() => undefined);
      throw e;
    }
  }

  private async start(user: AuthUser, dto: PlaceOrderT, key: string) {
    const [quote] = await this.ds.query(`SELECT * FROM quotes WHERE id = $1`, [dto.quoteId]);
    if (!quote) throw notYours();
    const owner = await this.access.requireOwner(user, quote.org_id);
    if (quote.user_id !== owner.userId) throw notYours();
    if (quote.status === "used") throw conflict("QUOTE_USED", "This quote was already used. Start again from your cart.");
    if (quote.status !== "open" || new Date(quote.expires_at) <= new Date()) throw unprocessable("QUOTE_EXPIRED", "Your prices have expired. Review the cart and try again.");
    if (owner.orgStatus !== "active") throw unprocessable("ORG_NOT_ACTIVE", "This organisation is not active.");
    await this.guardAttempts(owner.orgId);

    const abandonedStripe: string[] = [];
    const order = await this.ds.transaction(async (m) => {
      await this.wallet.lock(m, owner.orgId);
      const [lockedQuote] = await m.query(`SELECT * FROM quotes WHERE id = $1 FOR UPDATE`, [quote.id]);
      if (lockedQuote.status !== "open") throw conflict("QUOTE_USED", "This quote was already used. Start again from your cart.");

      const quoteWallet = toFils(quote.wallet_applied);
      if (quoteWallet > 0 && (await this.wallet.available(m, owner.orgId)) < quoteWallet) throw unprocessable("WALLET_INSUFFICIENT", "Your wallet balance has changed. Review the total and try again.");
      const c = await this.quotes.compute(m, owner.orgId, quote.request as QuoteRequestT, { walletOverride: quoteWallet });
      if (c.hash !== quote.snapshot_hash) throw conflict("QUOTE_STALE", "A price or offer changed while you were reviewing. Please review the updated total.");
      if (fromFils(c.priced.total) !== quote.total || fromFils(c.priced.due) !== quote.due_now) throw conflict("QUOTE_STALE", "A price or offer changed while you were reviewing. Please review the updated total.");

      const free = c.resolved.every((r, i) => r.plan && this.freeForever(c, i));
      let method: "card" | "bank_transfer" | "none" = dto.paymentMethod;
      if (method === "card" && free) method = "none";
      const s = await this.settings.get(m);
      const expires = method === "bank_transfer" ? new Date(Date.now() + s.proformaValidityDays * 86400_000) : new Date(Date.now() + CARD_ORDER_TTL_MS);
      const ref = publicRef();
      const [o] = await m.query(
        `INSERT INTO orders (public_ref, org_id, user_id, quote_id, payment_method, status, vat_rate, subtotal, discount_total, vat_total, total, wallet_applied, due_now, coupon_id, coupon_code_id, idempotency_key, expires_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) RETURNING *`,
        [ref, owner.orgId, owner.userId, quote.id, method, method === "bank_transfer" ? "awaiting_transfer" : "pending_payment", c.vatRate, fromFils(c.priced.subtotal), fromFils(c.priced.discount),
         fromFils(c.priced.vat), fromFils(c.priced.total), fromFils(c.priced.walletApplied), fromFils(c.priced.due), c.ev?.coupon.id ?? null, c.ev?.codeId ?? null, key, expires],
      );

      const items: ItemRow[] = [];
      for (let i = 0; i < c.resolved.length; i++) {
        const r = c.resolved[i]; const p = c.priced.items[i];
        await this.expireAbandoned(m, owner.orgId, r.cart.productCode, abandonedStripe);
        const [it] = await m.query(
          `INSERT INTO order_items (order_id, product_code, plan_id, billing_interval, kind, lines, subtotal, discount, net, vat, total, wallet_applied, charge_amount, position)
           VALUES ($1,$2,$3,$4,'new',$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
          [o.id, r.cart.productCode, r.cart.planId, r.cart.interval, JSON.stringify({ lines: r.cart.lines, extras: r.extras, features: r.includedFeatures, planName: r.plan.name, interval: r.cart.interval }),
           fromFils(p.subtotal), fromFils(p.discount), fromFils(p.net), fromFils(p.vat), fromFils(p.total), fromFils(p.walletApplied), fromFils(p.charge), i],
        );
        const sub = await this.createSubscriptionRow(m, owner, o, it, r, c.ev, p.discount, method);
        await m.query(`UPDATE order_items SET subscription_id = $2 WHERE id = $1`, [it.id, sub]);
        items.push({ ...it, subscription_id: sub });
      }

      if (c.ev) await this.coupons.reserve(m, o.id, owner.orgId, c.ev, { discountTotal: fromFils(c.priced.discount), perItem: c.priced.items.map((x) => fromFils(x.discount)), duration: c.ev.coupon.duration });
      await this.wallet.reserve(m, owner.orgId, o.id, c.priced.walletApplied);
      await m.query(`UPDATE quotes SET status = 'used' WHERE id = $1`, [quote.id]);
      await auditAuto(m, "user", owner.userId, "order.created", "order", o.id, { orgId: owner.orgId, metadata: { ref, method, total: o.total, due: o.due_now } });

      if (method === "bank_transfer") {
        if (c.priced.due === 0) { for (const it of items) await this.fulfilment.markPaid(m, it, "bank"); }
        else await this.bank.issueOrderProforma(m, o, items, owner);
      } else if (method === "none") {
        for (const it of items) await this.fulfilment.markPaid(m, it, "none");
      }
      return o as OrderRow;
    });

    for (const id of abandonedStripe) await this.stripe.client.subscriptions.cancel(id).catch(() => undefined);

    let clientSecret: string | undefined;
    if (order.payment_method === "card") {
      try { clientSecret = await this.createSetupIntent(order, owner); }
      catch (e) {
        await this.ds.transaction((m) => this.fulfilment.closeUnpaid(m, order.id, "cancelled", "Could not start card payment"));
        throw e;
      }
    }
    return { ...(await this.view(order.id)), clientSecret };
  }

  /** Does every line of this item stay free for good (100% off every invoice)? Then no card is needed. */
  private freeForever(c: Awaited<ReturnType<QuoteService["compute"]>>, i: number): boolean {
    const ev = c.ev; if (!ev || ev.coupon.duration !== "forever") return false;
    const base = c.resolved[i].recurring.reduce((s, l) => s + (ev.rule.appliesTo === "order" || (ev.rule.appliesTo === "plan" && (l.type === "plan" || l.type === "module")) || (ev.rule.appliesTo === "addons" && l.type === "addon") ? l.amount : 0), 0);
    const all = c.resolved[i].recurring.reduce((s, l) => s + l.amount, 0);
    const p = c.priced.items[i];
    const full = ev.rule.type === "percent" ? ev.rule.percentHundredths >= 10000 : p.discount >= all;
    return full && base === all && c.resolved[i].cart.lines.every((l) => l.type !== "fee") && p.net === 0;
  }

  private async expireAbandoned(m: EntityManager, orgId: string, productCode: string, stripeIds: string[]) {
    const rows = await m.query(`SELECT id, stripe_subscription_id FROM subscriptions WHERE org_id = $1 AND product_code = $2 AND status = 'incomplete'`, [orgId, productCode]);
    for (const r of rows) {
      if (r.stripe_subscription_id) stripeIds.push(r.stripe_subscription_id);
      await m.query(`UPDATE subscriptions SET status = 'incomplete_expired', ended_at = now() WHERE id = $1`, [r.id]);
      await m.query(`UPDATE order_items SET payment_status = 'cancelled' WHERE subscription_id = $1 AND payment_status <> 'paid'`, [r.id]);
    }
  }

  private async createSubscriptionRow(m: EntityManager, owner: Owner, order: OrderRow, item: ItemRow, r: Awaited<ReturnType<CatalogueService["resolveLine"]>>, ev: Awaited<ReturnType<CouponsService["evaluate"]>> | null, discount: number, method: string): Promise<string> {
    const recurring = r.recurring.reduce((s, l) => s + l.amount, 0);
    let dType: string | null = null; let dValue: string | null = null; let left: number | null = null; let forever = false;
    if (ev && discount > 0) {
      dType = ev.coupon.discount_type;
      dValue = ev.coupon.discount_type === "percent" ? ev.coupon.percent_off : fromFils(discount);
      if (ev.coupon.duration === "forever") forever = true;
      else if (ev.coupon.duration === "months") left = r.cart.interval === "month" ? ev.coupon.duration_months! : Math.max(1, Math.ceil(ev.coupon.duration_months! / 12));
      else left = 1;
    }
    const pm = method === "bank_transfer" ? "bank_transfer" : method === "none" ? "none" : "card";
    const [sub] = await m.query(
      `INSERT INTO subscriptions (org_id, product_code, plan_id, status, quantity, features, price_amount, currency, billing_interval, interval_count, vat_inclusive, created_by,
                                  payment_method, order_item_id, coupon_id, discount_type, discount_value, discount_invoices_left, discount_forever)
       VALUES ($1,$2,$3,'incomplete',1,$4::jsonb,$5,'AED',$6,1,false,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING id`,
      [owner.orgId, r.cart.productCode, r.cart.planId, JSON.stringify(r.includedFeatures), fromFils(recurring), r.cart.interval, owner.userId, pm, item.id,
       dType ? ev!.coupon.id : null, dType, dValue, left, forever],
    );
    for (const x of r.extras) {
      await m.query(`INSERT INTO subscription_items (subscription_id, extra_id, kind, quantity, unit_price, billing_interval) VALUES ($1,$2,$3,$4,$5,$6)`, [sub.id, x.extraId, x.kind, x.quantity, x.unitPrice, r.cart.interval]);
    }
    return sub.id;
  }

  // ---------- Card ----------

  private async createSetupIntent(order: OrderRow, owner: Owner): Promise<string> {
    const customer = await this.checkout.stripeCustomer({ id: owner.orgId, name: owner.orgName, billing_email: owner.email, stripe_customer_id: owner.stripeCustomerId }, `order:${order.id}`);
    const si = await this.stripe.client.setupIntents.create(
      { customer, usage: "off_session", payment_method_types: ["card"], metadata: { orderId: order.id, orgId: order.org_id } },
      { idempotencyKey: `order:${order.id}:si:${randomBytes(6).toString("hex")}` },
    );
    await this.ds.query(`UPDATE orders SET stripe_setup_intent_id = $2 WHERE id = $1`, [order.id, si.id]);
    return si.client_secret as string;
  }

  private async currentSecret(orderId: string): Promise<string | undefined> {
    const [o] = await this.ds.query(`SELECT payment_method, status, stripe_setup_intent_id FROM orders WHERE id = $1`, [orderId]);
    if (!o || o.payment_method !== "card" || !o.stripe_setup_intent_id || !["pending_payment", "partially_paid"].includes(o.status)) return undefined;
    return (await this.stripe.client.setupIntents.retrieve(o.stripe_setup_intent_id)).client_secret ?? undefined;
  }

  /**
   * Card-testing defence (Stripe's guidance: limit and slow down repeated attempts). Too many declined or failed payments for one
   * organisation in an hour stops further attempts until it passes, whatever the cards are.
   */
  private async guardAttempts(orgId: string) {
    const [r] = await this.ds.query(
      `SELECT count(*)::int AS n FROM audit_log WHERE org_id = $1 AND action = 'order.payment_failed' AND occurred_at > now() - interval '1 hour'`, [orgId]);
    if (r.n >= MAX_FAILED_PAYMENTS_PER_HOUR) throw new HttpException({ message: "Too many failed payment attempts. Please wait an hour or contact support.", code: "TOO_MANY_PAYMENT_ATTEMPTS" }, 429);
  }
  private async noteFailure(orgId: string, orderId: string, itemId: string) {
    await auditAuto(this.ds, "system", "orders", "order.payment_failed", "order", orderId, { orgId, metadata: { orderItemId: itemId } });
  }

  /** A fresh SetupIntent, for a customer who wants to pay unpaid products with a different card. */
  async newSetupIntent(user: AuthUser, orderId: string) {
    const { order, owner } = await this.ownedOrder(user, orderId);
    if (order.payment_method !== "card" || !["pending_payment", "partially_paid"].includes(order.status)) throw conflict("ORDER_NOT_PAYABLE", "This order cannot take a card payment.");
    return { clientSecret: await this.createSetupIntent(order, owner) };
  }

  /**
   * The customer confirmed their card in the Payment Element. Core asks Stripe for the real SetupIntent (the browser is not trusted),
   * saves the card as the default, and starts every unpaid product's subscription off session. Safe to call again: paid products are
   * untouched, a product whose charge failed is retried, one needing 3-D Secure returns its client secret.
   */
  async confirmCard(user: AuthUser, orderId: string) {
    const { order, owner } = await this.ownedOrder(user, orderId);
    if (order.payment_method !== "card") throw conflict("ORDER_NOT_CARD", "This order is not paid by card.");
    if (!["pending_payment", "partially_paid"].includes(order.status)) throw conflict("ORDER_NOT_PAYABLE", `This order is ${order.status.replace("_", " ")}.`);
    if (!order.stripe_setup_intent_id) throw conflict("NO_SETUP_INTENT", "Card payment was not started for this order.");
    await this.guardAttempts(owner.orgId);

    const stripe = this.stripe.client;
    const si = await stripe.setupIntents.retrieve(order.stripe_setup_intent_id);
    const customer = typeof si.customer === "string" ? si.customer : si.customer?.id;
    const [org] = await this.ds.query(`SELECT stripe_customer_id FROM organisations WHERE id = $1`, [owner.orgId]);
    if (!customer || customer !== org.stripe_customer_id) throw notYours();
    if (si.status !== "succeeded") throw conflict("CARD_NOT_CONFIRMED", "The card has not been confirmed yet.", { setupStatus: si.status });
    const pm = typeof si.payment_method === "string" ? si.payment_method : si.payment_method?.id;
    if (!pm) throw conflict("CARD_NOT_CONFIRMED", "The card has not been confirmed yet.");
    await stripe.customers.update(customer, { invoice_settings: { default_payment_method: pm } });

    const items = (await this.ds.query(`SELECT * FROM order_items WHERE order_id = $1 ORDER BY position, id`, [order.id])) as ItemRow[];
    const outcomes: StripeItemOutcome[] = [];
    for (const item of items) {
      if (item.payment_status === "paid" || item.payment_status === "cancelled" || item.payment_status === "refunded") { outcomes.push({ itemId: item.id, status: item.payment_status }); continue; }
      const [claimed] = await this.ds.query(
        `UPDATE order_items SET payment_status = 'processing'
          WHERE id = $1 AND (payment_status IN ('pending','failed','requires_action') OR (payment_status = 'processing' AND updated_at < now() - interval '2 minutes')) RETURNING id`, [item.id])
        .then((r) => (Array.isArray(r[0]) ? r[0] : r));
      if (!claimed) { outcomes.push({ itemId: item.id, status: "processing" }); continue; } // another request is already paying this product
      try { outcomes.push(await this.payItem(order, item, customer, pm)); }
      catch (e) {
        await this.noteFailure(order.org_id, order.id, item.id);
        const msg = this.safeMessage(e);
        this.log.warn(`Order ${order.public_ref} item ${item.id}: ${msg}`);
        await this.ds.transaction(async (m) => { await m.query(`UPDATE order_items SET payment_status = 'failed', failure_reason = $2 WHERE id = $1 AND payment_status NOT IN ('paid','cancelled','refunded')`, [item.id, msg]); await this.fulfilment.syncOrderStatus(m, order.id); });
        outcomes.push({ itemId: item.id, status: "failed", error: msg });
      }
    }
    return { ...(await this.view(order.id)), actions: outcomes.filter((o) => o.status === "requires_action") };
  }

  private safeMessage(e: unknown): string {
    const x = e as { type?: string; message?: string; code?: string };
    if (x?.type === "StripeCardError" || x?.code === "card_declined") return (x.message ?? "Your card was declined").slice(0, 200);
    if ((e as { getResponse?: () => { message?: string } }).getResponse) return ((e as { getResponse: () => { message?: string } }).getResponse().message ?? "Payment could not be started").slice(0, 200);
    return "The payment could not be completed. Please try again or use another card.";
  }

  /** One product: creates (or re-pays) its own Stripe subscription. */
  private async payItem(order: OrderRow, item: ItemRow, customer: string, pm: string): Promise<StripeItemOutcome> {
    const stripe = this.stripe.client;

    // already has a Stripe subscription that is waiting for payment: pay its open invoice with the (new) default card
    if (item.stripe_subscription_id) {
      const sub = await stripe.subscriptions.retrieve(item.stripe_subscription_id, { expand: ["latest_invoice.confirmation_secret"] });
      if (sub.status === "incomplete") {
        const inv = sub.latest_invoice as Stripe.Invoice;
        if (inv.status === "open") {
          try {
            const paid = await stripe.invoices.pay(inv.id!, { payment_method: pm, off_session: true }, { idempotencyKey: `oi:${item.id}:pay:${pm}:${inv.attempt_count ?? 0}` });
            return await this.afterInvoice(order, item, sub, paid);
          } catch (e) { return this.invoiceFailure(item, inv, e); }
        }
        if (inv.status === "paid") return this.afterInvoice(order, item, sub, inv);
      } else if (sub.status === "active") {
        return this.afterInvoice(order, item, sub, sub.latest_invoice as Stripe.Invoice);
      }
      // the old Stripe subscription ended (for example expired): start a fresh one
      await auditAuto(this.ds, "system", "orders", "order.item_restart", "order", item.id);
      await this.ds.query(`UPDATE order_items SET stripe_subscription_id = NULL, stripe_invoice_id = NULL WHERE id = $1`, [item.id]);
      await this.ds.query(`UPDATE subscriptions SET stripe_subscription_id = NULL WHERE id = $1`, [item.subscription_id]);
      item = { ...item, stripe_subscription_id: null };
    }

    // price and availability are rechecked now, at payment time
    const stored = item.lines as { lines: { type: string; refId: string; quantity: number; unit: number; amount: number; name: string }[]; extras: { extraId: string; kind: string; quantity: number }[] };
    const again = await this.catalogue.resolveLine(this.ds, {
      planId: item.plan_id, modules: stored.extras.filter((e) => e.kind === "module").map((e) => e.extraId),
      addons: stored.extras.filter((e) => e.kind === "addon").map((e) => ({ extraId: e.extraId, quantity: e.quantity })), fees: stored.lines.filter((l) => l.type === "fee").map((l) => l.refId),
    } as CartLineInputT).catch((e) => { throw unprocessable("NO_LONGER_AVAILABLE", e.getResponse?.().message ?? "This item is no longer available."); });
    const now = again.cart.lines.reduce((s, l) => s + l.amount, 0);
    if (now !== toFils(item.subtotal)) throw unprocessable("PRICE_CHANGED", "The price of this product changed. Please review your cart.");

    const taxRate = await this.taxRate();
    const walletFils = toFils(item.wallet_applied);
    const discountFils = toFils(item.discount);
    const [subRow] = await this.ds.query(`SELECT * FROM subscriptions WHERE id = $1`, [item.subscription_id]);
    const [couponRow] = subRow.coupon_id ? await this.ds.query(`SELECT duration, duration_months FROM coupons WHERE id = $1`, [subRow.coupon_id]) : [];
    const attempt = await this.nextAttempt(item.id);
    const idem = (s: string) => `oi:${item.id}:${attempt}:${s}`;
    const interval = item.billing_interval;
    let balanceTx: string | null = null;

    try {
      if (walletFils > 0) {
        const bt = await stripe.customers.createBalanceTransaction(customer, { amount: -walletFils, currency: "aed", description: "DocFlow wallet credit", metadata: { orderItemId: item.id } }, { idempotencyKey: idem("wallet") });
        balanceTx = bt.id;
      }
      let discounts: { coupon: string }[] | undefined;
      if (discountFils > 0) {
        const dur = couponRow?.duration ?? "first_invoice";
        const sc = await stripe.coupons.create(
          { amount_off: discountFils, currency: "aed", name: "DocFlow discount", duration: dur === "first_invoice" ? "once" : dur === "forever" ? "forever" : "repeating", ...(dur === "months" ? { duration_in_months: interval === "month" ? couponRow.duration_months : Math.max(1, Math.ceil(couponRow.duration_months / 12) * 12) } : {}), metadata: { orderItemId: item.id } },
          { idempotencyKey: idem("coupon") },
        );
        discounts = [{ coupon: sc.id }];
      }
      const metadata = { orderId: order.id, orderItemId: item.id, productCode: item.product_code, subscriptionId: item.subscription_id as string, orgId: order.org_id };
      // subscriptions.create needs a Stripe product id (inline product data is only allowed on prices.create)
      const productFor = async (name: string, ref: string) => (await stripe.products.create({ name, metadata: { orderItemId: item.id } }, { idempotencyKey: idem(`product:${ref}`) })).id;
      const recurringItems = [];
      for (const l of again.recurring) recurringItems.push({ price_data: { currency: "aed", product: await productFor(l.name, l.refId), unit_amount: l.unit, recurring: { interval } }, quantity: l.quantity });
      const feeItems = [];
      for (const l of again.cart.lines.filter((x) => x.type === "fee")) feeItems.push({ price_data: { currency: "aed", product: await productFor(l.name, l.refId), unit_amount: l.unit }, quantity: l.quantity, tax_rates: [taxRate] });
      const sub = await stripe.subscriptions.create(
        {
          customer, default_payment_method: pm, off_session: true, payment_behavior: "allow_incomplete", default_tax_rates: [taxRate],
          items: recurringItems, ...(feeItems.length ? { add_invoice_items: feeItems } : {}),
          ...(discounts ? { discounts } : {}), metadata, expand: ["latest_invoice.confirmation_secret"],
        },
        { idempotencyKey: idem("sub") },
      );
      const inv = sub.latest_invoice as Stripe.Invoice;
      await this.ds.query(`UPDATE order_items SET stripe_subscription_id = $2, stripe_invoice_id = $3, payment_status = 'processing', failure_reason = NULL WHERE id = $1`, [item.id, sub.id, inv?.id ?? null]);
      await this.ds.query(`UPDATE subscriptions SET stripe_subscription_id = $2, stripe_price_id = $3 WHERE id = $1`, [item.subscription_id, sub.id, sub.items.data[0]?.price.id ?? null]);
      return await this.afterInvoice(order, { ...item, stripe_subscription_id: sub.id }, sub, inv);
    } catch (e) {
      if (balanceTx) {
        // the credit must not stay on the customer if the subscription never started
        const started = await this.ds.query(`SELECT 1 FROM order_items WHERE id = $1 AND stripe_subscription_id IS NOT NULL`, [item.id]);
        if (!started.length) await stripe.customers.createBalanceTransaction(customer, { amount: walletFils, currency: "aed", description: "DocFlow wallet credit returned", metadata: { orderItemId: item.id } }, { idempotencyKey: idem("wallet-undo") }).catch(() => undefined);
      }
      throw e;
    }
  }

  /** 1 for the first Stripe subscription of a line, 2 after the first one ended, ... A retry of the SAME attempt reuses the Stripe idempotency keys, so a double click can never create a second subscription. */
  private async nextAttempt(itemId: string): Promise<number> {
    const [r] = await this.ds.query(`SELECT count(*)::int AS n FROM audit_log WHERE target_type = 'order' AND target_id = $1 AND action = 'order.item_restart'`, [itemId]);
    return r.n + 1;
  }

  /** The first invoice of an item exists in Stripe. If it is paid, Core verifies and activates; otherwise report what the customer must do. */
  private async afterInvoice(order: OrderRow, item: ItemRow, sub: Stripe.Subscription, invoice: Stripe.Invoice): Promise<StripeItemOutcome> {
    const stripe = this.stripe.client;
    const full = invoice.id && invoice.lines === undefined ? await stripe.invoices.retrieve(invoice.id) : invoice;
    if (full.status === "paid") {
      const fresh = await stripe.subscriptions.retrieve(sub.id);
      const outcome = await this.ds.transaction(async (m) => {
        const receipt = null;
        const r = await this.fulfilment.onCardInvoicePaid(m, full, full.status_transitions?.paid_at ?? full.created, receipt);
        if (r === "paid") await this.sync.sync(m, fresh, { id: `order:${order.id}`, type: "order.confirmed", actor: "system", created: Math.floor(Date.now() / 1000) });
        return r;
      });
      return { itemId: item.id, status: outcome === "paid" ? "paid" : "failed", ...(outcome === "mismatch" ? { error: "The invoice amount did not match. Our team has been notified." } : {}) };
    }
    return this.invoiceFailure(item, full, null);
  }

  private async invoiceFailure(item: ItemRow, invoice: Stripe.Invoice, err: unknown): Promise<StripeItemOutcome> {
    const stripe = this.stripe.client;
    const code = (err as { code?: string })?.code;
    let secret: string | undefined; let needsAction = code === "authentication_required";
    try {
      const withSecret = await stripe.invoices.retrieve(invoice.id!, { expand: ["confirmation_secret"] });
      secret = withSecret.confirmation_secret?.client_secret ?? undefined;
      if (secret) {
        const pi = await stripe.paymentIntents.retrieve(secret.split("_secret_")[0]);
        needsAction = needsAction || pi.status === "requires_action";
        if (pi.status === "requires_payment_method") { needsAction = false; err = err ?? { message: pi.last_payment_error?.message ?? "Your card was declined", type: "StripeCardError" }; }
      }
    } catch { /* fall through: treated as failed */ }
    const reason = needsAction ? "Your bank needs you to confirm this payment" : this.safeMessage(err ?? { type: "StripeCardError", message: "Your card was declined" });
    await this.ds.transaction(async (m) => {
      await m.query(`UPDATE order_items SET payment_status = $2, failure_reason = $3 WHERE id = $1 AND payment_status <> 'paid'`, [item.id, needsAction ? "requires_action" : "failed", reason]);
      await this.fulfilment.syncOrderStatus(m, item.order_id);
    });
    return { itemId: item.id, status: needsAction ? "requires_action" : "failed", error: reason, ...(needsAction && secret ? { clientSecret: secret } : {}) };
  }

  /** The VAT rate as a Stripe tax rate, created from the configured rate (a rate change makes a new one). */
  private async taxRate(): Promise<string> {
    const [s] = await this.ds.query(`SELECT vat_rate, stripe_tax_rate_id, stripe_tax_rate_pct FROM billing_settings WHERE id`);
    if (s.stripe_tax_rate_id && s.stripe_tax_rate_pct === s.vat_rate) return s.stripe_tax_rate_id;
    const tr = await this.stripe.client.taxRates.create({ display_name: "VAT", percentage: Number(s.vat_rate) * 100, inclusive: false, country: "AE", jurisdiction: "AE" });
    await this.ds.query(`UPDATE billing_settings SET stripe_tax_rate_id = $1, stripe_tax_rate_pct = $2 WHERE id AND vat_rate = $2`, [tr.id, s.vat_rate]);
    return tr.id;
  }

  /** On demand: the secret for one product that needs 3-D Secure. Never stored or logged. */
  async actionSecret(user: AuthUser, orderId: string, itemId: string) {
    const { order } = await this.ownedOrder(user, orderId);
    const [item] = await this.ds.query(`SELECT * FROM order_items WHERE id = $1 AND order_id = $2`, [itemId, order.id]);
    if (!item?.stripe_subscription_id || item.payment_status !== "requires_action") throw conflict("NO_ACTION_NEEDED", "This product does not need another confirmation.");
    const sub = await this.stripe.client.subscriptions.retrieve(item.stripe_subscription_id, { expand: ["latest_invoice.confirmation_secret"] });
    const secret = (sub.latest_invoice as Stripe.Invoice | null)?.confirmation_secret?.client_secret;
    if (!secret) throw conflict("NO_ACTION_NEEDED", "This product does not need another confirmation.");
    return { clientSecret: secret };
  }

  // ---------- Read ----------

  private async ownedOrder(user: AuthUser, orderId: string) {
    const [order] = (await this.ds.query(`SELECT * FROM orders WHERE id = $1`, [/^[0-9a-f-]{36}$/i.test(orderId) ? orderId : "00000000-0000-0000-0000-000000000000"])) as OrderRow[];
    if (!order) throw notYours();
    const owner = await this.access.requireOwner(user, order.org_id);
    return { order, owner };
  }

  /** The order as the customer sees it. The success page reads this, never the browser's redirect. */
  async viewFor(user: AuthUser, orderId: string) {
    const { order } = await this.ownedOrder(user, orderId);
    return this.view(order.id);
  }

  async view(orderId: string) {
    const [o] = await this.ds.query(`SELECT * FROM orders WHERE id = $1`, [orderId]);
    if (!o) throw notFound("Order not found");
    const items = await this.ds.query(
      `SELECT oi.*, p.name AS plan_name, pr.name AS product_name FROM order_items oi JOIN plans p ON p.id = oi.plan_id JOIN products pr ON pr.code = oi.product_code WHERE oi.order_id = $1 ORDER BY oi.position, oi.id`, [orderId]);
    const [proforma] = await this.ds.query(`SELECT id FROM proformas WHERE order_id = $1 AND status NOT IN ('void') ORDER BY created_at DESC LIMIT 1`, [orderId]);
    return {
      id: o.id, reference: o.public_ref, status: o.status, paymentMethod: o.payment_method, currency: o.currency,
      subtotal: o.subtotal, discount: o.discount_total, vat: o.vat_total, total: o.total, walletApplied: o.wallet_applied, dueNow: o.due_now,
      createdAt: o.created_at, paidAt: o.paid_at, expiresAt: o.expires_at, proformaId: proforma?.id ?? null,
      items: items.map((i: any) => ({ id: i.id, productCode: i.product_code, productName: i.product_name, planName: i.plan_name, interval: i.billing_interval, total: i.total, walletApplied: i.wallet_applied, dueNow: i.charge_amount, status: i.payment_status, failureReason: i.failure_reason, fulfilledAt: i.fulfilled_at })),
    };
  }

  async list(user: AuthUser, orgId: string) {
    const owner = await this.access.requireOwner(user, orgId);
    return this.ds.query(`SELECT id, public_ref AS reference, status, payment_method AS "paymentMethod", total, due_now AS "dueNow", created_at AS "createdAt", paid_at AS "paidAt" FROM orders WHERE org_id = $1 ORDER BY created_at DESC LIMIT 100`, [owner.orgId]);
  }
}
