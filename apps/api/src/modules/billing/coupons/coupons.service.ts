import { HttpException, Injectable } from "@nestjs/common";
import { randomInt } from "node:crypto";
import { DataSource, EntityManager } from "typeorm";
import { z } from "zod";
import type { AuthUser } from "../../auth/auth.types";
import { auditStaff } from "../audit";
import { conflict, notFound, unprocessable } from "../billing-errors";
import { toFils } from "../pricing/money";
import { eligibleAmount, itemMatches, type CartItem, type DiscountRule } from "../pricing/pricing";

type Q = EntityManager | DataSource;

export interface CouponRow {
  id: string; code: string | null; campaign_id: string | null; name: string; status: "draft" | "active" | "archived";
  discount_type: "percent" | "fixed"; percent_off: string | null; amount_off: string | null;
  duration: "first_invoice" | "months" | "forever"; duration_months: number | null;
  product_codes: string[]; plan_ids: string[]; billing_interval: "month" | "year" | null;
  customer_type: "any" | "new" | "existing"; applies_to: DiscountRule["appliesTo"]; min_order_amount: string | null;
  allowed_org_ids: string[]; upgrade_only: boolean; starts_at: Date | null; ends_at: Date | null;
  max_redemptions: number | null; once_per_org: boolean;
}
export interface Evaluated { coupon: CouponRow; codeId: string | null; rule: DiscountRule }
export interface CouponContext { orgId: string; items: CartItem[]; kind?: "new" | "upgrade"; now?: Date; exceptOrderId?: string }

