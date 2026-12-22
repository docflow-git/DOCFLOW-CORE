import "reflect-metadata";
import { randomBytes, randomUUID } from "node:crypto";
import Stripe from "stripe";
import { DataSource } from "typeorm";
import type { AuthUser } from "../auth/auth.types";
import { CheckoutService } from "../checkout/checkout.service";
import { IdempotencyService } from "../checkout/idempotency.service";
import { SubscriptionSyncService } from "../stripe/subscription-sync.service";
import { TransactionRecorderService } from "../transactions/transaction-recorder.service";
import { TransactionsRepository } from "../transactions/transactions.repository";
import { BankTransferService } from "./bank/bank-transfer.service";
import { BillingAccessService } from "./billing-access.service";
import { BillingSettingsService } from "./billing-settings.service";
import { AdminCatalogueService } from "./catalogue/admin-catalogue.service";
import { CatalogueService } from "./catalogue/catalogue.service";
import { CouponsService } from "./coupons/coupons.service";
import { FulfilmentService } from "./orders/fulfilment.service";
import { OrdersService } from "./orders/orders.service";
import { QuoteService } from "./orders/quote.service";
import { RefundService } from "./orders/refund.service";
import { WalletService } from "./wallet/wallet.service";

/** What the fake bank does with a product's first charge. */
export type Outcome = "paid" | "declined" | "requires_action";

/**
 * A stand-in for Stripe that keeps state and computes real invoices (tax rate, discount, customer balance credit), so the
 * amounts Core compares are the ones a Stripe invoice would carry. A test can make a product decline, ask for 3-D Secure,
 * or return a tampered amount. Idempotency keys behave like Stripe's: the same key returns the same object.
 */
export class FakeStripe {
  readonly real = new Stripe("sk_test_fake");
  webhooks = this.real.webhooks;
  n = 0;
  calls: string[] = [];
  customers_ = new Map<string, { id: string; balance: number; email?: string }>();
  taxRates_ = new Map<string, number>();
  coupons_ = new Map<string, { amount_off: number; duration: string }>();
  products_ = new Map<string, string>();
  subs = new Map<string, any>();
  invoices_ = new Map<string, any>();
  setupIntents_ = new Map<string, any>();
  idem = new Map<string, any>();
  refunds_: any[] = [];
  outcome: Record<string, Outcome> = {};
  /** product code -> fils added to the invoice (a tampered amount) */
  skew: Record<string, number> = {};
  /** make every subscriptions.create throw */
  failCreate = false;

  private id(p: string) { return `${p}_${(++this.n).toString(36)}${randomBytes(3).toString("hex")}`; }
  private once<T>(key: string | undefined, make: () => T): T {
    if (!key) return make();
    if (this.idem.has(key)) return this.idem.get(key);
    const v = make(); this.idem.set(key, v); return v;
  }

  customers = {
    create: async (p: any, o?: any) => this.once(o?.idempotencyKey, () => { this.calls.push("customers.create"); const c = { id: this.id("cus"), balance: 0, email: p.email }; this.customers_.set(c.id, c); return c; }),
    update: async (id: string, _p: any) => { this.calls.push("customers.update"); return this.customers_.get(id); },
    del: async (id: string) => { this.customers_.delete(id); return { id, deleted: true }; },
    createBalanceTransaction: async (cus: string, p: any, o?: any) => this.once(o?.idempotencyKey, () => { this.calls.push("balance"); this.customers_.get(cus)!.balance += p.amount; return { id: this.id("cbtxn"), amount: p.amount }; }),
  };
  // the id carries the percentage, so every fake Stripe (one per test process, all sharing the cached id in billing_settings) understands it
  taxRates = { create: async (p: any) => ({ id: `txr_pct_${p.percentage}` }) };
  products = { create: async (p: any, o?: any) => this.once(o?.idempotencyKey, () => { const id = this.id("prod"); this.products_.set(id, p.name); return { id }; }) };
  coupons = { create: async (p: any, o?: any) => this.once(o?.idempotencyKey, () => { const id = this.id("co"); this.coupons_.set(id, { amount_off: p.amount_off, duration: p.duration }); return { id }; }) };
  setupIntents = {
    create: async (p: any, o?: any) => this.once(o?.idempotencyKey, () => { const id = this.id("seti"); const si = { id, client_secret: `${id}_secret_${randomBytes(4).toString("hex")}`, customer: p.customer, status: "requires_payment_method", payment_method: null as string | null, metadata: p.metadata }; this.setupIntents_.set(id, si); return si; }),
    retrieve: async (id: string) => this.setupIntents_.get(id),
  };
  /** the "browser" confirms the card */
  confirmCard(siId: string, pm = "pm_card_visa") { const si = this.setupIntents_.get(siId); si.status = "succeeded"; si.payment_method = pm; }

