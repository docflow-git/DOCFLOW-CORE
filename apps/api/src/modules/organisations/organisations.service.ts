import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, UnprocessableEntityException } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { notAnOwner } from "../../common/guards/owner.guard";
import organisationConfig from "../../config/organisation.config";
import { accessEndsAt, accessStatus } from "../access/access-status";
import { OrganisationAccessService, type OwnedOrganisation } from "../access/organisation-access.service";
import type { AuthUser } from "../auth/auth.types";
import { UsersService } from "../users/users.service";
import type { CreateOrganisationDto, OrganisationView } from "./organisations.dto";
import { startProduct, type StartedProduct } from "./product-start";
import { transactionHistory } from "./transaction-history";

const COLUMNS = `id, public_code AS "publicCode", name, billing_email AS "billingEmail", status, created_at AS "createdAt"`;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{16,128}$/;

export type CreatedOrganisation = OrganisationView & {
  /** LEGACY: only when the request named a product (old KYB clients). The subscription started for it. */
  subscription?: StartedProduct;
};

@Injectable()
export class OrganisationsService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly users: UsersService,
    @Inject(organisationConfig.KEY) private readonly cfg: ConfigType<typeof organisationConfig>,
    private readonly access: OrganisationAccessService,
  ) {}

  /** The signed-in customer's own (not closed) organisations, oldest first. */
  async listMine(auth: AuthUser): Promise<OrganisationView[]> {
    const profile = await this.profileOf(auth);
    return this.ds.query(`SELECT ${COLUMNS} FROM organisations WHERE owner_user_id = $1 AND status <> 'closed' ORDER BY created_at ASC`, [profile.id]);
  }

  /**
   * GET /v1/me/organisations?product=kyb: every organisation the caller owns, with each product's status, and which one is the default.
   * With ?role=owner,admin,member (My DocFlow): the organisations where the caller is an active member with one of those roles,
   * each with `role`. Products (KYB, Workspace) call it without `role` and get exactly the owned list, as before.
   */
  async listMineWithProducts(auth: AuthUser, product?: string, roles?: ("owner" | "admin" | "member")[]): Promise<(OwnedOrganisation & { isDefault: boolean; role?: string })[]> {
    const profile = await this.profileOf(auth);
    const orgs = roles?.length ? await this.access.listByMembership(profile.id, roles, product) : await this.access.listOwned(profile.id, product);
    return orgs.map((o) => ({ ...o, isDefault: o.id === profile.defaultOrganisationId }));
  }

  /**
   * Creates an organisation owned by the caller. Organisations are shared across products: creating one starts no product.
   *  - A user may own at most `ORG_LIMIT_PER_USER` (default 5) across all products: the next one gets 409 ORG_LIMIT_REACHED.
   *  - Names are unique per owner (not closed organisations): 409 ORG_NAME_TAKEN.
   *  - With an Idempotency-Key header, the same user + key returns the organisation the first request created (no duplicate);
   *    the same key with a different name is 422 IDEMPOTENCY_KEY_REUSED.
   * Everything runs in one transaction under a per-user advisory lock, so parallel requests cannot pass the limit or the key check.
   */
  async create(auth: AuthUser, dto: CreateOrganisationDto, rawKey?: string): Promise<CreatedOrganisation> {
    const profile = await this.profileOf(auth);
    const limit = this.cfg.limitPerUser;
    const key = this.idempotencyKey(rawKey);
    // LEGACY (remove once KYB calls POST /v1/organisations/:id/products/:product/start itself): old KYB clients name the
    // product here (or are a product's login client), and expect onboarding to give them the trial. The product is started
    // in the same transaction, so the organisation never exists without it.
    const legacyProduct = await this.legacyProductFor(dto.product, auth);

    try {
      return await this.ds.transaction(async (m) => {
        await m.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [`org-create:${profile.id}`]);

        if (key) {
          const [existing] = await m.query(
            `SELECT ${COLUMNS} FROM organisations WHERE owner_user_id = $1 AND creation_idempotency_key = $2`,
            [profile.id, key],
          );
          if (existing) {
            if (existing.name.trim().toLowerCase() !== dto.name.trim().toLowerCase()) {
              throw new UnprocessableEntityException({ message: "This Idempotency-Key was already used with a different request", code: "IDEMPOTENCY_KEY_REUSED" });
            }
            return existing as OrganisationView;
          }
        }

        const [{ count }] = await m.query(`SELECT count(*)::int AS count FROM organisations WHERE owner_user_id = $1 AND status <> 'closed'`, [profile.id]);
        if (count >= limit) {
          throw new ConflictException({
            message: `You can own at most ${limit} organisations. Close one before creating another.`,
            code: "ORG_LIMIT_REACHED",
            limit,
          });
        }

        const [org] = await m.query(
          `INSERT INTO organisations (name, owner_user_id, billing_email, signup_source, creation_idempotency_key) VALUES ($1,$2,$3,'self',$4) RETURNING ${COLUMNS}`,
          [dto.name, profile.id, dto.billingEmail ?? profile.email, key],
        );
        await m.query(
          `INSERT INTO organisation_owner_history (org_id, from_user_id, to_user_id, changed_by, reason) VALUES ($1,NULL,$2,$2,'created')`,
          [org.id, profile.id],
        );
        // The owner's member row is created by the database (trigger trg_org_owner_member, audit C1). It has no products yet:
        // the owner gets each one, with member.added, when its subscription goes live (startProduct / Stripe).
        await m.query(
          `INSERT INTO audit_log (actor_type, actor_id, actor_email, org_id, action, target_type, target_id, changes, metadata)
           VALUES ('user', $1, $2, $3::uuid, 'organisation.created', 'organisation', $4::text, $5::jsonb, $6::jsonb)`,
          // org_id is a uuid column and target_id a text column, so they must be two parameters with explicit types.
          [profile.id, profile.email, org.id, org.id, JSON.stringify({ name: [null, dto.name] }), JSON.stringify(legacyProduct ? { legacyProduct } : {})],
        );

        if (!legacyProduct) return org as OrganisationView;
        // LEGACY: see above.
        const subscription = await startProduct(m, { orgId: org.id, product: legacyProduct, userId: profile.id, userEmail: profile.email });
        return { ...(org as OrganisationView), subscription };
      });
    } catch (e) {
      const err = e as { code?: string; constraint?: string };
      if (err.code === "23505" && (!err.constraint || err.constraint === "uq_org_owner_name")) {
        throw new ConflictException({ message: "You already have an organisation with this name", code: "ORG_NAME_TAKEN" });
      }
      throw e;
    }
  }

  /**
   * POST /v1/organisations/:id/products/:product/start (owner only). Starts the product's trial, or a pending subscription
   * when the plan has no trial. A live subscription to the product is returned as it is, so the call is idempotent.
   */
  async start(auth: AuthUser, orgId: string, product: string): Promise<StartedProduct> {
    const profile = await this.profileOf(auth);
    return this.ds.transaction(async (m) => {
      const [org] = await m.query(`SELECT owner_user_id, status FROM organisations WHERE id = $1 FOR UPDATE`, [orgId]);
      if (!org || org.owner_user_id !== profile.id) throw notAnOwner();
      if (org.status !== "active") throw new UnprocessableEntityException({ message: "This organisation is not active", code: "ORG_NOT_ACTIVE" });
      return startProduct(m, { orgId, product, userId: profile.id, userEmail: profile.email });
    });
  }

  /** PATCH /v1/me/default-organisation: an organisation the caller owns and that is not closed, or null to clear it. */
  async setDefault(auth: AuthUser, orgId: string | null): Promise<{ defaultOrganisationId: string | null }> {
    const profile = await this.profileOf(auth);
    if (orgId) {
      const [org] = await this.ds.query(`SELECT owner_user_id, status FROM organisations WHERE id = $1`, [orgId]);
      if (!org || org.owner_user_id !== profile.id) throw notAnOwner();
      if (org.status === "closed") throw new UnprocessableEntityException({ message: "A closed organisation cannot be the default", code: "ORG_CLOSED" });
    }
    await this.ds.query(`UPDATE users SET default_organisation_id = $2 WHERE id = $1`, [profile.id, orgId]);
    return { defaultOrganisationId: orgId };
  }

  /** GET /v1/organisations/:id/subscriptions (owner only: OwnerGuard). Every real subscription of the organisation, newest first (abandoned checkouts are left out). */
  async subscriptions(orgId: string) {
    const rows: Record<string, any>[] = await this.ds.query( // eslint-disable-line @typescript-eslint/no-explicit-any
      `SELECT s.id, s.product_code AS "productCode", pr.name AS "productName", pr.app_url AS "productUrl",
              s.plan_id AS "planId", p.name AS "planName", p.seats_included AS "maxUsers",
              s.status, s.trial_end AS "trialEnd", s.current_period_end AS "currentPeriodEnd", s.cancel_at_period_end AS "cancelAtPeriodEnd",
              s.price_amount AS "priceAmount", s.currency, s.billing_interval AS "billingInterval", s.interval_count AS "intervalCount",
              s.created_at AS "createdAt",
              (SELECT pf.status FROM proformas pf JOIN order_items oi ON oi.order_id = pf.order_id     -- an unpaid bank transfer for this subscription
                WHERE oi.subscription_id = s.id AND pf.kind = 'order' AND pf.status IN ('open','receipt_submitted','awaiting_second_approval','rejected')
                ORDER BY pf.created_at DESC LIMIT 1) AS "bankTransferStatus"
         FROM subscriptions s JOIN plans p ON p.id = s.plan_id JOIN products pr ON pr.code = s.product_code
        WHERE s.org_id = $1
          AND s.status <> 'incomplete_expired'                       -- an abandoned checkout is not a subscription
          AND (s.status <> 'incomplete' OR EXISTS (                   -- an unpaid attempt shows only while its order is still open
                SELECT 1 FROM order_items oi JOIN orders o ON o.id = oi.order_id
                 WHERE oi.subscription_id = s.id AND o.status IN ('pending_payment','awaiting_transfer','partially_paid')))
        ORDER BY s.created_at DESC, s.id`,
      [orgId],
    );
    return rows.map((r) => ({ ...r, accessStatus: accessStatus(r.status, r.trialEnd), endsAt: accessEndsAt(r.status, r.trialEnd, r.currentPeriodEnd) }));
  }

  /** GET /v1/organisations/:id/transactions (owner only: OwnerGuard). Paid and refunded transactions plus unpaid bank transfers, paged in one query. */
  transactions(orgId: string, query: unknown) {
    return transactionHistory(this.ds, orgId, query);
  }

  /** GET /v1/organisations/:id/invoices (owner only: OwnerGuard). Paid and refunded invoices only. Void and unpaid attempts stay in Admin. */
  invoices(orgId: string) {
    return this.ds.query(
      `SELECT id, invoice_number AS "invoiceNumber", product_code AS "productCode", plan_name AS "planName", status, currency,
              amount_due AS "amountDue", amount_paid AS "amountPaid", tax_amount AS "taxAmount",
              period_start AS "periodStart", period_end AS "periodEnd", issued_at AS "issuedAt", paid_at AS "paidAt",
              hosted_invoice_url AS "hostedInvoiceUrl", invoice_pdf_url AS "invoicePdfUrl", receipt_url AS "receiptUrl",
              payment_method AS "paymentMethod", proforma_id AS "proformaId"
         FROM transactions WHERE org_id = $1 AND status IN ('paid', 'refunded')
        ORDER BY issued_at DESC, id
        LIMIT 200`,
      [orgId],
    );
  }

  private idempotencyKey(raw: string | undefined): string | null {
    if (raw === undefined || raw === "") return null;
    if (!IDEMPOTENCY_KEY.test(raw)) throw new BadRequestException("Idempotency-Key must be 16-128 letters, digits, - or _ (for example a UUID)");
    return raw;
  }

  /**
   * LEGACY. The product an old client means to start with the organisation, or null (the normal case now).
   *  - `product` in the body: started (403 PRODUCT_MISMATCH when the caller is another product's client)
   *  - no `product`, but the caller is ONE product's login client (token azp = keycloak_client_id or api_client_id): that product
   *  - otherwise (the store, My Dashboard, a client shared by several products): null
   * An unknown or retired product named in the body is 422 UNKNOWN_PRODUCT, as before.
   */
  private async legacyProductFor(requested: string | undefined, auth: AuthUser): Promise<string | null> {
    const own: { code: string; status: string }[] = auth.azp
      ? await this.ds.query(`SELECT code, status FROM products WHERE keycloak_client_id = $1 OR api_client_id = $1`, [auth.azp])
      : [];

    let product: { code: string; status: string } | undefined;
    if (requested) {
      if (own.length) {
        product = own.find((p) => p.code === requested);
        if (!product) throw new ForbiddenException({ message: "You can only create organisations for the product you are using", code: "PRODUCT_MISMATCH" });
      } else {
        [product] = await this.ds.query(`SELECT code, status FROM products WHERE code = $1`, [requested]);
      }
    } else {
      if (own.length !== 1) return null;
      product = own[0];
    }

    if (!product || product.status === "retired") {
      throw new UnprocessableEntityException({ message: `Unknown product "${requested ?? product?.code}"`, code: "UNKNOWN_PRODUCT" });
    }
    return product.code;
  }

  private async profileOf(auth: AuthUser) {
    const profile = await this.users.syncFromToken(auth);
    if (!profile) throw new ForbiddenException("Only customer accounts can manage organisations");
    return profile;
  }
}
