import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { BadRequestException, ConflictException, ForbiddenException, HttpException, UnprocessableEntityException } from "@nestjs/common";
import type { DataSource } from "typeorm";
import { DEFAULT_ORG_LIMIT_PER_USER, readOrgLimit } from "../../config/organisation.config";
import type { OrganisationAccessService } from "../access/organisation-access.service";
import type { AuthUser } from "../auth/auth.types";
import type { UsersService } from "../users/users.service";
import { CreateOrganisationDto, SetDefaultOrganisationDto } from "./organisations.dto";
import { OrganisationsService } from "./organisations.service";
import { startTrialDays } from "./product-start";

const auth: AuthUser = { id: "sub-1", realm: "customer", email: "owner@example.com", roles: [] };
const profile = { id: "user-1", email: "owner@example.com", defaultOrganisationId: null as string | null };
const KEY = "4f1c2a9e-7d3b-4c51-9a77-0b5e2f8d1c33";

type Org = { id: string; name: string; owner_user_id: string; status: string; key: string | null };
type Sub = { id: string; org_id: string; product_code: string; status: string; trial_end: Date | null };
type PlanRow = { id: string; product_code: string; name: string; code: string; trial_days: number | null; seats_included: number | null };

/**
 * In-memory stand-in for the tables OrganisationsService and startProduct touch. Every statement is recorded with the
 * place it ran: "tx" (inside the transaction) or "ds" (outside it).
 */
function build(opts: {
  owned?: number; limit?: number; profile?: unknown; insertError?: unknown;
  orgs?: Org[]; subs?: Sub[]; plans?: PlanRow[]; productTrialDays?: Record<string, number>;
} = {}) {
  const statements: { where: "tx" | "ds"; sql: string; params: unknown[] }[] = [];
  const orgs: Org[] = [...(opts.orgs ?? [])];
  const subs: Sub[] = [...(opts.subs ?? [])];
  const plans: PlanRow[] = opts.plans ?? [{ id: "plan-kyb", product_code: "kyb", name: "Starter", code: "kyb_starter", trial_days: null, seats_included: 5 }];
  const products = [
    { code: "kyb", status: "active", client: "kyb-web", default_trial_days: opts.productTrialDays?.kyb ?? 14 },
    { code: "workspace", status: "active", client: "crm-web", default_trial_days: opts.productTrialDays?.workspace ?? 0 },
    { code: "form", status: "retired", client: "form-web", default_trial_days: 0 },
  ];
  let defaultOrg: string | null = null;

  const run = (where: "tx" | "ds") => async (sql: string, params: unknown[] = []): Promise<any> => { // eslint-disable-line @typescript-eslint/no-explicit-any
    statements.push({ where, sql, params });
    if (sql.includes("pg_advisory_xact_lock")) return [];
    // products
    if (/FROM products WHERE keycloak_client_id/.test(sql)) return products.filter((p) => p.client === params[0]);
    if (/SELECT code, status, default_trial_days FROM products/.test(sql)) return products.filter((p) => p.code === params[0]);
    if (/SELECT code, status FROM products WHERE code/.test(sql)) return products.filter((p) => p.code === params[0]);
    // organisations
    if (sql.includes("creation_idempotency_key = $2")) {
      return orgs.filter((o) => o.owner_user_id === params[0] && o.key === params[1]).map((o) => ({ id: o.id, name: o.name }));
    }
    if (sql.includes("count(*)")) return [{ count: opts.owned ?? orgs.filter((o) => o.owner_user_id === params[0] && o.status !== "closed").length }];
    if (sql.includes("INSERT INTO organisations")) {
      if (opts.insertError) throw opts.insertError;
      const org = { id: `org-${orgs.length + 1}`, name: params[0] as string, owner_user_id: params[1] as string, status: "active", key: params[3] as string | null };
      orgs.push(org);
      return [{ id: org.id, name: org.name }];
    }
    if (/SELECT owner_user_id, status FROM organisations WHERE id/.test(sql)) return orgs.filter((o) => o.id === params[0]);
    if (sql.includes("UPDATE users SET default_organisation_id")) { defaultOrg = params[1] as string | null; return []; }
    // subscriptions + plans (startProduct)
    if (sql.includes("FROM subscriptions s JOIN plans p")) {
      return subs.filter((s) => s.org_id === params[0] && s.product_code === params[1] && !["canceled", "incomplete_expired"].includes(s.status))
        .map((s) => ({ ...s, plan_id: "plan-kyb", plan_name: "Starter", max_users: 5, current_period_end: null }));
    }
    if (/FROM plans WHERE product_code/.test(sql)) return plans.filter((p) => p.product_code === params[0]).map((p) => ({ ...p, features: {}, price_amount: "99.00", currency: "AED", billing_interval: "month", interval_count: 1, vat_inclusive: false }));
    if (/SELECT 1 FROM subscriptions WHERE org_id/.test(sql)) {
      return subs.filter((s) => s.org_id === params[0] && s.product_code === params[1] && !["incomplete", "incomplete_expired"].includes(s.status)).map(() => ({ "?column?": 1 }));
    }
    if (sql.includes("INSERT INTO subscriptions")) {
      const days = params[5] as number;
      const sub = { id: `sub-${subs.length + 1}`, org_id: params[0] as string, product_code: params[1] as string, status: params[3] as string, trial_end: days > 0 ? new Date(Date.now() + days * 86_400_000) : null };
      subs.push(sub);
      return [{ id: sub.id, trial_end: sub.trial_end, current_period_end: null }];
    }
    return [];
  };

  const ds = { transaction: async (cb: (m: { query: ReturnType<typeof run> }) => unknown) => cb({ query: run("tx") }), query: run("ds") } as unknown as DataSource;
  const users = { syncFromToken: async () => (opts.profile === undefined ? profile : opts.profile) } as unknown as UsersService;
  const access = {
    listOwned: async () => orgs.filter((o) => o.owner_user_id === profile.id).map((o) => ({ id: o.id, publicCode: "X", name: o.name, status: o.status, createdAt: new Date(), products: [] })),
  } as unknown as OrganisationAccessService;
  const service = new OrganisationsService(ds, users, { limitPerUser: opts.limit ?? 5 }, access);
  const sqls = () => statements.map((s) => s.sql);
  const inserts = (table: string) => statements.filter((s) => s.sql.includes(`INSERT INTO ${table}`));
  return { service, statements, sqls, inserts, orgs, subs, defaultOrg: () => defaultOrg };
}

