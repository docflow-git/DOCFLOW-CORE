import { Inject, Injectable, Optional } from "@nestjs/common";
import type { EntityManager } from "typeorm";
import { seatsUsed } from "../../members/member-store";
import { unprocessable } from "../billing-errors";

/**
 * Where record counts and stored bytes come from: the product apps own that data. Register a provider under this token to
 * feed live numbers; without one, records and storage are reported as `null` (unknown) and never block a change.
 */
export const PRODUCT_USAGE_SOURCE = Symbol("PRODUCT_USAGE_SOURCE");
export interface ProductUsageSource { usage(orgId: string, productCode: string): Promise<{ records?: number | null; storageBytes?: number | null }>; }

export const USAGE_KEYS = ["users", "records", "storageBytes"] as const;
export type UsageKey = (typeof USAGE_KEYS)[number];
export type Limits = Record<UsageKey, number | null>;
export interface UsageView { used: number | null; limit: number | null }

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

/**
 * Live usage against the limits a plan (plus its add-ons) gives.
 * Limits: `users` = plans.seats_included (or features.users); `records` and `storageBytes` = the numeric keys of the plan's
 * features. Each add-on adds `quantity × unlocks[key]` to the same key. A missing limit means unlimited.
 */
@Injectable()
export class UsageService {
  constructor(@Optional() @Inject(PRODUCT_USAGE_SOURCE) private readonly source?: ProductUsageSource) {}

  limitsFor(features: Record<string, unknown>, seatsIncluded: number | null, addons: { unlocks: Record<string, unknown>; quantity: number }[]): Limits {
    const base: Limits = { users: seatsIncluded ?? num(features.users), records: num(features.records), storageBytes: num(features.storageBytes) };
    for (const k of USAGE_KEYS) {
      if (base[k] === null) continue;
      for (const a of addons) base[k] = (base[k] as number) + (num(a.unlocks?.[k]) ?? 0) * a.quantity;
    }
    return base;
  }

  async current(m: EntityManager, orgId: string, productCode: string): Promise<Record<UsageKey, number | null>> {
    const users = await seatsUsed(m, orgId, productCode);
    let extra: { records?: number | null; storageBytes?: number | null } = {};
    try { extra = (await this.source?.usage(orgId, productCode)) ?? {}; } catch { extra = {}; }
    return { users, records: extra.records ?? null, storageBytes: extra.storageBytes ?? null };
  }

  async view(m: EntityManager, orgId: string, productCode: string, limits: Limits): Promise<Record<UsageKey, UsageView>> {
    const cur = await this.current(m, orgId, productCode);
    return Object.fromEntries(USAGE_KEYS.map((k) => [k, { used: cur[k], limit: limits[k] }])) as Record<UsageKey, UsageView>;
  }

  /** 422 USAGE_EXCEEDS_LIMIT when what the organisation uses today does not fit the lower limits. Unknown usage never blocks. */
  async assertFits(m: EntityManager, orgId: string, productCode: string, limits: Limits): Promise<void> {
    const cur = await this.current(m, orgId, productCode);
    for (const k of USAGE_KEYS) {
      const used = cur[k]; const limit = limits[k];
      if (used !== null && limit !== null && used > limit) {
        throw unprocessable("USAGE_EXCEEDS_LIMIT", `You currently use more ${k === "storageBytes" ? "storage" : k} than the lower plan allows (${used} of ${limit}). Reduce your usage first.`, { key: k, used, limit });
      }
    }
  }
}