/** Alphabet without 0/O/1/I/L so a printed code cannot be misread. 31 symbols ^ 10 = ~8e14 combinations. */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
export const randomCode = (len = 10) => Array.from({ length: len }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

export const CODE_RE = /^[A-Z0-9][A-Z0-9_-]{2,40}$/;
export const normaliseCode = (raw: string) => raw.trim().toUpperCase();

export const CouponInput = z.object({
  code: z.string().transform(normaliseCode).pipe(z.string().regex(CODE_RE, "3-41 letters, digits, - or _")).nullable().optional(),
  name: z.string().trim().min(2).max(80),
  campaignId: z.string().uuid().nullable().optional(),
  discountType: z.enum(["percent", "fixed"]),
  percentOff: z.number().gt(0).max(100).optional(),
  amountOff: z.string().regex(/^\d+(\.\d{1,2})?$/).optional(),
  duration: z.enum(["first_invoice", "months", "forever"]).default("first_invoice"),
  durationMonths: z.number().int().min(1).max(60).optional(),
  productCodes: z.array(z.string().min(1)).default([]),
  planIds: z.array(z.string().uuid()).default([]),
  billingInterval: z.enum(["month", "year"]).nullable().optional(),
  customerType: z.enum(["any", "new", "existing"]).default("any"),
  appliesTo: z.enum(["order", "plan", "addons", "one_time_fees"]).default("order"),
  minOrderAmount: z.string().regex(/^\d+(\.\d{1,2})?$/).nullable().optional(),
  allowedOrgIds: z.array(z.string().uuid()).default([]),
  upgradeOnly: z.boolean().default(false),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  maxRedemptions: z.number().int().min(1).nullable().optional(),
  oncePerOrg: z.boolean().default(false),
}).strict().superRefine((v, c) => {
  if (v.discountType === "percent" && v.percentOff === undefined) c.addIssue({ code: "custom", message: "percentOff is required", path: ["percentOff"] });
  if (v.discountType === "fixed" && (v.amountOff === undefined || toFils(v.amountOff) <= 0)) c.addIssue({ code: "custom", message: "amountOff is required", path: ["amountOff"] });
  if (v.discountType === "percent" && v.amountOff !== undefined) c.addIssue({ code: "custom", message: "A percentage coupon has no amountOff", path: ["amountOff"] });
  if (v.discountType === "fixed" && v.percentOff !== undefined) c.addIssue({ code: "custom", message: "A fixed coupon has no percentOff", path: ["percentOff"] });
  if ((v.duration === "months") !== (v.durationMonths !== undefined)) c.addIssue({ code: "custom", message: "durationMonths goes with duration 'months' only", path: ["durationMonths"] });
  if (v.startsAt && v.endsAt && new Date(v.endsAt) <= new Date(v.startsAt)) c.addIssue({ code: "custom", message: "endsAt must be after startsAt", path: ["endsAt"] });
});
export type CouponInputT = z.infer<typeof CouponInput>;

export function toRule(c: CouponRow): DiscountRule {
  return {
    type: c.discount_type, percentHundredths: c.percent_off ? Math.round(Number(c.percent_off) * 100) : 0,
    amountOff: c.amount_off ? toFils(c.amount_off) : 0, productCodes: c.product_codes, planIds: c.plan_ids, interval: c.billing_interval, appliesTo: c.applies_to,
    recurringOnly: c.duration !== "first_invoice",
  };
}

/**
 * Coupons. Core is the source of truth: Stripe cannot enforce these rules, so Core checks all of them at the quote
 * and again at checkout. Usage = recorded redemptions (paid orders) + held reservations (open orders).
 */
@Injectable()
export class CouponsService {
  constructor(private readonly ds: DataSource) {}

  /** The coupon (and generated code) for what the customer typed. Unknown, draft and archived codes all look the same. */
  async find(q: Q, raw: string): Promise<{ coupon: CouponRow; codeId: string | null; codeStatus: string | null }> {
    const code = normaliseCode(raw ?? "");
    const invalid = unprocessable("COUPON_INVALID", "This code is not valid.");
    if (!/^[A-Z0-9][A-Z0-9_-]{2,40}$/.test(code)) throw invalid;
    const [direct] = (await q.query(`SELECT * FROM coupons WHERE code = $1`, [code])) as CouponRow[];
    if (direct) return this.live(direct, null, null, invalid);
    const [gen] = await q.query(`SELECT cc.id AS code_id, cc.status AS code_status, c.* FROM coupon_codes cc JOIN coupons c ON c.id = cc.coupon_id WHERE cc.code = $1`, [code]);
    if (!gen) throw invalid;
    const { code_id, code_status, ...coupon } = gen;
    return this.live(coupon as CouponRow, code_id, code_status, invalid);
  }
  private live(c: CouponRow, codeId: string | null, codeStatus: string | null, invalid: Error) {
    if (c.status !== "active") throw invalid;
    if (codeStatus === "used" || codeStatus === "void") throw unprocessable("COUPON_USED_UP", "This code has already been used.");
    return { coupon: c, codeId, codeStatus };
  }

  private async noteBadCode(q: Q, orgId: string) {
    await q.query(`INSERT INTO audit_log (actor_type, actor_id, org_id, action, target_type, target_id) VALUES ('system','coupons',$1::uuid,'coupon.invalid_attempt','organisation',$2)`, [orgId, orgId]);
  }
  private async guard(q: Q, orgId: string) {
    const [r] = await q.query(`SELECT count(*)::int AS n FROM audit_log WHERE org_id = $1 AND action = 'coupon.invalid_attempt' AND occurred_at > now() - interval '15 minutes'`, [orgId]);
    if (r.n >= 10) throw new HttpException({ message: "Too many invalid codes. Please try again in a few minutes.", code: "COUPON_TOO_MANY_ATTEMPTS" }, 429);
  }

  async usage(q: Q, couponId: string, exceptOrderId?: string): Promise<number> {
    const [r] = await q.query(
      `SELECT (SELECT count(*) FROM coupon_redemptions WHERE coupon_id = $1 AND status = 'active')
            + (SELECT count(*) FROM coupon_reservations WHERE coupon_id = $1 AND status = 'held' AND ($2::uuid IS NULL OR order_id <> $2)) AS n`,
      [couponId, exceptOrderId ?? null],
    );
    return Number(r.n);
  }

  /**
   * Every rule, with a clear refusal. Nothing is written, except that a code that does not exist is counted against the organisation:
   * after 10 wrong codes in 15 minutes it must wait, so codes cannot be guessed (Stripe's advice on enumeration and card testing alike).
   */
  async evaluate(q: Q, raw: string, ctx: CouponContext): Promise<Evaluated> {
    await this.guard(q, ctx.orgId);
    const found = await this.find(q, raw).catch(async (e) => {
      if ((e.getResponse?.() as { code?: string } | undefined)?.code === "COUPON_INVALID") await this.noteBadCode(q, ctx.orgId);
      throw e;
    });
    const { coupon: c, codeId, codeStatus } = found;
    const now = ctx.now ?? new Date();
    if (c.starts_at && now < new Date(c.starts_at)) throw unprocessable("COUPON_NOT_STARTED", "This code is not active yet.");
    if (c.ends_at && now >= new Date(c.ends_at)) throw unprocessable("COUPON_EXPIRED", "This code has expired.");
    if (c.allowed_org_ids.length && !c.allowed_org_ids.includes(ctx.orgId)) throw unprocessable("COUPON_WRONG_ORGANISATION", "This code is not valid for your organisation.");
    if (c.max_redemptions !== null && (await this.usage(q, c.id, ctx.exceptOrderId)) >= c.max_redemptions) throw unprocessable("COUPON_USED_UP", "This code has been fully used.");
    if (codeId && codeStatus === "reserved") {
      const [mine] = await q.query(`SELECT 1 FROM coupon_reservations WHERE coupon_code_id = $1 AND status = 'held' AND order_id = $2`, [codeId, ctx.exceptOrderId ?? null]);
      if (!mine) throw unprocessable("COUPON_USED_UP", "This code is already being used.");
    }
    if (c.once_per_org) {
      const [used] = await q.query(
        `SELECT 1 FROM coupon_redemptions WHERE coupon_id = $1 AND org_id = $2 AND status = 'active'
         UNION ALL SELECT 1 FROM coupon_reservations WHERE coupon_id = $1 AND org_id = $2 AND status = 'held' AND ($3::uuid IS NULL OR order_id <> $3) LIMIT 1`,
        [c.id, ctx.orgId, ctx.exceptOrderId ?? null],
      );
      if (used) throw unprocessable("COUPON_ALREADY_USED", "Your organisation has already used this code.");
    }
    if (c.customer_type !== "any") {
      const [had] = await q.query(`SELECT 1 FROM subscriptions WHERE org_id = $1 AND status NOT IN ('incomplete','incomplete_expired') LIMIT 1`, [ctx.orgId]);
      if (c.customer_type === "new" && had) throw unprocessable("COUPON_NEW_CUSTOMERS_ONLY", "This code is for new customers only.");
      if (c.customer_type === "existing" && !had) throw unprocessable("COUPON_EXISTING_CUSTOMERS_ONLY", "This code is for existing customers only.");
    }
    if (c.upgrade_only && ctx.kind !== "upgrade") throw unprocessable("COUPON_UPGRADE_ONLY", "This code only applies to an upgrade.");

    const rule = toRule(c);
    const matching = ctx.items.filter((i) => itemMatches(rule, i));
    if (!matching.length) {
      if (rule.productCodes.length && !ctx.items.some((i) => rule.productCodes.includes(i.productCode))) throw unprocessable("COUPON_WRONG_PRODUCT", "This code does not apply to the products in your cart.");
      if (rule.planIds.length && !ctx.items.some((i) => rule.planIds.includes(i.planId))) throw unprocessable("COUPON_WRONG_PLAN", "This code does not apply to the plans in your cart.");
      throw unprocessable("COUPON_WRONG_INTERVAL", `This code is only for ${rule.interval === "year" ? "yearly" : "monthly"} billing.`);
    }
    if (ctx.items.reduce((s, i) => s + eligibleAmount(rule, i), 0) <= 0) throw unprocessable("COUPON_NOTHING_TO_DISCOUNT", "This code does not apply to the items in your cart.");
    if (c.min_order_amount !== null) {
      const subtotal = ctx.items.reduce((s, i) => s + i.lines.reduce((x, l) => x + l.amount, 0), 0);
      if (subtotal < toFils(c.min_order_amount)) throw unprocessable("COUPON_BELOW_MINIMUM", `This code needs an order of at least AED ${c.min_order_amount}.`);
    }
    return { coupon: c, codeId, rule };
  }

  /** Locks the use for an open order. The coupon row lock makes two simultaneous attempts at the last use run one after the other. */
  async reserve(m: EntityManager, orderId: string, orgId: string, ev: Evaluated, locked: object): Promise<void> {
    await m.query(`SELECT id FROM coupons WHERE id = $1 FOR UPDATE`, [ev.coupon.id]);
    await this.evaluate(m, ev.coupon.code ?? (await this.codeText(m, ev.codeId)), { orgId, items: [], exceptOrderId: orderId }).catch((e) => {
      // items: [] makes the product check fail by design; only the usage rules matter here
      const code = (e.getResponse?.() as { code?: string } | undefined)?.code;
      if (!["COUPON_WRONG_PRODUCT", "COUPON_WRONG_PLAN", "COUPON_WRONG_INTERVAL"].includes(code ?? "")) throw e;
    });
    if (ev.codeId) {
      const [code] = await m.query(`UPDATE coupon_codes SET status = 'reserved' WHERE id = $1 AND status = 'unused' RETURNING id`, [ev.codeId]);
      if (!(Array.isArray(code) ? code.length : code)) throw unprocessable("COUPON_USED_UP", "This code is already being used.");
    }
    await m.query(`INSERT INTO coupon_reservations (coupon_id, coupon_code_id, order_id, org_id, locked_discount) VALUES ($1,$2,$3,$4,$5::jsonb)`,
      [ev.coupon.id, ev.codeId, orderId, orgId, JSON.stringify(locked)]);
  }
  private async codeText(m: Q, codeId: string | null): Promise<string> {
    if (!codeId) throw unprocessable("COUPON_INVALID", "This code is not valid.");
    const [r] = await m.query(`SELECT code FROM coupon_codes WHERE id = $1`, [codeId]);
    return r.code;
  }

  /** The order is paid: the use is recorded (and counts) from now on. Idempotent. */
  async consume(m: EntityManager, orderId: string, discountFils: number): Promise<void> {
    const [r] = await m.query(`SELECT * FROM coupon_reservations WHERE order_id = $1 FOR UPDATE`, [orderId]);
    if (!r || r.status === "consumed") return;
    if (r.status === "released") throw conflict("COUPON_RESERVATION_RELEASED", "The coupon reservation of this order was released.");
    await m.query(`UPDATE coupon_reservations SET status = 'consumed' WHERE id = $1`, [r.id]);
    await m.query(
      `INSERT INTO coupon_redemptions (coupon_id, coupon_code_id, order_id, org_id, discount_amount) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (order_id) DO NOTHING`,
      [r.coupon_id, r.coupon_code_id, orderId, r.org_id, (discountFils / 100).toFixed(2)],
    );
    if (r.coupon_code_id) await m.query(`UPDATE coupon_codes SET status = 'used', used_by_order_id = $2 WHERE id = $1`, [r.coupon_code_id, orderId]);
  }

  /** The order expired, was cancelled or failed unpaid: the use is free again. A generated code becomes usable again. */
  async release(m: EntityManager, orderId: string): Promise<void> {
    const [r] = await m.query(`UPDATE coupon_reservations SET status = 'released', released_at = now() WHERE order_id = $1 AND status = 'held' RETURNING coupon_code_id`, [orderId]);
    const row = Array.isArray(r) ? r[0] : r;
    if (row?.coupon_code_id) await m.query(`UPDATE coupon_codes SET status = 'unused' WHERE id = $1 AND status = 'reserved'`, [row.coupon_code_id]);
  }

  /** A refund: the use no longer counts toward the limit. History stays (status 'reversed'). A refunded generated code stays used. */
  async reverse(m: EntityManager, orderId: string, reason: string): Promise<boolean> {
    const rows = await m.query(`UPDATE coupon_redemptions SET status = 'reversed', reversed_at = now(), reversal_reason = $2 WHERE order_id = $1 AND status = 'active' RETURNING id`, [orderId, reason.slice(0, 200)]);
    return (Array.isArray(rows[0]) ? rows[0] : rows).length > 0;
  }

  // ---------- Admin: coupons are created, published and archived in Core Admin; never deleted ----------

  async list(filter: { status?: string; campaignId?: string } = {}) {
    return this.ds.query(
      `SELECT c.*, cc.name AS campaign_name,
              (SELECT count(*) FROM coupon_redemptions r WHERE r.coupon_id = c.id AND r.status = 'active')::int AS redeemed,
              (SELECT count(*) FROM coupon_reservations r WHERE r.coupon_id = c.id AND r.status = 'held')::int AS reserved,
              (SELECT count(*) FROM coupon_codes k WHERE k.coupon_id = c.id)::int AS generated_codes
         FROM coupons c LEFT JOIN coupon_campaigns cc ON cc.id = c.campaign_id
        WHERE ($1::text IS NULL OR c.status = $1) AND ($2::uuid IS NULL OR c.campaign_id = $2) ORDER BY c.created_at DESC`,
      [filter.status ?? null, filter.campaignId ?? null],
    );
  }
  async get(id: string): Promise<CouponRow> {
    const [c] = (await this.ds.query(`SELECT * FROM coupons WHERE id = $1`, [id])) as CouponRow[];
    if (!c) throw notFound("Coupon not found");
    return c;
  }

  async create(actor: AuthUser, input: CouponInputT) {
    if (input.code && (await this.ds.query(`SELECT 1 FROM coupon_codes WHERE code = $1`, [input.code])).length) throw conflict("COUPON_CODE_EXISTS", "This code is already in use.");
    try {
      const [row] = await this.ds.query(
        `INSERT INTO coupons (code, campaign_id, name, discount_type, percent_off, amount_off, duration, duration_months, product_codes, plan_ids, billing_interval,
                              customer_type, applies_to, min_order_amount, allowed_org_ids, upgrade_only, starts_at, ends_at, max_redemptions, once_per_org, created_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21) RETURNING id`,
        [input.code ?? null, input.campaignId ?? null, input.name, input.discountType, input.percentOff ?? null, input.amountOff ?? null, input.duration, input.durationMonths ?? null,
         input.productCodes, input.planIds, input.billingInterval ?? null, input.customerType, input.appliesTo, input.minOrderAmount ?? null, input.allowedOrgIds,
         input.upgradeOnly, input.startsAt ?? null, input.endsAt ?? null, input.maxRedemptions ?? null, input.oncePerOrg, actor.id],
      );
      await auditStaff(this.ds, actor, "coupon.created", "coupon", row.id, { changes: { status: [null, "draft"] }, metadata: { code: input.code } });
      return this.get(row.id);
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw conflict("COUPON_CODE_EXISTS", "This code is already in use.");
      throw e;
    }
  }

  /** A draft can change anything. An active coupon only its end date and total uses (the database enforces it too). */
  async update(actor: AuthUser, id: string, patch: Partial<CouponInputT>) {
    const before = await this.get(id);
    if (before.status === "archived") throw conflict("COUPON_ARCHIVED", "An archived coupon cannot be changed.");
    const ACTIVE_OK = new Set(["endsAt", "maxRedemptions"]);
    if (before.status === "active") {
      const bad = Object.keys(patch).filter((k) => !ACTIVE_OK.has(k));
      if (bad.length) throw unprocessable("COUPON_LOCKED", `An active coupon can only change its end date and total uses (not: ${bad.join(", ")}).`);
      if (patch.maxRedemptions != null && patch.maxRedemptions < (await this.usage(this.ds, id))) throw unprocessable("COUPON_LIMIT_BELOW_USAGE", "The limit cannot be lower than the uses so far.");
    }
    const merged = CouponInput.parse({ ...this.toInput(before), ...patch });
    const map: Record<string, [string, unknown]> = {
      code: ["code", merged.code ?? null], name: ["name", merged.name], campaignId: ["campaign_id", merged.campaignId ?? null], discountType: ["discount_type", merged.discountType],
      percentOff: ["percent_off", merged.percentOff ?? null], amountOff: ["amount_off", merged.amountOff ?? null], duration: ["duration", merged.duration],
      durationMonths: ["duration_months", merged.durationMonths ?? null], productCodes: ["product_codes", merged.productCodes], planIds: ["plan_ids", merged.planIds],
      billingInterval: ["billing_interval", merged.billingInterval ?? null], customerType: ["customer_type", merged.customerType], appliesTo: ["applies_to", merged.appliesTo],
      minOrderAmount: ["min_order_amount", merged.minOrderAmount ?? null], allowedOrgIds: ["allowed_org_ids", merged.allowedOrgIds], upgradeOnly: ["upgrade_only", merged.upgradeOnly],
      startsAt: ["starts_at", merged.startsAt ?? null], endsAt: ["ends_at", merged.endsAt ?? null], maxRedemptions: ["max_redemptions", merged.maxRedemptions ?? null], oncePerOrg: ["once_per_org", merged.oncePerOrg],
    };
    const sets: string[] = []; const params: unknown[] = [id]; const changes: Record<string, unknown> = {};
    for (const k of Object.keys(patch)) {
      const e = map[k]; if (!e) continue;
      params.push(e[1]); sets.push(`${e[0]} = $${params.length}`); changes[k] = [(before as unknown as Record<string, unknown>)[e[0]], e[1]];
    }
    if (!sets.length) return before;
    try { await this.ds.query(`UPDATE coupons SET ${sets.join(", ")} WHERE id = $1`, params); }
    catch (e) { if ((e as { code?: string }).code === "23505") throw conflict("COUPON_CODE_EXISTS", "This code is already in use."); throw e; }
    await auditStaff(this.ds, actor, "coupon.updated", "coupon", id, { changes });
    return this.get(id);
  }
  private toInput(c: CouponRow): Partial<CouponInputT> {
    return {
      code: c.code, name: c.name, campaignId: c.campaign_id, discountType: c.discount_type, percentOff: c.percent_off ? Number(c.percent_off) : undefined,
      amountOff: c.amount_off ?? undefined, duration: c.duration, durationMonths: c.duration_months ?? undefined, productCodes: c.product_codes, planIds: c.plan_ids,
      billingInterval: c.billing_interval, customerType: c.customer_type, appliesTo: c.applies_to, minOrderAmount: c.min_order_amount, allowedOrgIds: c.allowed_org_ids,
      upgradeOnly: c.upgrade_only, startsAt: c.starts_at ? new Date(c.starts_at).toISOString() : null, endsAt: c.ends_at ? new Date(c.ends_at).toISOString() : null,
      maxRedemptions: c.max_redemptions, oncePerOrg: c.once_per_org,
    };
  }

  async publish(actor: AuthUser, id: string) {
    const c = await this.get(id);
    if (c.status === "active") return c;
    if (c.status !== "draft") throw conflict("COUPON_ARCHIVED", "An archived coupon cannot be published.");
    if (!c.code && !(await this.ds.query(`SELECT 1 FROM coupon_codes WHERE coupon_id = $1 LIMIT 1`, [id])).length) {
      throw unprocessable("COUPON_NO_CODE", "Give the coupon a code, or generate codes for it, before publishing.");
    }
    await this.ds.query(`UPDATE coupons SET status = 'active' WHERE id = $1 AND status = 'draft'`, [id]);
    await auditStaff(this.ds, actor, "coupon.published", "coupon", id, { changes: { status: ["draft", "active"] } });
    return this.get(id);
  }

  async archive(actor: AuthUser, id: string) {
    const c = await this.get(id);
    if (c.status === "archived") return c;
    await this.ds.transaction(async (m) => {
      await m.query(`UPDATE coupons SET status = 'archived' WHERE id = $1`, [id]);
      await m.query(`UPDATE coupon_codes SET status = 'void' WHERE coupon_id = $1 AND status = 'unused'`, [id]);
      await auditStaff(m, actor, "coupon.archived", "coupon", id, { changes: { status: [c.status, "archived"] } });
    });
    return this.get(id);
  }

  /** Many unique single-use codes for one coupon (a campaign / an event). Only on a coupon that has no code of its own. */
  async generateCodes(actor: AuthUser, id: string, count: number) {
    if (!Number.isInteger(count) || count < 1 || count > 5000) throw unprocessable("BAD_COUNT", "Generate between 1 and 5000 codes at a time.");
    const c = await this.get(id);
    if (c.status === "archived") throw conflict("COUPON_ARCHIVED", "An archived coupon cannot get codes.");
    if (c.code) throw unprocessable("COUPON_HAS_CODE", "This coupon has its own code. Create a coupon without a code to generate unique codes.");
    const made: string[] = [];
    await this.ds.transaction(async (m) => {
      while (made.length < count) {
        const batch = Array.from({ length: Math.min(500, count - made.length) }, () => randomCode());
        const ok = await m.query(
          `INSERT INTO coupon_codes (coupon_id, code) SELECT $1, x FROM unnest($2::text[]) x
            WHERE NOT EXISTS (SELECT 1 FROM coupons WHERE code = x) ON CONFLICT (code) DO NOTHING RETURNING code`,
          [id, batch],
        );
        made.push(...ok.map((r: { code: string }) => r.code));
      }
      await auditStaff(m, actor, "coupon.codes_generated", "coupon", id, { metadata: { count } });
    });
    return { count: made.length, codes: made };
  }

  async codes(id: string) {
    await this.get(id);
    return this.ds.query(`SELECT code, status, used_by_order_id AS "usedByOrderId" FROM coupon_codes WHERE coupon_id = $1 ORDER BY created_at, code LIMIT 5000`, [id]);
  }

  // ---------- Campaigns: names that group and report on coupons ----------
  async campaigns() {
    return this.ds.query(
      `SELECT cc.*, (SELECT count(*) FROM coupons c WHERE c.campaign_id = cc.id)::int AS coupons,
              (SELECT count(*) FROM coupon_redemptions r JOIN coupons c ON c.id = r.coupon_id WHERE c.campaign_id = cc.id AND r.status = 'active')::int AS redemptions,
              COALESCE((SELECT sum(r.discount_amount) FROM coupon_redemptions r JOIN coupons c ON c.id = r.coupon_id WHERE c.campaign_id = cc.id AND r.status = 'active'), 0) AS discount_given
         FROM coupon_campaigns cc ORDER BY cc.created_at DESC`,
    );
  }
  async createCampaign(actor: AuthUser, i: { code: string; name: string; description?: string; startsAt?: string; endsAt?: string }) {
    try {
      const [r] = await this.ds.query(`INSERT INTO coupon_campaigns (code, name, description, starts_at, ends_at, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
        [i.code, i.name, i.description ?? null, i.startsAt ?? null, i.endsAt ?? null, actor.id]);
      await auditStaff(this.ds, actor, "campaign.created", "campaign", r.id, { metadata: { code: i.code } });
      return r;
    } catch (e) { if ((e as { code?: string }).code === "23505") throw conflict("CAMPAIGN_EXISTS", "A campaign with this code exists."); throw e; }
  }
  async archiveCampaign(actor: AuthUser, id: string) {
    const [r] = await this.ds.query(`UPDATE coupon_campaigns SET status = 'archived' WHERE id = $1 RETURNING *`, [id]);
    const row = Array.isArray(r) ? r[0] : r;
    if (!row) throw notFound("Campaign not found");
    await auditStaff(this.ds, actor, "campaign.archived", "campaign", id);
    return row;
  }
}