  subscriptions = {
    create: async (p: any, o?: any) => this.once(o?.idempotencyKey, () => {
      this.calls.push("subscriptions.create");
      if (this.failCreate) throw Object.assign(new Error("Stripe is down"), { type: "StripeAPIError" });
      const code = p.metadata?.productCode as string;
      const rate = Number(String(p.default_tax_rates?.[0] ?? "").replace("txr_pct_", "") || 0) / 100;
      const recurring = p.items.reduce((s: number, i: any) => s + i.price_data.unit_amount * (i.quantity ?? 1), 0);
      const fees = (p.add_invoice_items ?? []).reduce((s: number, i: any) => s + i.price_data.unit_amount * (i.quantity ?? 1), 0);
      const off = (p.discounts ?? []).reduce((s: number, d: any) => s + (this.coupons_.get(d.coupon)?.amount_off ?? 0), 0);
      const net = Math.max(0, recurring + fees - off);
      const tax = Math.floor(net * rate + 0.5);
      const cus = this.customers_.get(p.customer)!;
      const total = net + tax + (this.skew[code] ?? 0);
      const credit = Math.min(Math.max(0, -cus.balance), total);
      cus.balance += credit;
      const due = total - credit;
      const out: Outcome = due === 0 ? "paid" : (this.outcome[code] ?? "paid");
      const subId = this.id("sub"); const invId = this.id("in");
      const now = Math.floor(Date.now() / 1000); const interval = p.items[0].price_data.recurring.interval;
      const inv: any = {
        id: invId, status: out === "paid" ? "paid" : "open", amount_due: due, amount_remaining: out === "paid" ? 0 : due, amount_paid: out === "paid" ? due : 0, currency: "aed", customer: p.customer,
        billing_reason: "subscription_create", number: `INV-${invId}`, created: now, status_transitions: { paid_at: out === "paid" ? now : null }, attempt_count: 1,
        hosted_invoice_url: null, invoice_pdf: null, total_taxes: [{ amount: tax }], lines: { data: [{ period: { start: now, end: now + 2_592_000 } }] },
        parent: { subscription_details: { subscription: subId } }, _outcome: out,
        confirmation_secret: out === "requires_action" ? { client_secret: `pi_${invId}_secret_x` } : out === "declined" ? { client_secret: `pi_${invId}_secret_y` } : null,
      };
      const sub: any = {
        id: subId, status: out === "paid" ? "active" : "incomplete", customer: p.customer, metadata: p.metadata, cancel_at_period_end: false, canceled_at: null, ended_at: null, trial_start: null, trial_end: null,
        items: { data: [{ price: { id: this.id("price") }, current_period_start: now, current_period_end: now + (interval === "year" ? 31_536_000 : 2_592_000) }] }, latest_invoice: inv,
      };
      this.subs.set(subId, sub); this.invoices_.set(invId, inv);
      return sub;
    }),
    retrieve: async (id: string) => { const s = this.subs.get(id); if (!s) throw Object.assign(new Error("No such subscription"), { code: "resource_missing" }); return s; },
    cancel: async (id: string) => { const s = this.subs.get(id); if (s) { s.status = "canceled"; s.ended_at = Math.floor(Date.now() / 1000); } return s; },
  };
  invoices = {
    retrieve: async (id: string) => this.invoices_.get(id),
    pay: async (id: string, _p: any, _o?: any) => {
      const inv = this.invoices_.get(id); const sub = this.subs.get(inv.parent.subscription_details.subscription);
      const code = (sub.metadata?.productCode as string);
      if (this.outcome[code] && this.outcome[code] !== "paid") throw Object.assign(new Error("Your card was declined."), { type: "StripeCardError", code: "card_declined" });
      inv.status = "paid"; inv.amount_remaining = 0; inv.amount_paid = inv.amount_due; inv.status_transitions = { paid_at: Math.floor(Date.now() / 1000) }; sub.status = "active"; return inv;
    },
  };
  paymentIntents = { retrieve: async (id: string) => ({ id, status: id.includes("_secret") || id.includes("in_") ? (this.lastIntentStatus(id)) : "requires_payment_method", last_payment_error: { message: "Your card was declined." } }) };
  private lastIntentStatus(id: string): string { const inv = [...this.invoices_.values()].find((i) => id.startsWith(`pi_${i.id}`)); return inv?._outcome === "requires_action" ? "requires_action" : "requires_payment_method"; }
  invoicePayments = { list: async (_p: any) => ({ data: [{ payment: { payment_intent: "pi_fake" } }] }) };
  refunds = { create: async (p: any, o?: any) => this.once(o?.idempotencyKey, () => { this.refunds_.push(p); return { id: this.id("re") }; }) };