const code = (e: unknown) => (e as HttpException).getResponse() as { code?: string };

describe("OrganisationsService.create", () => {
  it("creates an organisation, its owner history and an audit row while the user is under the limit", async () => {
    const { service, sqls } = build({ owned: 4 });
    const org = await service.create(auth, { name: "New" });
    assert.equal(org.id, "org-1");
    assert.ok(sqls()[0]!.includes("pg_advisory_xact_lock"), "locks the user so parallel requests cannot pass the limit");
    assert.ok(sqls().some((s) => s.includes("organisation_owner_history")));
    assert.ok(sqls().some((s) => s.includes("audit_log")));
  });

  it("starts no product: shared organisations belong to the owner, not to a product", async () => {
    const { service, inserts, sqls } = build();
    const org = await service.create({ ...auth, azp: "core-store" }, { name: "Acme" });
    assert.equal(org.subscription, undefined);
    assert.equal(inserts("subscriptions").length, 0);
    assert.ok(!sqls().some((s) => /created_from_product/.test(s)), "the column is gone");
    assert.equal(inserts("organisations")[0]!.params.length, 4, "name, owner, billing email, idempotency key");
  });

  it("never reuses one SQL parameter for columns of different types (Postgres: 'inconsistent types deduced for parameter')", async () => {
    const { service, inserts } = build();
    await service.create(auth, { name: "Acme" });
    const audit = inserts("audit_log")[0]!.sql;
    const params = [...audit.matchAll(/\$(\d+)/g)].map((m) => m[1]);
    assert.equal(new Set(params).size, params.length, "each parameter is used once in the audit_log insert");
  });

  it("answers 409 ORG_LIMIT_REACHED with a clear message at the limit (counted across all products), and writes nothing", async () => {
    const { service, sqls } = build({ owned: 5 });
    await assert.rejects(service.create(auth, { name: "Sixth" }), (e: unknown) => {
      assert.ok(e instanceof ConflictException);
      const body = e.getResponse() as { message: string; code: string; limit: number };
      assert.equal(body.code, "ORG_LIMIT_REACHED");
      assert.match(body.message, /at most 5 organisations/);
      return true;
    });
    assert.ok(!sqls().some((s) => s.includes("INSERT")));
    const count = sqls().find((s) => s.includes("count(*)"))!;
    assert.doesNotMatch(count, /product/, "the limit is per owner, not per product");
  });

  it("uses the configured limit (ORG_LIMIT_PER_USER)", async () => {
    await assert.rejects(build({ owned: 2, limit: 2 }).service.create(auth, { name: "X1" }), ConflictException);
    await build({ owned: 2, limit: 3 }).service.create(auth, { name: "X1" });
  });

  it("answers 409 ORG_NAME_TAKEN when the owner already has an organisation with that name (in any product)", async () => {
    for (const insertError of [{ code: "23505" }, { code: "23505", constraint: "uq_org_owner_name" }]) {
      await assert.rejects(build({ insertError }).service.create(auth, { name: "Same" }), (e: unknown) => {
        assert.ok(e instanceof ConflictException);
        assert.equal(code(e).code, "ORG_NAME_TAKEN");
        assert.doesNotMatch((e.getResponse() as { message: string }).message, /product/);
        return true;
      });
    }
  });

  it("refuses a token that is not a customer", async () => {
    await assert.rejects(build({ profile: null }).service.create(auth, { name: "Nope" }), ForbiddenException);
  });
});

