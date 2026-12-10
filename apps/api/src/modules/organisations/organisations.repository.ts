import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import type { OrganisationFilter } from "./organisations.dto";
import { Organisation } from "./organisation.entity";

/** One organisation with its owner and subscription counts. */
export interface OrganisationRow extends Organisation {
  ownerEmail: string;
  ownerName: string | null;
  subscriptionsTotal: number;
  subscriptionsActive: number;
  /** Products the organisation currently has (any subscription not canceled or expired). */
  products: { code: string; name: string; status: string }[];
  /** The product of the earliest subscription (organisations are shared: this is history, not ownership). */
  firstProduct: { code: string; name: string } | null;
  /** Every product the organisation has a subscription to, in any status (what the admin product filter matches). */
  productCodes: string[];
}

const SELECT = `
  o.id, o.public_code AS "publicCode", o.name, o.legal_name AS "legalName", o.industry, o.website, o.country, o.phone,
  o.trn, o.trn_verified AS "trnVerified", o.owner_user_id AS "ownerUserId", o.billing_email AS "billingEmail",
  o.stripe_customer_id AS "stripeCustomerId", o.signup_source AS "signupSource", o.status,
  o.suspended_reason AS "suspendedReason", o.suspended_at AS "suspendedAt", o.created_at AS "createdAt", o.updated_at AS "updatedAt",
  u.email AS "ownerEmail", nullif(btrim(concat_ws(' ', u.first_name, u.last_name)), '') AS "ownerName",
  (SELECT count(*)::int FROM subscriptions s WHERE s.org_id = o.id AND s.status NOT IN ('canceled','incomplete_expired')) AS "subscriptionsTotal",
  (SELECT count(*)::int FROM subscriptions s WHERE s.org_id = o.id AND s.status IN ('active','trialing','past_due')) AS "subscriptionsActive",
  COALESCE((SELECT json_agg(json_build_object('code', s.product_code, 'name', COALESCE(pr.name, s.product_code), 'status', s.status) ORDER BY s.product_code)
              FROM subscriptions s LEFT JOIN products pr ON pr.code = s.product_code
             WHERE s.org_id = o.id AND s.status NOT IN ('canceled','incomplete_expired')), '[]'::json) AS "products",
  (SELECT json_build_object('code', s.product_code, 'name', COALESCE(pr.name, s.product_code))
     FROM subscriptions s LEFT JOIN products pr ON pr.code = s.product_code
    WHERE s.org_id = o.id ORDER BY s.created_at, s.id LIMIT 1) AS "firstProduct",
  COALESCE((SELECT array_agg(DISTINCT s.product_code ORDER BY s.product_code) FROM subscriptions s WHERE s.org_id = o.id), '{}') AS "productCodes"`;

const FROM = `FROM organisations o JOIN users u ON u.id = o.owner_user_id`;

/** WHERE clause + parameters. Every value is bound; the search text is escaped so it is never a pattern. */
export function buildWhere(f: OrganisationFilter): { sql: string; params: unknown[] } {
  const where: string[] = [];
  const params: unknown[] = [];
  const bind = (v: unknown) => `$${params.push(v)}`;
  if (f.status?.length) where.push(`o.status = ANY(${bind(f.status)}::text[])`);
  if (f.productCode) {
    // Any status: an organisation whose trial expired or whose subscription ended still shows under the product.
    where.push(`EXISTS (SELECT 1 FROM subscriptions s WHERE s.org_id = o.id AND s.product_code = ${bind(f.productCode)})`);
  }
  if (f.q) {
    const like = bind(`%${f.q.replace(/[\\%_]/g, "\\$&")}%`);
    where.push(`(o.name ILIKE ${like} OR o.public_code ILIKE ${like} OR o.billing_email::text ILIKE ${like} OR u.email::text ILIKE ${like})`);
  }
  return { sql: where.length ? `WHERE ${where.join(" AND ")}` : "", params };
}

/** Read access to organisations for the admin API. Customers create theirs through OrganisationsService. */
@Injectable()
export class OrganisationsRepository {
  constructor(@InjectRepository(Organisation) private readonly repo: Repository<Organisation>) {}

  async findPage(filter: OrganisationFilter, limit: number, offset: number): Promise<{ rows: OrganisationRow[]; total: number }> {
    const { sql: where, params } = buildWhere(filter);
    const [{ total }] = await this.repo.query(`SELECT count(*)::int AS total ${FROM} ${where}`, params);
    const rows: OrganisationRow[] = await this.repo.query(
      `SELECT ${SELECT} ${FROM} ${where} ORDER BY o.created_at DESC, o.id LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, limit, offset],
    );
    return { rows, total };
  }

  async findById(id: string): Promise<OrganisationRow | null> {
    const rows: OrganisationRow[] = await this.repo.query(`SELECT ${SELECT} ${FROM} WHERE o.id = $1`, [id]);
    return rows[0] ?? null;
  }
}
