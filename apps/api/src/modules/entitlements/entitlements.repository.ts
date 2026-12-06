import { Injectable } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import type { SubscriptionStatus } from "../subscriptions/subscription.entity";

export interface EntitlementRow {
  status: SubscriptionStatus;
  quantity: number;
  features: Record<string, number | boolean>;
  trialEnd: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  planCode: string;
  planName: string;
}

/** Read-only lookups for entitlements. Nothing is written here. */
@Injectable()
export class EntitlementsRepository {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** The organisation's status, or null when there is no such organisation. */
  async organisationStatus(orgId: string): Promise<string | null> {
    const rows: { status: string }[] = await this.ds.query(`SELECT status FROM organisations WHERE id = $1`, [orgId]);
    return rows[0]?.status ?? null;
  }

  async productExists(code: string): Promise<boolean> {
    const rows = await this.ds.query(`SELECT 1 FROM products WHERE code = $1`, [code]);
    return rows.length > 0;
  }

  /** The organisation's current subscription to the product (at most one is live: a unique index guarantees it). */
  async currentSubscription(orgId: string, product: string): Promise<EntitlementRow | null> {
    const rows: EntitlementRow[] = await this.ds.query(
      `SELECT s.status, s.quantity, s.features, s.trial_end AS "trialEnd", s.current_period_end AS "currentPeriodEnd",
              s.cancel_at_period_end AS "cancelAtPeriodEnd", p.code AS "planCode", p.name AS "planName"
         FROM subscriptions s JOIN plans p ON p.id = s.plan_id
        WHERE s.org_id = $1 AND s.product_code = $2 AND s.status NOT IN ('canceled', 'incomplete_expired')
        ORDER BY s.created_at DESC LIMIT 1`,
      [orgId, product],
    );
    return rows[0] ?? null;
  }
}
