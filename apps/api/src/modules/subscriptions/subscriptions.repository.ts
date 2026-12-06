import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import type { SubscriptionFilter } from "./subscriptions.dto";
import { Subscription } from "./subscription.entity";

/** One subscription joined with the names an admin needs to read it. */
export interface SubscriptionRow extends Subscription {
  orgName: string;
  orgCode: string;
  productName: string | null;
  planCode: string;
  planName: string;
}

const SELECT = `
  s.id, s.status, s.quantity, s.features,
  s.org_id AS "orgId", s.product_code AS "productCode", s.plan_id AS "planId",
  s.price_amount AS "priceAmount", s.currency, s.billing_interval AS "billingInterval",
  s.interval_count AS "intervalCount", s.vat_inclusive AS "vatInclusive",
  s.trial_start AS "trialStart", s.trial_end AS "trialEnd",
  s.current_period_start AS "currentPeriodStart", s.current_period_end AS "currentPeriodEnd",
  s.cancel_at_period_end AS "cancelAtPeriodEnd", s.canceled_at AS "canceledAt", s.ended_at AS "endedAt", s.grace_until AS "graceUntil",
  s.stripe_subscription_id AS "stripeSubscriptionId", s.stripe_price_id AS "stripePriceId",
  s.created_by AS "createdBy", s.version, s.created_at AS "createdAt", s.updated_at AS "updatedAt",
  o.name AS "orgName", o.public_code AS "orgCode",
  pr.name AS "productName", p.code AS "planCode", p.name AS "planName"`;

const FROM = `
  FROM subscriptions s
  JOIN organisations o ON o.id = s.org_id
  JOIN plans p ON p.id = s.plan_id
  LEFT JOIN products pr ON pr.code = s.product_code`;

/** WHERE clause + parameters for a filter. Every value is a bound parameter; the search text is escaped so it is never a pattern. */
export function buildWhere(f: SubscriptionFilter): { sql: string; params: unknown[] } {
  const where: string[] = [];
  const params: unknown[] = [];
  const bind = (v: unknown) => `$${params.push(v)}`;

  if (f.status?.length) where.push(`s.status = ANY(${bind(f.status)}::text[])`);
  if (f.productCode) where.push(`s.product_code = ${bind(f.productCode)}`);
  if (f.orgId) where.push(`s.org_id = ${bind(f.orgId)}::uuid`);
  if (f.q) {
    const like = bind(`%${f.q.replace(/[\\%_]/g, "\\$&")}%`);
    where.push(`(o.name ILIKE ${like} OR o.public_code ILIKE ${like} OR p.name ILIKE ${like} OR s.stripe_subscription_id ILIKE ${like})`);
  }
  return { sql: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

/** All database access for subscriptions. Plain reads: writes come from checkout and the Stripe webhook. */
@Injectable()
export class SubscriptionsRepository {
  constructor(@InjectRepository(Subscription) private readonly repo: Repository<Subscription>) {}

  async findPage(filter: SubscriptionFilter, limit: number, offset: number): Promise<{ rows: SubscriptionRow[]; total: number }> {
    const { sql: where, params } = buildWhere(filter);
    const [{ total }] = await this.repo.query(`SELECT count(*)::int AS total ${FROM} ${where}`, params);
    const rows: SubscriptionRow[] = await this.repo.query(
      `SELECT ${SELECT} ${FROM} ${where} ORDER BY s.created_at DESC, s.id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );
    return { rows, total };
  }

  async findById(id: string): Promise<SubscriptionRow | null> {
    const rows: SubscriptionRow[] = await this.repo.query(`SELECT ${SELECT} ${FROM} WHERE s.id = $1`, [id]);
    return rows[0] ?? null;
  }
}
