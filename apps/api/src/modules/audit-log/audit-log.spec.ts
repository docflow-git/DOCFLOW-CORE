import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ListAuditLogQueryDto } from "./audit-log.dto";
import { buildWhere, type AuditLogRepository, type AuditLogRow } from "./audit-log.repository";
import { AuditLogService, toView } from "./audit-log.service";

const row = {
  id: "a1", occurredAt: new Date("2026-12-01T11:35:28Z"), actorType: "stripe", actorId: "evt_1", actorEmail: null, actorIp: null, userAgent: null, requestId: null,
  action: "subscription.activated", orgId: "o1", targetType: "subscription", targetId: "s1", reason: null,
  changes: { status: ["incomplete", "active"] }, metadata: { stripeEventType: "invoice.paid" }, orgName: "Acme", orgCode: "ORG-ABC123",
} as unknown as AuditLogRow;

describe("query DTO", () => {
  const parse = (q: object) => ListAuditLogQueryDto.schema.parse(q);
  it("treats empty boxes as unset", () => {
    assert.deepEqual(parse({ q: "", action: "", actorType: "", targetType: "", orgId: "", from: "", to: "" }),
      { q: undefined, action: undefined, actorType: undefined, targetType: undefined, orgId: undefined, from: undefined, to: undefined });
  });
  it("accepts an exact action, a prefix and dates", () => {
    assert.equal(parse({ action: "plan.published" }).action, "plan.published");
    assert.equal(parse({ action: "plan." }).action, "plan.");
    assert.equal(parse({ from: "2026-12-01", to: "2026-12-31" }).to, "2026-12-31");
  });
  it("rejects unknown types, bad actions, bad dates and bad uuids", () => {
    assert.throws(() => parse({ actorType: "robot" }));
    assert.throws(() => parse({ targetType: "invoice" }));
    assert.throws(() => parse({ action: "plan; DROP TABLE" }));
    assert.throws(() => parse({ from: "01/12/2026" }));
    assert.throws(() => parse({ orgId: "nope" }));
  });
});

describe("buildWhere", () => {
  it("is empty without filters", () => assert.deepEqual(buildWhere({}), { sql: "", params: [] }));

  it("binds every value as a parameter", () => {
    const { sql, params } = buildWhere({ action: "plan.published", actorType: "staff", targetType: "plan", orgId: "11111111-1111-4111-8111-111111111111", q: "x" });
    assert.equal(params.length, 5);
    assert.ok(!sql.includes("plan.published") && !sql.includes("staff"), "values must not be written into the SQL");
  });

  it("uses LIKE for a prefix ending in a dot and equality otherwise", () => {
    assert.match(buildWhere({ action: "plan." }).sql, /a\.action LIKE \$1/);
    assert.equal(buildWhere({ action: "plan." }).params[0], "plan.%");
    assert.match(buildWhere({ action: "plan.published" }).sql, /a\.action = \$1/);
  });

  it("covers both days inclusively, in Dubai time", () => {
    const { sql, params } = buildWhere({ from: "2026-12-01", to: "2026-12-31" });
    assert.match(sql, /occurred_at >= \(\$1::date::timestamp AT TIME ZONE 'Asia\/Dubai'\)/);
    assert.match(sql, /occurred_at < \(\(\$2::date \+ 1\)::timestamp AT TIME ZONE 'Asia\/Dubai'\)/);
    assert.deepEqual(params, ["2026-12-01", "2026-12-31"]);
  });

  it("escapes % and _ in the search text", () => assert.equal(buildWhere({ q: "100%_x" }).params[0], "%100\\%\\_x%"));
});

describe("AuditLogService", () => {
  const repo = {
    findPage: async () => ({ rows: [row, { ...row, id: "a2", orgId: null, orgName: null, orgCode: null }], total: 101 }),
    distinctActions: async () => ["plan.created", "plan.published"],
  } as unknown as AuditLogRepository;
  const svc = new AuditLogService(repo);

  it("shapes a row: actor, target, organisation, changes", () => {
    const v = toView(row);
    assert.deepEqual([v.actor.type, v.actor.id, v.target, v.organisation?.name], ["stripe", "evt_1", { type: "subscription", id: "s1" }, "Acme"]);
    assert.deepEqual(v.changes, { status: ["incomplete", "active"] });
  });

  it("has no organisation for a line that is not about one", async () => {
    const page = await svc.list({}, { page: 1, limit: 50, offset: 0 });
    assert.equal(page.items[1]!.organisation, null);
    assert.deepEqual([page.total, page.totalPages], [101, 3]);
  });

  it("lists the actions for the filter", async () => assert.deepEqual(await svc.actions(), ["plan.created", "plan.published"]));
});
