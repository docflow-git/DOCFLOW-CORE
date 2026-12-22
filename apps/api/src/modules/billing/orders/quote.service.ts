import { Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DataSource, EntityManager } from "typeorm";
import { z } from "zod";
import type { AuthUser } from "../../auth/auth.types";
import { BillingAccessService } from "../billing-access.service";
import { conflict, unprocessable } from "../billing-errors";
import { BillingSettingsService } from "../billing-settings.service";
import { CartLineInput, CatalogueService, type ResolvedItem } from "../catalogue/catalogue.service";
import { CouponsService, type Evaluated } from "../coupons/coupons.service";
import { fromFils } from "../pricing/money";
import { priceCart, type PricedCart } from "../pricing/pricing";
import { WalletService } from "../wallet/wallet.service";

/** What the browser may send: identifiers, a coupon code and a wallet switch. No amount, discount or VAT field exists (and unknown keys are refused). */
export const QuoteRequest = z.object({
  customerId: z.string().uuid(),
  items: z.array(CartLineInput).min(1).max(10),
  couponCode: z.string().trim().max(60).optional(),
  useWallet: z.boolean().default(true),
}).strict();
export type QuoteRequestT = z.infer<typeof QuoteRequest>;

export interface Computed {
  resolved: ResolvedItem[]; ev: Evaluated | null; priced: PricedCart; vatBp: number; vatRate: string; hash: string; walletAvailable: number;
}

const canonical = (v: unknown): string => JSON.stringify(v, (_k, val) => (val && typeof val === "object" && !Array.isArray(val) ? Object.fromEntries(Object.entries(val).sort(([a], [b]) => a.localeCompare(b))) : val));

/**
 * Core's price for a cart. The browser sends ids; every amount is read from the catalogue here.
 * The same calculation runs again when the order is placed, and a changed price makes the quote stale (409 QUOTE_STALE).
 */
@Injectable()
export class QuoteService {
  constructor(
    private readonly ds: DataSource, private readonly access: BillingAccessService, private readonly catalogue: CatalogueService,
    private readonly coupons: CouponsService, private readonly wallet: WalletService, private readonly settings: BillingSettingsService,
  ) {}

  /** Resolve lines, check the coupon, price everything. Writes nothing. `exceptOrderId` lets an open order recheck itself without counting its own holds. */
  async compute(m: EntityManager | DataSource, orgId: string, req: QuoteRequestT, opts: { exceptOrderId?: string; walletOverride?: number } = {}): Promise<Computed> {
    const products = req.items.map((i) => i.planId);
    if (new Set(products).size !== products.length) throw unprocessable("DUPLICATE_LINE", "A plan is in the cart twice.");
    const resolved: ResolvedItem[] = [];
    for (const line of req.items) resolved.push(await this.catalogue.resolveLine(m, line));
    const codes = resolved.map((r) => r.cart.productCode);
    if (new Set(codes).size !== codes.length) throw unprocessable("DUPLICATE_PRODUCT", "Choose one plan per product: a product has one subscription.");

    for (const r of resolved) {
      const [live] = await m.query(
        `SELECT 1 FROM subscriptions WHERE org_id = $1 AND product_code = $2 AND status NOT IN ('canceled','incomplete_expired','incomplete')
            AND NOT (status = 'trialing' AND stripe_subscription_id IS NULL AND payment_method = 'card') LIMIT 1`,
        [orgId, r.cart.productCode],
      );
      if (live) throw conflict("ALREADY_SUBSCRIBED", "Your organisation already has this product. Change its plan from Manage subscriptions instead.", { productCode: r.cart.productCode, useChangeFlow: true });
    }

    const items = resolved.map((r) => r.cart);
    const ev = req.couponCode ? await this.coupons.evaluate(m, req.couponCode, { orgId, items, exceptOrderId: opts.exceptOrderId }) : null;
    const s = await this.settings.get(m as EntityManager);
    const walletAvailable = req.useWallet ? (opts.walletOverride ?? (await this.wallet.available(m, orgId, opts.exceptOrderId))) : 0;
    const priced = priceCart({ items, rule: ev?.rule ?? null, vatBp: s.vatBp, walletFils: walletAvailable });

    const hash = createHash("sha256").update(canonical({
      items: items.map((i) => ({ p: i.planId, l: i.lines.map((l) => [l.type, l.refId, l.quantity, l.unit]) })),
      coupon: ev ? [ev.coupon.id, ev.codeId, ev.rule] : null, vat: s.vatBp,
    })).digest("hex");
    return { resolved, ev, priced, vatBp: s.vatBp, vatRate: s.vatRate, hash, walletAvailable };
  }

  async create(user: AuthUser, req: QuoteRequestT) {
    const owner = await this.access.requireOwner(user, req.customerId);
    if (owner.orgStatus !== "active") throw unprocessable("ORG_NOT_ACTIVE", "This organisation is not active.");
    const c = await this.compute(this.ds, owner.orgId, req);
    const s = await this.settings.get();
    const expires = new Date(Date.now() + s.quoteTtlMinutes * 60_000);
    const [q] = await this.ds.query(
      `INSERT INTO quotes (org_id, user_id, status, expires_at, request, calc, snapshot_hash, vat_rate, coupon_id, coupon_code_id, subtotal, discount_total, vat_total, total, wallet_applied, due_now)
       VALUES ($1,$2,'open',$3,$4::jsonb,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING id`,
      [owner.orgId, owner.userId, expires, JSON.stringify(req), JSON.stringify(this.calcJson(c)), c.hash, c.vatRate, c.ev?.coupon.id ?? null, c.ev?.codeId ?? null,
       fromFils(c.priced.subtotal), fromFils(c.priced.discount), fromFils(c.priced.vat), fromFils(c.priced.total), fromFils(c.priced.walletApplied), fromFils(c.priced.due)],
    );
    return this.view(q.id, c, expires);
  }

  calcJson(c: Computed) {
    return { items: c.resolved.map((r, i) => ({ productCode: r.cart.productCode, planId: r.cart.planId, interval: r.cart.interval, lines: r.cart.lines, priced: c.priced.items[i] })) };
  }

  view(quoteId: string, c: Computed, expires: Date) {
    const p = c.priced;
    return {
      quoteId, expiresAt: expires, currency: "AED", vatRate: c.vatRate,
      coupon: c.ev ? { name: c.ev.coupon.name, discountType: c.ev.coupon.discount_type, duration: c.ev.coupon.duration, durationMonths: c.ev.coupon.duration_months } : null,
      items: c.resolved.map((r, i) => ({
        productCode: r.cart.productCode, planId: r.cart.planId, planName: r.plan.name, interval: r.cart.interval,
        lines: r.cart.lines.map((l) => ({ type: l.type, name: l.name, quantity: l.quantity, unitPrice: fromFils(l.unit), amount: fromFils(l.amount) })),
        subtotal: fromFils(p.items[i].subtotal), discount: fromFils(p.items[i].discount), net: fromFils(p.items[i].net), vat: fromFils(p.items[i].vat),
        total: fromFils(p.items[i].total), walletApplied: fromFils(p.items[i].walletApplied), dueNow: fromFils(p.items[i].charge),
      })),
      subtotal: fromFils(p.subtotal), discount: fromFils(p.discount), vat: fromFils(p.vat), total: fromFils(p.total),
      walletApplied: fromFils(p.walletApplied), dueNow: fromFils(p.due),
    };
  }
}
