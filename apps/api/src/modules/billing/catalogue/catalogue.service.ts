import { Injectable } from "@nestjs/common";
import { DataSource, EntityManager } from "typeorm";
import { z } from "zod";
import { notFound, unprocessable } from "../billing-errors";
import { BillingSettingsService } from "../billing-settings.service";
import { fromFils, toFils } from "../pricing/money";
import type { CartItem, PriceLine } from "../pricing/pricing";

/** One cart line as the browser sends it: identifiers and quantities only. Never an amount. */
export const CartLineInput = z.object({
  planId: z.string().uuid(),
  modules: z.array(z.string().uuid()).max(50).default([]),
  addons: z.array(z.object({ extraId: z.string().uuid(), quantity: z.number().int().min(1).max(1000) })).max(50).default([]),
  fees: z.array(z.string().uuid()).max(20).default([]),
}).strict();
export type CartLineInputT = z.infer<typeof CartLineInput>;

type PlanRow = {
  id: string; product_code: string; code: string; plan_family_code: string; name: string; description: string | null;
  price_amount: string; currency: string; billing_interval: "month" | "year"; interval_count: number; status: string; is_public: boolean;
  is_preorder: boolean; sort_order: number; features: Record<string, unknown>; seats_included: number | null; trial_days: number | null; version: number;
};
type ExtraRow = {
  id: string; product_code: string; code: string; kind: "module" | "addon" | "one_time_fee"; name: string; description: string | null;
  unlocks: Record<string, unknown>; price_monthly: string; price_yearly: string | null; unit: string | null; max_quantity: number | null; status: string; sort_order: number;
};
type PlanExtraRow = { plan_family_code: string; extra_id: string; availability: "included" | "paid"; price_monthly: string | null; price_yearly: string | null; features: Record<string, unknown> | null };

export interface ResolvedItem {
  cart: CartItem;
  plan: PlanRow;
  /** recurring part of the lines (plan + modules + add-ons): what a renewal bills */
  recurring: PriceLine[];
  extras: { extraId: string; kind: "module" | "addon"; quantity: number; unitPrice: string }[];
  includedFeatures: Record<string, unknown>;
}

const plansOnSale = (p: PlanRow) => p.status === "active" && p.is_public;

/** "Save AED X" and "N months free", derived from the stored monthly and yearly prices. */
export function yearlyLabels(monthly: string, yearly: string | null) {
  if (yearly === null) return { saving: null, monthsFree: null };
  const m = toFils(monthly); const y = toFils(yearly);
  const saving = m * 12 - y;
  return {
    saving: saving > 0 ? fromFils(saving) : null,
    monthsFree: saving > 0 && m > 0 && saving % m === 0 ? saving / m : null,
  };
}

/**
 * The published catalogue, read from the database only (no hardcoded prices anywhere).
 * Also turns a browser cart (ids and quantities) into priced lines, rechecking at that moment that everything is
 * published and purchasable. Used by the public catalogue endpoint, quotes, checkout and renewals.
 */
@Injectable()
export class CatalogueService {
  constructor(private readonly ds: DataSource, private readonly settings: BillingSettingsService) {}

