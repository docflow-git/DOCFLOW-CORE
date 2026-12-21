import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";
import { z } from "zod";
import type { AuthUser } from "../../auth/auth.types";
import { auditStaff } from "../audit";
import { conflict, notFound, unprocessable } from "../billing-errors";

const money = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount like 42 or 42.00");

export const ExtraInput = z.object({
  productCode: z.string().trim().min(2).max(31),
  code: z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9_]{1,60}$/),
  kind: z.enum(["module", "addon", "one_time_fee"]),
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(300).optional(),
  unlocks: z.record(z.string(), z.union([z.number(), z.boolean(), z.string()])).default({}),
  priceMonthly: money.default("0"),
  priceYearly: money.nullable().optional(),
  unit: z.string().trim().max(30).optional(),
  maxQuantity: z.number().int().min(1).max(100000).nullable().optional(),
  sortOrder: z.number().int().min(0).max(10000).default(100),
}).strict();
export type ExtraInputT = z.infer<typeof ExtraInput>;

export const PlanExtraInput = z.object({
  productCode: z.string().trim().min(2).max(31),
  planFamilyCode: z.string().trim().regex(/^[a-z][a-z0-9_]{1,60}$/),
  extraId: z.string().uuid(),
  availability: z.enum(["included", "paid", "unavailable"]),
  priceMonthly: money.nullable().optional(),
  priceYearly: money.nullable().optional(),
  features: z.record(z.string(), z.union([z.number(), z.boolean(), z.string()])).nullable().optional(),
}).strict();
export type PlanExtraInputT = z.infer<typeof PlanExtraInput>;

/** Core Admin: modules, add-ons and fees (extras), and what each plan family gets (Included / Paid / Not available). */
@Injectable()
export class AdminCatalogueService {
  constructor(private readonly ds: DataSource) {}

  listExtras(productCode?: string) {
    return this.ds.query(
      `SELECT id, product_code AS "productCode", code, kind, name, description, unlocks, price_monthly AS "priceMonthly", price_yearly AS "priceYearly", unit, max_quantity AS "maxQuantity", status, sort_order AS "sortOrder"
         FROM extras WHERE ($1::text IS NULL OR product_code = $1) ORDER BY product_code, sort_order, name`, [productCode ?? null]);
  }

  async createExtra(actor: AuthUser, i: ExtraInputT) {
    const [p] = await this.ds.query(`SELECT status FROM products WHERE code = $1`, [i.productCode]);
    if (!p) throw unprocessable("UNKNOWN_PRODUCT", "Unknown product.");
    try {
      const [r] = await this.ds.query(
        `INSERT INTO extras (product_code, code, kind, name, description, unlocks, price_monthly, price_yearly, unit, max_quantity, sort_order, created_by)
         VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12) RETURNING id`,
        [i.productCode, i.code, i.kind, i.name, i.description ?? null, JSON.stringify(i.unlocks), i.priceMonthly, i.priceYearly ?? null, i.unit ?? null, i.maxQuantity ?? null, i.sortOrder, actor.id]);
      await auditStaff(this.ds, actor, "extra.created", "extra", r.id, { metadata: { product: i.productCode, code: i.code, kind: i.kind } });
      return this.getExtra(r.id);
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw conflict("EXTRA_EXISTS", "This product already has an item with that code.");
      throw e;
    }
  }

  async getExtra(id: string) {
    const [r] = await this.ds.query(`SELECT id, product_code AS "productCode", code, kind, name, description, unlocks, price_monthly AS "priceMonthly", price_yearly AS "priceYearly", unit, max_quantity AS "maxQuantity", status, sort_order AS "sortOrder" FROM extras WHERE id = $1`, [id]);
    if (!r) throw notFound("Item not found");
    return r;
  }