describe("OrganisationsService.create with an Idempotency-Key", () => {
  it("returns the same organisation for the same user + key, and creates it once", async () => {
    const { service, inserts } = build();
    const first = await service.create(auth, { name: "Acme" }, KEY);
    const again = await service.create(auth, { name: "Acme" }, KEY);
    assert.equal(again.id, first.id);
    assert.equal(inserts("organisations").length, 1);
    assert.equal(inserts("organisations")[0]!.params[3], KEY, "the key is saved on the organisation, in the same transaction");
  });

  it("checks the key inside the per-user lock, before the limit (a retry at the limit still gets its organisation)", async () => {
    const { service, statements } = build({ orgs: [{ id: "org-9", name: "Acme", owner_user_id: profile.id, status: "active", key: KEY }], owned: 5 });
    assert.equal((await service.create(auth, { name: "Acme" }, KEY)).id, "org-9");
    const lock = statements.findIndex((s) => s.sql.includes("pg_advisory_xact_lock"));
    const lookup = statements.findIndex((s) => s.sql.includes("creation_idempotency_key = $2"));
    assert.ok(lock >= 0 && lookup > lock);
  });

  it("422 IDEMPOTENCY_KEY_REUSED for the same key with another name; 400 for a malformed key", async () => {
    const { service } = build();
    await service.create(auth, { name: "Acme" }, KEY);
    await assert.rejects(service.create(auth, { name: "Other" }, KEY), (e: unknown) => e instanceof UnprocessableEntityException && code(e).code === "IDEMPOTENCY_KEY_REUSED");
    await assert.rejects(service.create(auth, { name: "Acme" }, "short"), BadRequestException);
  });

  it("a different user with the same key gets their own organisation", async () => {
    const other = build({ orgs: [{ id: "org-9", name: "Acme", owner_user_id: "someone-else", status: "active", key: KEY }] });
    assert.notEqual((await other.service.create(auth, { name: "Acme" }, KEY)).id, "org-9");
  });
});

describe("OrganisationsService.create LEGACY product (old KYB clients)", () => {
  it("starts the product named in the body in the SAME transaction, so KYB onboarding still gets its trial", async () => {
    const { service, statements } = build();
    const org = await service.create({ ...auth, azp: "kyb-web" }, { name: "Acme", product: "kyb" });
    assert.equal(org.subscription?.status, "trialing");
    assert.equal(org.subscription?.created, true);
    const sub = statements.find((s) => s.sql.includes("INSERT INTO subscriptions"))!;
    assert.equal(sub.where, "tx", "created inside the organisation's transaction");
    assert.deepEqual([sub.params[0], sub.params[1], sub.params[3]], [org.id, "kyb", "trialing"]);
  });

  it("also starts the product of a caller that is one product's login client and sends no product", async () => {
    const org = await build().service.create({ ...auth, azp: "kyb-web" }, { name: "Acme" });
    assert.equal(org.subscription?.product, "kyb");
  });

  it("keeps the old checks: 403 PRODUCT_MISMATCH, 422 UNKNOWN_PRODUCT for an unknown or retired product; nothing is written", async () => {
    const cases = [
      ["crm-web", "kyb", 403, "PRODUCT_MISMATCH"],
      ["core-store", "nope", 422, "UNKNOWN_PRODUCT"],
      ["core-store", "form", 422, "UNKNOWN_PRODUCT"],
      ["form-web", undefined, 422, "UNKNOWN_PRODUCT"],
    ] as const;
    for (const [azp, product, status, c] of cases) {
      const { service, statements } = build();
      await assert.rejects(service.create({ ...auth, azp }, { name: "Acme", product }), (e: unknown) =>
        e instanceof HttpException && e.getStatus() === status && code(e).code === c);
      assert.ok(!statements.some((s) => s.where === "tx"), `${azp}/${product}: no transaction ran`);
    }
  });

  it("a product with no plan fails the whole creation (the organisation is rolled back with it)", async () => {
    const { service } = build({ plans: [] });
    await assert.rejects(service.create(auth, { name: "Acme", product: "kyb" }), (e: unknown) => code(e).code === "PRODUCT_HAS_NO_PLAN");
  });
});