  /** Make a failed / action-needed first invoice paid, like the customer finishing 3-D Secure or fixing the card. */
  settle(subId: string) { const s = this.subs.get(subId); const inv = s.latest_invoice; inv.status = "paid"; inv.amount_remaining = 0; inv.amount_paid = inv.amount_due; inv.status_transitions = { paid_at: Math.floor(Date.now() / 1000) }; s.status = "active"; }
}

export const RUN = randomBytes(3).toString("hex");
const rand = () => randomBytes(4).toString("hex");

export interface Person { id: string; sub: string; email: string; auth: AuthUser }

export function buildKit(ds: DataSource, realStripe?: Stripe) {
  const fake = new FakeStripe();
  const stripeSvc = { client: (realStripe ?? fake) as unknown as Stripe, webhookSecret: "whsec_test" };
  const settings = new BillingSettingsService(ds);
  const access = new BillingAccessService(ds);
  const catalogue = new CatalogueService(ds, settings);
  const adminCatalogue = new AdminCatalogueService(ds);
  const coupons = new CouponsService(ds);
  const wallet = new WalletService(ds);
  const recorder = new TransactionRecorderService(new TransactionsRepository(ds as never));
  const fulfilment = new FulfilmentService(wallet, coupons, settings, recorder);
  const files = new Map<string, { body: Buffer; contentType: string }>();
  const storage = { put: async (k: string, b: Buffer, c: string) => { files.set(k, { body: b, contentType: c }); }, get: async (k: string) => files.get(k) ?? null };
  const bank = new BankTransferService(ds, settings, access, fulfilment, wallet, storage as never);
  const quotes = new QuoteService(ds, access, catalogue, coupons, wallet, settings);
  const idem = new IdempotencyService(ds);
  const checkout = new CheckoutService({} as never, ds, stripeSvc as never, {} as never, idem);
  const sync = new SubscriptionSyncService();
  const orders = new OrdersService(ds, access, quotes, catalogue, coupons, wallet, fulfilment, bank, settings, stripeSvc as never, checkout, sync, idem);
  const refunds = new RefundService(ds, stripeSvc as never, fulfilment, settings);
  return { ds, fake, stripeSvc, settings, access, catalogue, adminCatalogue, coupons, wallet, recorder, fulfilment, bank, quotes, idem, checkout, sync, orders, refunds, files };
}
export type Kit = ReturnType<typeof buildKit>;

// ---------- fixtures: every run uses its own products and organisations, so runs never see each other's rows ----------