  /**
   * Product and kind are fixed once created. The code can change only while the item is a draft (not on sale): subscriptions, orders and
   * entitlements point at the item's id and what it unlocks, never at its code.
   * A price change applies to new purchases only: subscriptions copy the price.
   */
  async updateExtra(actor: AuthUser, id: string, patch: Record<string, unknown>) {
    const before = await this.getExtra(id);
    const P = ExtraInput.pick({ code: true, name: true, description: true, unlocks: true, priceMonthly: true, priceYearly: true, unit: true, maxQuantity: true, sortOrder: true }).partial().strict().parse(patch);
    if (P.code !== undefined && P.code === before.code) delete P.code;
    if (P.code !== undefined) {
      if (before.status !== "draft") throw conflict("EXTRA_CODE_LOCKED", "The code can only change while the item is a draft.");
      const [taken] = await this.ds.query(`SELECT 1 FROM extras WHERE product_code = $1 AND code = $2 AND id <> $3`, [before.productCode, P.code, id]);
      if (taken) throw conflict("EXTRA_CODE_TAKEN", "Another item of this product already uses this code.");
    }
    const map: Record<string, string> = { code: "code", name: "name", description: "description", unlocks: "unlocks", priceMonthly: "price_monthly", priceYearly: "price_yearly", unit: "unit", maxQuantity: "max_quantity", sortOrder: "sort_order" };
    const sets: string[] = []; const params: unknown[] = [id]; const changes: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(P)) {
      if (v === undefined || !(k in patch)) continue; // only what was sent: the schema's defaults must not overwrite stored values
      params.push(k === "unlocks" ? JSON.stringify(v) : v); sets.push(`${map[k]} = $${params.length}${k === "unlocks" ? "::jsonb" : ""}`); changes[k] = [before[k], v];
    }
    if (!sets.length) return before;
    await this.ds.query(`UPDATE extras SET ${sets.join(", ")} WHERE id = $1`, params);
    await auditStaff(this.ds, actor, "extra.updated", "extra", id, { changes, metadata: { appliesTo: "new purchases only" } });
    return this.getExtra(id);
  }

  async setExtraStatus(actor: AuthUser, id: string, status: "active" | "archived") {
    const before = await this.getExtra(id);
    if (before.status === "archived" && status === "active") throw conflict("EXTRA_ARCHIVED", "An archived item must be restored to draft before it is published.");
    if (before.status === status) return before;
    await this.ds.query(`UPDATE extras SET status = $2 WHERE id = $1`, [id, status]);
    await auditStaff(this.ds, actor, `extra.${status === "active" ? "published" : "archived"}`, "extra", id, { changes: { status: [before.status, status] } });
    return this.getExtra(id);
  }

  /** Archived back to draft. It is not on sale until it is published again; plan settings (Per plan) are kept. */
  async restoreExtra(actor: AuthUser, id: string) {
    const before = await this.getExtra(id);
    if (before.status !== "archived") return before;
    await this.ds.query(`UPDATE extras SET status = 'draft' WHERE id = $1 AND status = 'archived'`, [id]);
    await auditStaff(this.ds, actor, "extra.restored", "extra", id, { changes: { status: [before.status, "draft"] } });
    return this.getExtra(id);
  }

  /** The plan families of a product: what the Modules tab and the Store group by. */
  families(productCode?: string) {
    return this.ds.query(
      `SELECT product_code AS "productCode", plan_family_code AS "familyCode", min(name) AS name, min(sort_order) AS "sortOrder",
              max(id::text) FILTER (WHERE billing_interval = 'month') AS "monthlyPlanId", max(price_amount) FILTER (WHERE billing_interval = 'month') AS "monthlyPrice",
              max(id::text) FILTER (WHERE billing_interval = 'year') AS "yearlyPlanId", max(price_amount) FILTER (WHERE billing_interval = 'year') AS "yearlyPrice",
              bool_or(status = 'active') AS "onSale"
         FROM plans WHERE status <> 'discarded' AND ($1::text IS NULL OR product_code = $1) GROUP BY product_code, plan_family_code ORDER BY product_code, min(sort_order)`, [productCode ?? null]);
  }

  /** Every active item of the product with its state on this plan family: included, paid (with prices) or unavailable (no row). */
  async planExtras(productCode: string, family: string) {
    return this.ds.query(
      `SELECT e.id AS "extraId", e.code, e.name, e.kind, e.price_monthly AS "defaultPriceMonthly", e.price_yearly AS "defaultPriceYearly", e.unlocks AS "defaultUnlocks",
              COALESCE(pe.availability, 'unavailable') AS availability, pe.price_monthly AS "priceMonthly", pe.price_yearly AS "priceYearly", pe.features
         FROM extras e LEFT JOIN plan_extras pe ON pe.extra_id = e.id AND pe.plan_family_code = $2
        WHERE e.product_code = $1 AND e.status <> 'archived' AND e.kind <> 'one_time_fee' ORDER BY e.sort_order, e.name`, [productCode, family]);
  }

  /** Set one item on one plan family. "unavailable" removes the row (the absence of a row means not available). */
  async setPlanExtra(actor: AuthUser, i: PlanExtraInputT) {
    const [fam] = await this.ds.query(`SELECT 1 FROM plans WHERE product_code = $1 AND plan_family_code = $2 AND status <> 'discarded' LIMIT 1`, [i.productCode, i.planFamilyCode]);
    if (!fam) throw unprocessable("UNKNOWN_PLAN", "That plan does not exist for this product.");
    const [e] = await this.ds.query(`SELECT kind, status FROM extras WHERE id = $1 AND product_code = $2`, [i.extraId, i.productCode]);
    if (!e) throw unprocessable("UNKNOWN_EXTRA", "That item does not belong to this product.");
    if (e.kind === "one_time_fee") throw unprocessable("FEE_NOT_PER_PLAN", "One-time fees are not set per plan.");
    if (i.availability !== "paid" && (i.priceMonthly != null || i.priceYearly != null)) throw unprocessable("PRICE_ONLY_WHEN_PAID", "Only a paid item has its own price.");
    const [before] = await this.ds.query(`SELECT availability, price_monthly, price_yearly FROM plan_extras WHERE product_code = $1 AND plan_family_code = $2 AND extra_id = $3`, [i.productCode, i.planFamilyCode, i.extraId]);
    if (i.availability === "unavailable") {
      await this.ds.query(`DELETE FROM plan_extras WHERE product_code = $1 AND plan_family_code = $2 AND extra_id = $3`, [i.productCode, i.planFamilyCode, i.extraId]);
    } else {
      await this.ds.query(
        `INSERT INTO plan_extras (product_code, plan_family_code, extra_id, availability, price_monthly, price_yearly, features, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8)
         ON CONFLICT (product_code, plan_family_code, extra_id) DO UPDATE SET availability = EXCLUDED.availability, price_monthly = EXCLUDED.price_monthly, price_yearly = EXCLUDED.price_yearly, features = EXCLUDED.features`,
        [i.productCode, i.planFamilyCode, i.extraId, i.availability, i.priceMonthly ?? null, i.priceYearly ?? null, i.features ? JSON.stringify(i.features) : null, actor.id]);
    }
    await auditStaff(this.ds, actor, "extra.plan_set", "extra", i.extraId, { changes: { availability: [before?.availability ?? "unavailable", i.availability] }, metadata: { family: i.planFamilyCode, product: i.productCode } });
    return { ok: true };
  }
}