describe("OrganisationsService.start (POST /v1/organisations/:id/products/:product/start)", () => {
  const mine = (over: Partial<Org> = {}): Org => ({ id: "org-1", name: "Acme", owner_user_id: profile.id, status: "active", key: null, ...over });

  it("trial days > 0: a trialing subscription that ends after the trial", async () => {
    const { service, subs } = build({ orgs: [mine()] });
    const s = await service.start(auth, "org-1", "kyb");
    assert.deepEqual([s.created, s.status, s.planId, s.planName, s.maxUsers], [true, "trialing", "plan-kyb", "Starter", 5]);
    const days = Math.round((s.endsAt!.getTime() - Date.now()) / 86_400_000);
    assert.equal(days, 14, "the product's default trial, as the plan has none of its own");
    assert.equal(subs.length, 1);
  });

  it("the plan's own trial days win over the product default; 0 days gives a pending subscription", async () => {
    const plan = (trial_days: number | null) => [{ id: "p", product_code: "kyb", name: "Pro", code: "kyb_pro", trial_days, seats_included: null }];
    assert.equal(Math.round(((await build({ orgs: [mine()], plans: plan(30) }).service.start(auth, "org-1", "kyb")).endsAt!.getTime() - Date.now()) / 86_400_000), 30);
    const pending = await build({ orgs: [mine()], plans: plan(0) }).service.start(auth, "org-1", "kyb");
    assert.deepEqual([pending.status, pending.endsAt, pending.maxUsers], ["pending", null, null]);
    const noDefault = await build({ orgs: [mine()], plans: plan(null), productTrialDays: { kyb: 0 } }).service.start(auth, "org-1", "kyb");
    assert.equal(noDefault.status, "pending");
  });

  it("uses the product's default plan: active, public, lowest sort order", async () => {
    const { service, statements } = build({ orgs: [mine()] });
    await service.start(auth, "org-1", "kyb");
    const sql = statements.find((s) => /FROM plans WHERE product_code/.test(s.sql))!.sql;
    assert.match(sql, /status = 'active' AND is_public/);
    assert.match(sql, /ORDER BY sort_order/);
  });

  it("is idempotent: a live subscription is returned as it is and nothing is inserted", async () => {
    const { service, inserts } = build({ orgs: [mine()] });
    const first = await service.start(auth, "org-1", "kyb");
    const again = await service.start(auth, "org-1", "kyb");
    assert.deepEqual([again.created, again.subscriptionId, again.status], [false, first.subscriptionId, "trialing"]);
    assert.equal(inserts("subscriptions").length, 1);
  });

  it("gives the trial once: an organisation that already had the product starts pending", async () => {
    const { service } = build({ orgs: [mine()], subs: [{ id: "old", org_id: "org-1", product_code: "kyb", status: "canceled", trial_end: null }] });
    assert.equal((await service.start(auth, "org-1", "kyb")).status, "pending");
  });

  it("422 PRODUCT_HAS_NO_PLAN when the product has no active public plan, 422 UNKNOWN_PRODUCT for a retired one", async () => {
    await assert.rejects(build({ orgs: [mine()], plans: [] }).service.start(auth, "org-1", "kyb"), (e: unknown) =>
      e instanceof UnprocessableEntityException && code(e).code === "PRODUCT_HAS_NO_PLAN");
    await assert.rejects(build({ orgs: [mine()] }).service.start(auth, "org-1", "form"), (e: unknown) => code(e).code === "UNKNOWN_PRODUCT");
  });

  it("403 NOT_AN_OWNER for somebody else's organisation or an unknown id; 422 for a closed one; nothing is inserted", async () => {
    for (const orgs of [[mine({ owner_user_id: "someone-else" })], []]) {
      const { service, inserts } = build({ orgs });
      await assert.rejects(service.start(auth, "org-1", "kyb"), (e: unknown) => e instanceof ForbiddenException && code(e).code === "NOT_AN_OWNER");
      assert.equal(inserts("subscriptions").length, 0);
    }
    await assert.rejects(build({ orgs: [mine({ status: "closed" })] }).service.start(auth, "org-1", "kyb"), UnprocessableEntityException);
  });

  it("locks the organisation + product, so two parallel starts cannot both insert", async () => {
    const { service, statements } = build({ orgs: [mine()] });
    await service.start(auth, "org-1", "kyb");
    const lock = statements.find((s) => s.sql.includes("pg_advisory_xact_lock"))!;
    assert.deepEqual(lock.params, ["org-product-start:org-1:kyb"]);
  });
});

