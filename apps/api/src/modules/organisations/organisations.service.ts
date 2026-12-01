import { ConflictException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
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
          `INSERT INTO organisations (name, owner_user_id, billing_email, signup_source) VALUES ($1,$2,$3,'self') RETURNING ${COLUMNS}`,
          [dto.name, profile.id, dto.billingEmail ?? profile.email],
        );
        await m.query(
          `INSERT INTO organisation_owner_history (org_id, from_user_id, to_user_id, changed_by, reason) VALUES ($1,NULL,$2,$2,'created')`,
          [org.id, profile.id],
        );
        await m.query(
          `INSERT INTO audit_log (actor_type, actor_id, actor_email, org_id, action, target_type, target_id, changes, metadata)
           VALUES ('user', $1, $2, $3::uuid, 'organisation.created', 'organisation', $4::text, $5::jsonb, '{}'::jsonb)`,
          // org_id is a uuid column and target_id a text column, so they must be two parameters with explicit types.
          [profile.id, profile.email, org.id, org.id, JSON.stringify({ name: [null, dto.name] })],
        );
        return org as OrganisationView;
      });
    } catch (e) {
      if ((e as { code?: string }).code === "23505") {
        throw new ConflictException({ message: "You already have an organisation with this name", code: "ORG_NAME_TAKEN" });
      }
      throw e;
    }
  }

  private async profileOf(auth: AuthUser) {
    const profile = await this.users.syncFromToken(auth);
    if (!profile) throw new ForbiddenException("Only customer accounts can manage organisations");
    return profile;
  }
}
