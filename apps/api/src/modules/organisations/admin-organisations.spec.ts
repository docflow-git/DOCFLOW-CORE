import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { NotFoundException } from "@nestjs/common";
import { AdminOrganisationsService, toAdminView } from "./admin-organisations.service";
import { buildWhere, type OrganisationRow, type OrganisationsRepository } from "./organisations.repository";

const row = { id: "o1", publicCode: "ORG-1", name: "Acme", ownerUserId: "u1", ownerEmail: "a@b.c", ownerName: null, billingEmail: "b@b.c", status: "active", subscriptionsTotal: 2, subscriptionsActive: 1 } as unknown as OrganisationRow;

describe("admin organisations", () => {
  it("builds an escaped, bound search", () => {
    const { sql, params } = buildWhere({ q: "50%_off", status: ["active"] });
    assert.match(sql, /o\.status = ANY\(\$1::text\[\]\)/);
    assert.equal(params[1], "%50\\%\\_off%");
    assert.equal(buildWhere({}).sql, "");
  });
  it("filters a product by organisations with a subscription to it, in any status, with one bound value", () => {
    const { sql, params } = buildWhere({ productCode: "workspace" });
    assert.match(sql, /^WHERE EXISTS \(SELECT 1 FROM subscriptions s WHERE s\.org_id = o\.id AND s\.product_code = \$1\)$/);
    assert.doesNotMatch(sql, /created_from_product|status/);
    assert.deepEqual(params, ["workspace"]);
  });
  it("maps a row and pages", async () => {
    const repo = { findPage: async () => ({ rows: [row], total: 41 }), findById: async (id: string) => (id === "o1" ? row : null) } as unknown as OrganisationsRepository;
    const svc = new AdminOrganisationsService(repo);
    const page = await svc.list({}, { page: 1, limit: 20, offset: 0 });
    assert.equal(page.totalPages, 3);
    assert.deepEqual(toAdminView(row).subscriptions, { total: 2, active: 1 });
    assert.equal((await svc.get("o1")).owner.email, "a@b.c");
    await assert.rejects(() => svc.get("zz"), NotFoundException);
  });
});
