import { BadRequestException, Controller, Get, NotFoundException, Param, ParseUUIDPipe, Query } from "@nestjs/common";
import { DataSource } from "typeorm";
import { Pagination, type PaginationQuery } from "../../common/decorators/pagination.decorator";

export interface AdminUserRow {
  id: string;
  email: string;
  name: string | null;
  status: string;
  emailVerified: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  organisations: { publicCode: string; name: string }[];
}

/** One organisation a customer belongs to, with their membership (GET /v1/admin/users/:id). */
export interface AdminUserMembership {
  organisation: { id: string; publicCode: string; name: string; status: string };
  role: "owner" | "admin" | "member";
  status: "active" | "deactivated" | "removed";
  products: string[];
  joinedAt: string;
  removedAt: string | null;
}

/** /v1/admin/users: customers, newest first. docflow-admin tokens only (platform_admin or support). */
@Controller({ path: "admin/users", version: "1" })
export class AdminUsersController {
  constructor(private readonly ds: DataSource) {}

  @Get()
  async list(@Pagination({ defaultLimit: 20, maxLimit: 100 }) p: PaginationQuery, @Query("q") q?: string) {
    const term = q?.trim() ?? "";
    if (term.length > 100) throw new BadRequestException("q: at most 100 characters");
    const like = term ? `%${term.replace(/[\\%_]/g, "\\$&")}%` : null; // user input is never a pattern

    const where = `($1::text IS NULL OR u.email ILIKE $1 OR concat_ws(' ', u.first_name, u.last_name) ILIKE $1)`;
    const [{ total }] = await this.ds.query(`SELECT count(*)::int AS total FROM users u WHERE ${where}`, [like]);
    const items: AdminUserRow[] = await this.ds.query(
      `SELECT u.id, u.email,
              NULLIF(btrim(concat_ws(' ', u.first_name, u.last_name)), '') AS name,
              u.status, u.email_verified AS "emailVerified",
              u.last_login_at AS "lastLoginAt", u.created_at AS "createdAt",
              COALESCE((SELECT json_agg(json_build_object('publicCode', o.public_code, 'name', o.name) ORDER BY o.created_at)
                        FROM organisations o WHERE o.owner_user_id = u.id AND o.status <> 'closed'), '[]'::json) AS organisations
         FROM users u
        WHERE ${where}
        ORDER BY u.created_at DESC, u.id
        LIMIT $2 OFFSET $3`,
      [like, p.limit, p.offset],
    );
    return { items, page: p.page, limit: p.limit, total, totalPages: Math.max(1, Math.ceil(total / p.limit)) };
  }

  /** GET /v1/admin/users/:id: one customer and every organisation they belong to (any role or status), newest first. */
  @Get(":id")
  async get(@Param("id", new ParseUUIDPipe()) id: string) {
    const [user]: AdminUserRow[] = await this.ds.query(
      `SELECT u.id, u.email, NULLIF(btrim(concat_ws(' ', u.first_name, u.last_name)), '') AS name,
              u.status, u.email_verified AS "emailVerified", u.last_login_at AS "lastLoginAt", u.created_at AS "createdAt"
         FROM users u WHERE u.id = $1`,
      [id],
    );
    if (!user) throw new NotFoundException("User not found");
    const memberships: AdminUserMembership[] = await this.ds.query(
      `SELECT json_build_object('id', o.id, 'publicCode', o.public_code, 'name', o.name, 'status', o.status) AS organisation,
              m.role, m.status, m.products, m.joined_at AS "joinedAt", m.removed_at AS "removedAt"
         FROM organisation_members m JOIN organisations o ON o.id = m.org_id
        WHERE m.user_id = $1
        ORDER BY (m.status = 'removed'), CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, m.joined_at DESC`,
      [id],
    );
    return { ...user, memberships };
  }
}