  /** Public store view. Retired products are left out (hidden from customers). A product with no active public plan comes back with `onSale: false` and no plans. */
  async publicCatalogue(productCode?: string) {
    const products = await this.ds.query(`SELECT code, name, status FROM products WHERE status <> 'retired' AND ($1::text IS NULL OR code = $1) ORDER BY name`, [productCode ?? null]);
    const plans = (await this.ds.query(
      `SELECT * FROM plans WHERE status = 'active' AND is_public AND ($1::text IS NULL OR product_code = $1) ORDER BY sort_order, created_at`, [productCode ?? null])) as PlanRow[];
    const extras = (await this.ds.query(
      `SELECT * FROM extras WHERE status = 'active' AND ($1::text IS NULL OR product_code = $1) ORDER BY sort_order, created_at`, [productCode ?? null])) as ExtraRow[];
    const planExtras = (await this.ds.query(`SELECT * , product_code FROM plan_extras`)) as (PlanExtraRow & { product_code: string })[];
    const settings = await this.settings.get();

    return {
      currency: "AED",
      vatRate: settings.vatRate,
      products: products.map((p: { code: string; name: string; status: string }) => {
        const pPlans = plans.filter((x) => x.product_code === p.code && this.chargeable(p.code, x, settings.workspaceChargingEnabled));
        const families = new Map<string, PlanRow[]>();
        for (const pl of pPlans) families.set(pl.plan_family_code, [...(families.get(pl.plan_family_code) ?? []), pl]);
        const pExtras = extras.filter((e) => e.product_code === p.code);
        const famList = [...families.entries()].map(([family, rows]) => {
          const monthly = rows.find((r) => r.billing_interval === "month" && r.interval_count === 1) ?? null;
          const yearly = rows.find((r) => r.billing_interval === "year" && r.interval_count === 1) ?? null;
          const base = monthly ?? yearly!;
          const labels = monthly && yearly ? yearlyLabels(monthly.price_amount, yearly.price_amount) : { saving: null, monthsFree: null };
          return {
            familyCode: family, name: base.name, description: base.description, sortOrder: Math.min(...rows.map((r) => r.sort_order)),
            features: base.features, maxUsers: base.seats_included, trialDays: base.trial_days,
            monthly: monthly && { planId: monthly.id, price: monthly.price_amount },
            yearly: yearly && { planId: yearly.id, price: yearly.price_amount },
            yearlySaving: labels.saving, yearlyMonthsFree: labels.monthsFree,
            extras: pExtras.filter((e) => e.kind !== "one_time_fee").map((e) => {
              const pe = planExtras.find((x) => x.product_code === p.code && x.plan_family_code === family && x.extra_id === e.id);
              return {
                extraId: e.id, code: e.code, name: e.name, kind: e.kind, description: e.description, unlocks: pe?.features ?? e.unlocks, unit: e.unit, maxQuantity: e.max_quantity,
                availability: pe ? pe.availability : ("unavailable" as const),
                priceMonthly: pe?.availability === "paid" ? (pe.price_monthly ?? e.price_monthly) : null,
                priceYearly: pe?.availability === "paid" ? (pe.price_yearly ?? e.price_yearly) : null,
              };
            }),
          };
        }).sort((a, b) => a.sortOrder - b.sortOrder);
        return {
          code: p.code, name: p.name, onSale: famList.length > 0 && p.status === "active", plans: famList,
          oneTimeFees: pExtras.filter((e) => e.kind === "one_time_fee").map((e) => ({ extraId: e.id, code: e.code, name: e.name, price: e.price_monthly })),
        };
      }),
    };
  }

  private chargeable(productCode: string, p: PlanRow, workspaceEnabled: boolean): boolean {
    if (!plansOnSale(p)) return false;
    if (p.is_preorder) return false;
    if (productCode === "workspace" && !workspaceEnabled) return false;
    return true;
  }