export async function person(ds: DataSource, name: string): Promise<Person> {
  const sub = randomUUID(); const email = `${name}-${rand()}@acme.test`;
  const [row] = await ds.query(`INSERT INTO users (keycloak_sub, email, email_verified) VALUES ($1, $2, true) RETURNING id`, [sub, email]);
  return { id: row.id, sub, email, auth: { id: sub, realm: "customer", email, emailVerified: true, roles: [] } };
}
export async function staff(name: string): Promise<AuthUser> { return { id: `staff-${name}-${rand()}`, realm: "admin", email: `${name}@docflow.test`, roles: ["platform_admin"] }; }
export async function organisation(ds: DataSource, owner: Person): Promise<string> {
  const [org] = await ds.query(`INSERT INTO organisations (name, owner_user_id, billing_email) VALUES ($1, $2, $3) RETURNING id`, [`Org ${rand()}`, owner.id, owner.email]);
  return org.id;
}
export async function product(ds: DataSource, code: string) {
  await ds.query(`INSERT INTO products (code, name, tagline, category, app_url, status, default_trial_days) VALUES ($1, $2, 'Test product', 'compliance', 'https://example.test', 'active', 14) ON CONFLICT DO NOTHING`, [code, `Product ${code}`]);
}
export async function plan(ds: DataSource, o: { product: string; family: string; interval?: "month" | "year"; price: string; name?: string; status?: string; isPublic?: boolean; sort?: number; preorder?: boolean }): Promise<string> {
  const interval = o.interval ?? "month";
  const [p] = await ds.query(
    `INSERT INTO plans (product_code, code, plan_family_code, name, price_amount, billing_interval, status, is_public, sort_order, is_preorder, seats_included)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,5) RETURNING id`,
    [o.product, `${o.family}_${interval === "year" ? "yearly" : "monthly"}`, o.family, o.name ?? o.family, o.price, interval, o.status ?? "active", o.isPublic ?? true, o.sort ?? 100, o.preorder ?? false]);
  return p.id;
}
export async function extra(ds: DataSource, o: { product: string; code: string; kind: "module" | "addon" | "one_time_fee"; price: string; yearly?: string | null; status?: string; max?: number | null }): Promise<string> {
  const [e] = await ds.query(`INSERT INTO extras (product_code, code, kind, name, price_monthly, price_yearly, status, max_quantity, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'test') RETURNING id`,
    [o.product, o.code, o.kind, o.code, o.price, o.yearly ?? null, o.status ?? "active", o.max ?? null]);
  return e.id;
}
export async function planExtra(ds: DataSource, product: string, family: string, extraId: string, availability: "included" | "paid", price?: string, yearly?: string) {
  await ds.query(`INSERT INTO plan_extras (product_code, plan_family_code, extra_id, availability, price_monthly, price_yearly, created_by) VALUES ($1,$2,$3,$4,$5,$6,'test')`, [product, family, extraId, availability, price ?? null, yearly ?? null]);
}
export async function addWallet(ds: DataSource, orgId: string, amount: string) {
  await ds.query(`INSERT INTO wallet_ledger (org_id, entry_type, amount, reason, actor, idempotency_key) VALUES ($1,'adjustment',$2,'test credit','test',$3)`, [orgId, amount, `t:${randomUUID()}`]);
}
export async function coupon(ds: DataSource, o: Partial<{ code: string | null; type: "percent" | "fixed"; percent: number; amount: string; duration: string; months: number; products: string[]; plans: string[]; interval: string; customerType: string; appliesTo: string; min: string; orgs: string[]; upgradeOnly: boolean; startsAt: Date; endsAt: Date; max: number; oncePerOrg: boolean; status: string }>): Promise<string> {
  const type = o.type ?? "percent";
  const [c] = await ds.query(
    `INSERT INTO coupons (code, name, status, discount_type, percent_off, amount_off, duration, duration_months, product_codes, plan_ids, billing_interval, customer_type, applies_to, min_order_amount, allowed_org_ids, upgrade_only, starts_at, ends_at, max_redemptions, once_per_org, created_by)
     VALUES ($1,'Test','draft',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,'test') RETURNING id`,
    [o.code === undefined ? `T${RUN.toUpperCase()}${rand().toUpperCase()}` : o.code, type, type === "percent" ? (o.percent ?? 10) : null, type === "fixed" ? (o.amount ?? "10.00") : null, o.duration ?? "first_invoice", o.months ?? null,
     o.products ?? [], o.plans ?? [], o.interval ?? null, o.customerType ?? "any", o.appliesTo ?? "order", o.min ?? null, o.orgs ?? [], o.upgradeOnly ?? false, o.startsAt ?? null, o.endsAt ?? null, o.max ?? null, o.oncePerOrg ?? false]);
  await ds.query(`UPDATE coupons SET status = $2 WHERE id = $1`, [c.id, o.status ?? "active"]);
  return c.id;
}
export async function couponCode(ds: DataSource, id: string): Promise<string> { const [r] = await ds.query(`SELECT code FROM coupons WHERE id = $1`, [id]); return r.code; }
