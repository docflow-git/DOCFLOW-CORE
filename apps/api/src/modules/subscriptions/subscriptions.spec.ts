import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NotFoundException } from "@nestjs/common";
import { ListSubscriptionsQueryDto } from "./subscriptions.dto";
import { buildWhere, type SubscriptionRow, type SubscriptionsRepository } from "./subscriptions.repository";
import { SubscriptionsService, toView } from "./subscriptions.service";

const row = {
  id: "s1", status: "active", orgId: "o1", orgName: "Acme", orgCode: "ORG-ABC123", productCode: "kyb", productName: "DocFlow KYB",
  planId: "p1", planCode: "kyb_starter_monthly", planName: "Starter", priceAmount: "99.00", currency: "AED", billingInterval: "month", intervalCount: 1,
  vatInclusive: false, quantity: 1, features: { kys_suppliers: 50 }, trialStart: null, trialEnd: null, currentPeriodStart: new Date("2026-12-01"),
  currentPeriodEnd: new Date("2027-01-01"), cancelAtPeriodEnd: false, canceledAt: null, endedAt: null, graceUntil: null,
  stripeSubscriptionId: "sub_1", stripePriceId: "price_1", createdBy: "u1", version: 3, createdAt: new Date("2026-12-01"), updatedAt: new Date("2026-12-01"),
} as unknown as SubscriptionRow;

describe("query DTO", () => {
  const parse = (q: object) => ListSubscriptionsQueryDto.schema.parse(q);

  it("turns a comma list into statuses and treats empty boxes as unset", () => {
    assert.deepEqual(parse({ status: "active, past_due" }).status, ["active", "past_due"]);
    assert.deepEqual(parse({ status: "", productCode: "", orgId: "", q: "" }), { status: undefined, productCode: undefined, orgId: undefined, q: undefined });
  });

  it("rejects unknown statuses, bad uuids and bad product codes", () => {
    assert.throws(() => parse({ status: "active,bogus" }));
    assert.throws(() => parse({ orgId: "not-a-uuid" }));
    assert.throws(() => parse({ productCode: "KYB; DROP" }));
  });
});

describe("buildWhere", () => {
  it("is empty without filters", () => assert.deepEqual(buildWhere({}), { sql: "", params: [] }));

  it("binds every value as a parameter and numbers them in order", () => {
    const { sql, params } = buildWhere({ status: ["active"], productCode: "kyb", orgId: "11111111-1111-4111-8111-111111111111", q: "ac" });
    assert.match(sql, /s\.status = ANY\(\$1::text\[\]\) AND s\.product_code = \$2 AND s\.org_id = \$3::uuid AND \(/);
    assert.equal(params.length, 4);
    assert.ok(!sql.includes("kyb") && !sql.includes("ac'"), "values must not be written into the SQL");
  });

  it("escapes % and _ in the search text so it is never a pattern", () => {
    assert.equal(buildWhere({ q: "100%_x" }).params[0], "%100\\%\\_x%");
  });
});

describe("SubscriptionsService", () => {
  const repo = {
    findPage: async (_f: unknown, limit: number) => ({ rows: [row], total: 41, limit }),
    findById: async (id: string) => (id === "s1" ? row : null),
  } as unknown as SubscriptionsRepository;
  const svc = new SubscriptionsService(repo);

  it("shapes a row for the API, keeping money as a string", () => {
    const v = toView(row);
    assert.deepEqual(v.price, { amount: "99.00", currency: "AED", billingInterval: "month", intervalCount: 1, vatInclusive: false });
    assert.deepEqual([v.organisation.name, v.product.name, v.plan.name], ["Acme", "DocFlow KYB", "Starter"]);
    assert.ok(!("stripePriceId" in v) && !("createdBy" in v) && !("version" in v));
  });

  it("pages the list", async () => {
    const page = await svc.list({}, { page: 2, limit: 20, offset: 20 });
    assert.deepEqual([page.page, page.limit, page.total, page.totalPages, page.items.length], [2, 20, 41, 3, 1]);
  });

  it("answers 404 for an unknown subscription", async () => {
    await assert.rejects(svc.get("nope"), NotFoundException);
    assert.equal((await svc.get("s1")).id, "s1");
  });
});
