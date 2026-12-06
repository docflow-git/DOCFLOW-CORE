import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, In, Repository } from "typeorm";
import type { AuthUser } from "../auth/auth.types";
import { Product } from "./product.entity";
import type { CreateProductDto, UpdateProductDto } from "./products.dto";

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private readonly repo: Repository<Product>,
    private readonly ds: DataSource,
  ) {}

  list() {
    return this.repo.find({ order: { sortOrder: "ASC", name: "ASC" } });
  }

  /** Public catalogue: visible statuses only, safe fields only. */
  async listPublic() {
    const rows = await this.repo.find({
      where: { status: In(["active", "coming_soon"]) },
      order: { sortOrder: "ASC", name: "ASC" },
    });
    return rows.map((p) => ({
      code: p.code,
      name: p.name,
      tagline: p.tagline,
      category: p.category,
      iconUrl: p.iconUrl,
      appUrl: p.appUrl,
      status: p.status,
      defaultTrialDays: p.defaultTrialDays,
    }));
  }

  /**
   * Store page lookup: is there a free trial on this product?
   * A plan's own trial_days wins; a plan with NULL uses the product's default. The trial offered is the longest one
   * among the plans a visitor can actually buy (active + public). Retired and unknown products are "not found".
   */
  async getStoreProduct(code: string) {
    if (!/^[a-z][a-z0-9_]{1,30}$/.test(code)) throw new NotFoundException("Product not found");
    const p = await this.repo.findOne({ where: { code, status: In(["active", "coming_soon"]) } });
    if (!p) throw new NotFoundException("Product not found");

    const [row]: { days: number | null }[] = await this.ds.query(
      `SELECT max(COALESCE(trial_days, $2))::int AS days FROM plans WHERE product_code = $1 AND status = 'active' AND is_public`,
      [code, p.defaultTrialDays],
    );
    // No buyable plan yet: fall back to the product's default so a coming-soon product still answers.
    const days = row?.days ?? p.defaultTrialDays;
    return { code: p.code, name: p.name, tagline: p.tagline, freeTrial: { available: days > 0, days } };
  }

  async get(code: string) {
    const p = await this.repo.findOne({ where: { code } });
    if (!p) throw new NotFoundException("Product not found");
    return p;
  }

  async create(actor: AuthUser, dto: CreateProductDto) {
    if (await this.repo.existsBy({ code: dto.code })) {
      throw new ConflictException({ message: "A product with this code already exists", code: "PRODUCT_EXISTS" });
    }
    const created = await this.repo.save(this.repo.create({ ...dto, internalApiUrl: dto.internalApiUrl ?? null, iconUrl: dto.iconUrl ?? null }));
    await this.audit(actor, "product.created", created.code, { status: [null, created.status] }, { name: created.name });
    return this.get(created.code);
  }

  async update(actor: AuthUser, code: string, dto: UpdateProductDto) {
    const before = await this.get(code);
    const changes: Record<string, [unknown, unknown]> = {};
    for (const [k, v] of Object.entries(dto)) {
      const old = (before as unknown as Record<string, unknown>)[k];
      if (v !== undefined && v !== old) changes[k] = [old, v];
    }
    if (!Object.keys(changes).length) return before;
    await this.repo.update({ code }, { ...dto });
    await this.audit(actor, "product.updated", code, changes, { name: before.name });
    return this.get(code);
  }

  private audit(actor: AuthUser, action: string, targetId: string, changes: object, metadata: object) {
    return this.ds.query(
      `INSERT INTO audit_log (actor_type, actor_id, actor_email, action, target_type, target_id, changes, metadata)
       VALUES ('staff', $1, $2, $3, 'product', $4, $5::jsonb, $6::jsonb)`,
      [actor.id, actor.email ?? null, action, targetId, JSON.stringify(changes), JSON.stringify(metadata)],
    );
  }
}
