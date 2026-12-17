import { Injectable } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import type { SubscriptionStatus } from "../subscriptions/subscription.entity";
import { BEST_SUBSCRIPTION_ORDER } from "./access-status";

/** One organisation, its owner, and the subscription that counts for one product (null when the product was never started). */
export interface OrganisationAccessRow {
  orgId: string;
  orgStatus: "active" | "suspended" | "closed";
  ownerUserId: string;
  productExists: boolean;
  subscriptionId: string | null;
  status: SubscriptionStatus | null;
  trialEnd: Date | null;
  currentPeriodEnd: Date | null;
  features: Record<string, number | boolean> | null;
  planId: string | null;
  planCode: string | null;
  planName: string | null;
  /** plans.seats_included: NULL = unlimited. */
  maxUsers: number | null;
}

/** One product's best subscription of an organisation, as listed in an owner's organisations. */
export interface OwnedProductRow {
  code: string;
  name: string;
  status: SubscriptionStatus;
  trialEnd: string | null;
  currentPeriodEnd: string | null;
}

export interface OwnedOrganisationRow {
  id: string;
  publicCode: string;
  name: string;
  status: string;
  createdAt: Date;
  products: OwnedProductRow[];
}

/**
 * The single read used by everything that tells a product about an organisation: /v1/organisations/:id/access and
 * /v1/internal/entitlements share `find`; by-sub and /v1/me/organisations share `listOwned`. One SQL statement each, no N+1.
 */
@Injectable()
export class OrganisationAccessRepository {
  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  /** null when there is no organisation with this id. */
  async find(orgId: string, product: string): Promise<OrganisationAccessRow | null> {
    const rows: OrganisationAccessRow[] = await this.ds.query(
      `SELECT o.id AS "orgId", o.status AS "orgStatus", o.owner_user_id AS "ownerUserId",
              EXISTS (SELECT 1 FROM products pr WHERE pr.code = $2) AS "productExists",
              s.id AS "subscriptionId", s.status, s.trial_end AS "trialEnd", s.current_period_end AS "currentPeriodEnd", s.features,
              s.plan_id AS "planId", p.code AS "planCode", p.name AS "planName", p.seats_included AS "maxUsers"
         FROM organisations o
         LEFT JOIN LATERAL (
              SELECT s.id, s.status, s.trial_end, s.current_period_end, s.features, s.plan_id
                FROM subscriptions s
               WHERE s.org_id = o.id AND s.product_code = $2
               ORDER BY ${BEST_SUBSCRIPTION_ORDER}
               LIMIT 1) s ON true
         LEFT JOIN plans p ON p.id = s.plan_id
        WHERE o.id = $1`,
      [orgId, product],
    );
    return rows[0] ?? null;
  }

  /** Every organisation the user owns (not closed), oldest first, each with its best subscription per product. */
  async listOwned(userId: string): Promise<OwnedOrganisationRow[]> {
    return this.ds.query(
      `SELECT ${ORG_WITH_PRODUCTS}
         FROM organisations o
        WHERE o.owner_user_id = $1 AND o.status <> 'closed'
        ORDER BY o.created_at, o.id`,
      [userId],
    );
  }

  /**
   * Every organisation (not closed) where the user is an ACTIVE member with one of `roles`, oldest first, with their role.
   * With `product`, only memberships that include that product.
   */
  async listByMembership(userId: string, roles: string[], product?: string): Promise<(OwnedOrganisationRow & { role: string })[]> {
    return this.ds.query(
      `SELECT ${ORG_WITH_PRODUCTS}, m.role
         FROM organisations o
         JOIN organisation_members m ON m.org_id = o.id AND m.user_id = $1 AND m.status = 'active' AND m.role = ANY($2::text[])
        WHERE o.status <> 'closed' AND ($3::text IS NULL OR $3 = ANY(m.products))
        ORDER BY o.created_at, o.id`,
      [userId, roles, product ?? null],
    );
  }
}

/** An organisation's columns and its best subscription per product (alias o). */
const ORG_WITH_PRODUCTS = `
  o.id, o.public_code AS "publicCode", o.name, o.status, o.created_at AS "createdAt",
  COALESCE((
    SELECT json_agg(json_build_object('code', b.product_code, 'name', pr.name, 'status', b.status,
                                      'trialEnd', b.trial_end, 'currentPeriodEnd', b.current_period_end)
                    ORDER BY b.product_code)
      FROM (SELECT DISTINCT ON (s.product_code) s.product_code, s.status, s.trial_end, s.current_period_end
              FROM subscriptions s
             WHERE s.org_id = o.id
             ORDER BY s.product_code, ${BEST_SUBSCRIPTION_ORDER}) b
      JOIN products pr ON pr.code = b.product_code), '[]'::json) AS products`;