  /** Reads and validates one cart line against the live catalogue. Every refusal has a code and a readable message. */
  async resolveLine(m: EntityManager | DataSource, input: CartLineInputT): Promise<ResolvedItem> {
    const [plan] = (await m.query(`SELECT * FROM plans WHERE id = $1`, [input.planId])) as PlanRow[];
    if (!plan || !plansOnSale(plan)) throw unprocessable("PLAN_NOT_AVAILABLE", "This plan is no longer on sale. Refresh the page and choose again.");
    const [product] = await m.query(`SELECT status FROM products WHERE code = $1`, [plan.product_code]);
    if (!product || product.status !== "active") throw unprocessable("PRODUCT_NOT_AVAILABLE", "This product is not on sale.");
    const settings = await this.settings.get(m as EntityManager);
    if (plan.is_preorder || (plan.product_code === "workspace" && !settings.workspaceChargingEnabled)) {
      throw unprocessable("PREORDER_NOT_CHARGEABLE", "This product is a pre-order and cannot be paid for yet.");
    }
    if (plan.interval_count !== 1) throw unprocessable("INTERVAL_NOT_SUPPORTED", "This plan's billing period is not supported in the cart.");
    const planAmount = toFils(plan.price_amount);
    if (planAmount <= 0) throw unprocessable("PLAN_FREE", "This plan is free: no payment is needed.");

    const interval = plan.billing_interval;
    const isYear = interval === "year";
    const lines: PriceLine[] = [{ type: "plan", refId: plan.id, name: plan.name, quantity: 1, unit: planAmount, amount: planAmount }];

    const wanted = [...new Set([...input.modules, ...input.addons.map((a) => a.extraId), ...input.fees])];
    if (wanted.length !== input.modules.length + input.addons.length + input.fees.length) throw unprocessable("DUPLICATE_LINE", "An item is listed twice in the cart.");
    const extras = wanted.length
      ? ((await m.query(`SELECT * FROM extras WHERE id = ANY($1::uuid[])`, [wanted])) as ExtraRow[])
      : [];
    const pes = wanted.length
      ? ((await m.query(`SELECT * FROM plan_extras WHERE product_code = $1 AND plan_family_code = $2 AND extra_id = ANY($3::uuid[])`, [plan.product_code, plan.plan_family_code, wanted])) as PlanExtraRow[])
      : [];
    const get = (id: string, kind: ExtraRow["kind"]) => {
      const e = extras.find((x) => x.id === id);
      if (!e || e.status !== "active" || e.product_code !== plan.product_code || e.kind !== kind) throw unprocessable("EXTRA_NOT_AVAILABLE", "An item in your cart is no longer available.");
      return e;
    };
    const priceOf = (e: ExtraRow, pe: PlanExtraRow) => {
      const v = isYear ? (pe.price_yearly ?? e.price_yearly) : (pe.price_monthly ?? e.price_monthly);
      if (v === null || v === undefined) throw unprocessable("EXTRA_NOT_AVAILABLE_INTERVAL", `${e.name} is not sold for this billing period.`);
      return toFils(v);
    };

    const extrasOut: ResolvedItem["extras"] = [];
    const includedFeatures: Record<string, unknown> = { ...plan.features };
    // Modules the plan includes for free unlock their features too (the plan's own setting for them, else the module's).
    const included = (await m.query(
      `SELECT pe.features, e.unlocks FROM plan_extras pe JOIN extras e ON e.id = pe.extra_id
        WHERE pe.product_code = $1 AND pe.plan_family_code = $2 AND pe.availability = 'included' AND e.status = 'active' AND e.kind = 'module'
        ORDER BY e.sort_order, e.created_at`, [plan.product_code, plan.plan_family_code])) as { features: Record<string, unknown> | null; unlocks: Record<string, unknown> }[];
    for (const r of included) Object.assign(includedFeatures, r.features ?? r.unlocks);
    for (const id of input.modules) {
      const e = get(id, "module");
      const pe = pes.find((x) => x.extra_id === id);
      if (!pe) throw unprocessable("MODULE_NOT_AVAILABLE", `${e.name} is not available on this plan.`);
      if (pe.availability === "included") throw unprocessable("MODULE_INCLUDED", `${e.name} is already included in this plan.`);
      const unit = priceOf(e, pe);
      lines.push({ type: "module", refId: e.id, name: e.name, quantity: 1, unit, amount: unit });
      extrasOut.push({ extraId: e.id, kind: "module", quantity: 1, unitPrice: fromFils(unit) });
      Object.assign(includedFeatures, pe.features ?? e.unlocks);
    }
    for (const a of input.addons) {
      const e = get(a.extraId, "addon");
      const pe = pes.find((x) => x.extra_id === a.extraId);
      if (!pe || pe.availability !== "paid") throw unprocessable("ADDON_NOT_AVAILABLE", `${e.name} is not available on this plan.`);
      if (e.max_quantity !== null && a.quantity > e.max_quantity) throw unprocessable("ADDON_QUANTITY", `You can add at most ${e.max_quantity} × ${e.name}.`);
      const unit = priceOf(e, pe);
      lines.push({ type: "addon", refId: e.id, name: e.name, quantity: a.quantity, unit, amount: unit * a.quantity });
      extrasOut.push({ extraId: e.id, kind: "addon", quantity: a.quantity, unitPrice: fromFils(unit) });
    }
    for (const id of input.fees) {
      const e = get(id, "one_time_fee");
      const unit = toFils(e.price_monthly);
      lines.push({ type: "fee", refId: e.id, name: e.name, quantity: 1, unit, amount: unit });
    }

    return {
      cart: { productCode: plan.product_code, planId: plan.id, interval, lines },
      plan, recurring: lines.filter((l) => l.type !== "fee"), extras: extrasOut, includedFeatures,
    };
  }

  async plan(m: EntityManager | DataSource, id: string): Promise<PlanRow> {
    const [p] = (await m.query(`SELECT * FROM plans WHERE id = $1`, [id])) as PlanRow[];
    if (!p) throw notFound("Plan not found");
    return p;
  }
}