describe("default organisation", () => {
  const mine = (over: Partial<Org> = {}): Org => ({ id: "org-1", name: "Acme", owner_user_id: profile.id, status: "active", key: null, ...over });

  it("sets an organisation the user owns, and clears it with null", async () => {
    const t = build({ orgs: [mine()] });
    assert.deepEqual(await t.service.setDefault(auth, "org-1"), { defaultOrganisationId: "org-1" });
    assert.equal(t.defaultOrg(), "org-1");
    await t.service.setDefault(auth, null);
    assert.equal(t.defaultOrg(), null);
  });

  it("403 for an organisation the user does not own, 422 for a closed one, and changes nothing", async () => {
    const other = build({ orgs: [mine({ owner_user_id: "someone-else" })] });
    await assert.rejects(other.service.setDefault(auth, "org-1"), ForbiddenException);
    const closed = build({ orgs: [mine({ status: "closed" })] });
    await assert.rejects(closed.service.setDefault(auth, "org-1"), (e: unknown) => code(e).code === "ORG_CLOSED");
    assert.equal(other.defaultOrg(), null);
    assert.equal(closed.defaultOrg(), null);
  });

  it("marks the default in GET /v1/me/organisations", async () => {
    const t = build({ orgs: [mine(), mine({ id: "org-2", name: "Beta" })] });
    profile.defaultOrganisationId = "org-2";
    try {
      const list = await t.service.listMineWithProducts(auth);
      assert.deepEqual(list.map((o) => [o.id, o.isDefault]), [["org-1", false], ["org-2", true]]);
    } finally {
      profile.defaultOrganisationId = null;
    }
  });

  it("lists only paid and refunded invoices for the owner", async () => {
    const t = build();
    await t.service.invoices("org-1");
    const sql = t.statements.find((s) => s.sql.includes("FROM transactions"))?.sql ?? "";
    assert.match(sql, /status IN \('paid', 'refunded'\)/);
    assert.doesNotMatch(sql, /void/);
  });

  it("the DTO takes a uuid or null", () => {
    const parse = (v: object) => SetDefaultOrganisationDto.schema.parse(v);
    assert.deepEqual(parse({ organisationId: null }), { organisationId: null });
    assert.throws(() => parse({ organisationId: "org-1" }));
    assert.throws(() => parse({}));
  });
});

describe("startTrialDays", () => {
  it("gives the trial once per organisation per product", () => {
    assert.equal(startTrialDays(14, false), 14);
    assert.equal(startTrialDays(14, true), 0);
    assert.equal(startTrialDays(0, false), 0);
  });
});

describe("config and DTO", () => {
  it("defaults to 5 and reads ORG_LIMIT_PER_USER", () => {
    assert.equal(readOrgLimit({}), DEFAULT_ORG_LIMIT_PER_USER);
    assert.equal(readOrgLimit({ ORG_LIMIT_PER_USER: "" }), 5);
    assert.equal(readOrgLimit({ ORG_LIMIT_PER_USER: "8" }), 8);
    assert.throws(() => readOrgLimit({ ORG_LIMIT_PER_USER: "0" }));
    assert.throws(() => readOrgLimit({ ORG_LIMIT_PER_USER: "abc" }));
  });

  it("needs a name of 2-150 characters and a valid optional billing email; product is optional (legacy)", () => {
    const parse = (v: object) => CreateOrganisationDto.schema.parse(v);
    assert.deepEqual(parse({ name: "  Acme  ", billingEmail: "A@B.com" }), { name: "Acme", billingEmail: "a@b.com" });
    assert.deepEqual(parse({ name: "Acme", product: "kyb" }), { name: "Acme", product: "kyb" });
    assert.throws(() => parse({ name: "A" }));
    assert.throws(() => parse({ name: "Acme", billingEmail: "nope" }));
  });
});
