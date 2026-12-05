import { ConflictException, ForbiddenException, Inject, Injectable, UnprocessableEntityException } from "@nestjs/common";
import type { ConfigType } from "@nestjs/config";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import organisationConfig from "../../config/organisation.config";
import type { AuthUser } from "../auth/auth.types";
import { UsersService } from "../users/users.service";
import type { CreateOrganisationDto, OrganisationView } from "./organisations.dto";

const COLUMNS = `id, public_code AS "publicCode", name, billing_email AS "billingEmail", status, created_at AS "createdAt"`;

@Injectable()
export class OrganisationsService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    private readonly users: UsersService,
    @Inject(organisationConfig.KEY) private readonly cfg: ConfigType<typeof organisationConfig>,
  ) {}

  /** The signed-in customer's own (not closed) organisations, oldest first. */
  async listMine(auth: AuthUser): Promise<OrganisationView[]> {
    const profile = await this.profileOf(auth);
    return this.ds.query(`SELECT ${COLUMNS} FROM organisations WHERE owner_user_id = $1 AND status <> 'closed' ORDER BY created_at ASC`, [profile.id]);
  }

  /**
   * Creates an organisation owned by the caller. A user may own at most `ORG_LIMIT_PER_USER` (default 5): the 6th gets 409.
   * The count and the insert run in one transaction under a per-user advisory lock, so two parallel requests cannot both slip under the limit.
   * Every organisation gets its own subscriptions and its own Stripe customer later; nothing is shared between organisations.
   */
  async create(auth: AuthUser, dto: CreateOrganisationDto): Promise<OrganisationView> {
    const profile = await this.profileOf(auth);
    const limit = this.cfg.limitPerUser;
    const product = await this.productFor(dto.product, auth);

    try {
      return await this.ds.transaction(async (m) => {
        await m.query(`SELECT pg_advisory_xact_lock(hashtextextended($1, 0))`, [`org-create:${profile.id}`]);

        const [{ count }] = await m.query(`SELECT count(*)::int AS count FROM organisations WHERE owner_user_id = $1 AND status <> 'closed'`, [profile.id]);
        if (count >= limit) {
          throw new ConflictException({
            message: `You can own at most ${limit} organisations. Close one before creating another.`,
            code: "ORG_LIMIT_REACHED",
            limit,
          });
        }

        const [org] = await m.query(
          `INSERT INTO organisations (name, owner_user_id, billing_email, signup_source, created_from_product) VALUES ($1,$2,$3,'self',$4) RETURNING ${COLUMNS}`,
          [dto.name, profile.id, dto.billingEmail ?? profile.email, product],
        );
        await m.query(
          `INSERT INTO organisation_owner_history (org_id, from_user_id, to_user_id, changed_by, reason) VALUES ($1,NULL,$2,$2,'created')`,
          [org.id, profile.id],
        );
        await m.query(
          `INSERT INTO audit_log (actor_type, actor_id, actor_email, org_id, action, target_type, target_id, changes, metadata)
           VALUES ('user', $1, $2, $3::uuid, 'organisation.created', 'organisation', $4::text, $5::jsonb, '{}'::jsonb)`,
          // org_id is a uuid column and target_id a text column, so they must be two parameters with explicit types.
          [profile.id, profile.email, org.id, org.id, JSON.stringify({ name: [null, dto.name], createdFromProduct: [null, product] })],
        );
        return org as OrganisationView;
      });
    } catch (e) {
      if ((e as { code?: string }).code === "23505") {
        throw new ConflictException({ message: "You already have an organisation with this name for this product", code: "ORG_NAME_TAKEN" });
      }
      throw e;
    }
  }

  /**
   * The product a new organisation belongs to. A caller that is a product (token `azp` = its keycloak_client_id or
   * api_client_id) creates for that product only; `product` in the body may repeat it but not change it (403).
   * Any other caller (e.g. the store) must send `product`. There is no default. Retired products take no new organisations.
   */
  private async productFor(requested: string | undefined, auth: AuthUser): Promise<string> {
    const own: { code: string; status: string }[] = auth.azp
      ? await this.ds.query(`SELECT code, status FROM products WHERE keycloak_client_id = $1 OR api_client_id = $1`, [auth.azp])
      : [];
    const required = () => new UnprocessableEntityException({ message: "Send the product this organisation is for", code: "PRODUCT_REQUIRED" });

    let product: { code: string; status: string } | undefined;
    if (own.length) {
      if (requested) {
        product = own.find((p) => p.code === requested);
        if (!product) throw new ForbiddenException({ message: "You can only create organisations for the product you are using", code: "PRODUCT_MISMATCH" });
      } else {
        // keycloak_client_id is not unique: a client shared by several products must say which one.
        if (own.length > 1) throw required();
        product = own[0];
      }
    } else {
      if (!requested) throw required();
      [product] = await this.ds.query(`SELECT code, status FROM products WHERE code = $1`, [requested]);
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
