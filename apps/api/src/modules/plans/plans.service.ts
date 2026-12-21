import { ConflictException, Injectable, NotFoundException, UnprocessableEntityException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Not, Repository } from "typeorm";
import type { AuthUser } from "../auth/auth.types";
import { Product } from "../products/product.entity";
import { Plan } from "./plan.entity";
import type { CreatePlanDto, UpdatePlanDto } from "./plans.dto";

const dec = (v: string | number) => Number(v).toFixed(2); // "499" -> "499.00"

/**
 * Plans live only in DocFlow; Stripe never stores them. Lifecycle: draft -> active -> archived, or draft -> discarded.
 * Editing the price of an active plan only affects NEW subscribers: a subscription copies the price when it is created.
 */
@Injectable()
export class PlansService {
  constructor(
    @InjectRepository(Plan) private readonly repo: Repository<Plan>,
    @InjectRepository(Product) private readonly products: Repository<Product>,
    private readonly ds: DataSource,
  ) {}

  list(productCode?: string) {
    return this.repo.find({
      where: { status: Not("discarded"), ...(productCode ? { productCode } : {}) },
      order: { productCode: "ASC", sortOrder: "ASC", createdAt: "ASC" },
    });
  }

  /** Store view: active + public plans of one product, without internal fields. */
  async listPublic(productCode: string) {
    const rows = await this.repo.find({
      where: { productCode, status: "active", isPublic: true },
      order: { sortOrder: "ASC", createdAt: "ASC" },
    });
    return rows.map((p) => ({
      id: p.id,
      code: p.code,
      name: p.name,
      description: p.description,
      priceAmount: p.priceAmount,
      currency: p.currency,
      billingInterval: p.billingInterval,
      intervalCount: p.intervalCount,
      vatInclusive: p.vatInclusive,
      trialDays: p.trialDays,
      features: p.features,
      maxUsers: p.maxUsers,
      planFamilyCode: p.planFamilyCode,
    }));
  }

  async get(id: string) {
    const p = await this.repo.findOne({ where: { id } });
    if (!p || p.status === "discarded") throw new NotFoundException("Plan not found");
    return p;
  }

  async create(actor: AuthUser, dto: CreatePlanDto) {
    const product = await this.products.findOne({ where: { code: dto.productCode } });
    if (!product) throw new UnprocessableEntityException("Unknown product");
    if (product.status === "retired") throw new UnprocessableEntityException("This product is retired: you cannot add plans to it");
    if (await this.repo.existsBy({ code: dto.code })) {
      throw new ConflictException({ message: "A plan with this code already exists", code: "PLAN_EXISTS" });
    }
    const planFamilyCode = dto.planFamilyCode ?? dto.code.replace(/_(monthly|yearly|annual|annually)$/, "");
    let created: Plan;
    try {
      created = await this.repo.save(this.repo.create({ ...dto, planFamilyCode, priceAmount: dec(dto.priceAmount), status: "draft", createdBy: actor.id }));
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new ConflictException({ message: "This plan already has a price for that billing period", code: "PLAN_PERIOD_EXISTS" });
      throw e;
    }
    await this.audit(actor, "plan.created", created.id, { status: [null, "draft"], priceAmount: [null, dec(dto.priceAmount)] }, { code: created.code, product: created.productCode });
    return this.get(created.id);
  }

  async update(actor: AuthUser, id: string, dto: UpdatePlanDto) {
    const before = await this.get(id);
    if (before.status === "archived") throw new ConflictException({ message: "Archived plans are read-only", code: "PLAN_ARCHIVED" });
    const next = { ...dto, ...(dto.priceAmount !== undefined && { priceAmount: dec(dto.priceAmount) }) };

    const changes: Record<string, [unknown, unknown]> = {};
    for (const [k, v] of Object.entries(next)) {
      const old = (before as unknown as Record<string, unknown>)[k];
      if (v !== undefined && JSON.stringify(v) !== JSON.stringify(old)) changes[k] = [old, v];
    }
    if (!Object.keys(changes).length) return before;

    try {
      await this.repo.update({ id }, next);
    } catch (e) {
      if ((e as { code?: string }).code === "23505") throw new ConflictException({ message: "This plan already has a price for that billing period", code: "PLAN_PERIOD_EXISTS" });
      throw e;
    }
    // Old and new price are kept in the audit trail (changes.priceAmount = [old, new]).
    const priceChanged = ["priceAmount", "currency", "billingInterval", "intervalCount", "vatInclusive"].some((f) => f in changes);
    await this.audit(actor, "plan.updated", id, changes, { code: before.code, ...(before.status === "active" && priceChanged && { appliesTo: "new subscribers only" }) });
    return this.get(id);
  }

  /** draft -> active. No Stripe call. Already active: returned unchanged. */
  async publish(actor: AuthUser, id: string) {
    const plan = await this.get(id);
    if (plan.status === "active") return plan;
    if (plan.status !== "draft") throw new ConflictException(`A ${plan.status} plan cannot be published`);
    const product = await this.productOf(plan);
    if (product.status === "retired") throw new UnprocessableEntityException("This product is retired: its plans cannot be published");
    if (Number(plan.priceAmount) < 0) throw new UnprocessableEntityException("Price cannot be negative");
    await this.repo.update({ id }, { status: "active" });
    await this.audit(actor, "plan.published", id, { status: ["draft", "active"] }, { code: plan.code, price: plan.priceAmount });
    return this.get(id);
  }

  /** active -> archived. Stops selling it; existing subscribers are not touched. */
  async archive(actor: AuthUser, id: string) {
    const plan = await this.get(id);
    if (plan.status === "archived") return plan;
    if (plan.status === "draft") throw new ConflictException("A draft cannot be archived: discard it, or publish it");
    await this.repo.update({ id }, { status: "archived" });
    await this.audit(actor, "plan.archived", id, { status: ["active", "archived"] }, { code: plan.code });
    return this.get(id);
  }

  /** Drafts only. Soft delete (status 'discarded'): the API role has no DELETE, and the code stays reserved. */
  async discard(actor: AuthUser, id: string): Promise<void> {
    const plan = await this.get(id);
    if (plan.status !== "draft") throw new ConflictException({ message: "Only drafts can be discarded. Archive a live plan instead.", code: "PLAN_NOT_DRAFT" });
    await this.repo.update({ id }, { status: "discarded" });
    await this.audit(actor, "plan.discarded", id, { status: ["draft", "discarded"] }, { code: plan.code });
  }

  private async productOf(plan: Plan) {
    return this.products.findOneOrFail({ where: { code: plan.productCode } });
  }

  private audit(actor: AuthUser, action: string, targetId: string, changes: object, metadata: object) {
    return this.ds.query(
      `INSERT INTO audit_log (actor_type, actor_id, actor_email, action, target_type, target_id, changes, metadata)
       VALUES ('staff', $1, $2, $3, 'plan', $4, $5::jsonb, $6::jsonb)`,
      [actor.id, actor.email ?? null, action, targetId, JSON.stringify(changes), JSON.stringify(metadata)],
    );
  }
}
