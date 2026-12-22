import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { DataSource } from "typeorm";
import type { AuthUser } from "../../auth/auth.types";
import { AdminCatalogueService } from "./admin-catalogue.service";

/** In-memory stand-in for the extras row and the audit log. */
function fakeDs(status: string, o: { sold?: boolean; taken?: boolean } = {}) {
  const row: Record<string, unknown> = { id: "e1", status, code: "suite_hr", productCode: "kyb" };
  const audit: unknown[][] = [];
  const ds = {
    query: async (sql: string, params: unknown[]) => {
      if (sql.includes("AS sold")) return [{ sold: !!o.sold }];
      if (sql.startsWith("SELECT 1 FROM extras")) return o.taken ? [{ "?column?": 1 }] : [];
      if (sql.startsWith("SELECT")) return [{ ...row }];
      if (sql.startsWith("UPDATE extras SET code")) { row.code = params[1]; return []; }
      if (sql.startsWith("UPDATE extras SET name = $2 WHERE")) { row.name = params[1]; return []; }
      if (sql.startsWith("UPDATE extras SET status = 'draft'")) { if (row.status === "archived") row.status = "draft"; return []; }
      if (sql.startsWith("UPDATE extras SET status = $2")) { row.status = params[1] as string; return []; }
      if (sql.includes("INSERT INTO audit_log")) { audit.push(params); return []; }
      throw new Error(`unexpected query: ${sql}`);
    },
  };
  return { svc: new AdminCatalogueService(ds as unknown as DataSource), row, audit };
}
const admin = { id: "u1", email: "admin@example.com" } as AuthUser;

describe("AdminCatalogueService.restoreExtra", () => {
  it("moves an archived item back to draft and audits it", async () => {
    const { svc, row, audit } = fakeDs("archived");
    const r = await svc.restoreExtra(admin, "e1");
    assert.equal(r.status, "draft");
    assert.equal(row.status, "draft");
    assert.equal(audit.length, 1);
    assert.equal(audit[0][3], "extra.restored");
  });

  it("leaves a non-archived item alone", async () => {
    const { svc, row, audit } = fakeDs("active");
    await svc.restoreExtra(admin, "e1");
    assert.equal(row.status, "active");
    assert.equal(audit.length, 0);
  });

  it("an archived item can be published only after restore", async () => {
    const { svc, row } = fakeDs("archived");
    await assert.rejects(svc.setExtraStatus(admin, "e1", "active"), /restored to draft/);
    await svc.restoreExtra(admin, "e1");
    await svc.setExtraStatus(admin, "e1", "active");
    assert.equal(row.status, "active");
  });
});

describe("AdminCatalogueService.updateExtra code", () => {
  it("changes the code of a draft", async () => {
    const { svc, row } = fakeDs("draft");
    await svc.updateExtra(admin, "e1", { code: "kyb_hr" });
    assert.equal(row.code, "kyb_hr");
  });
  it("refuses once published", async () => {
    const { svc, row } = fakeDs("active");
    await assert.rejects(svc.updateExtra(admin, "e1", { code: "kyb_hr" }), /only change while the item is a draft/);
    assert.equal(row.code, "suite_hr");
  });
  it("a restored draft that was sold before can change its code too", async () => {
    const { svc, row } = fakeDs("draft", { sold: true });
    await svc.updateExtra(admin, "e1", { code: "kyb_hr" });
    assert.equal(row.code, "kyb_hr");
  });
  it("refuses a code another item of the product uses", async () => {
    const { svc } = fakeDs("draft", { taken: true });
    await assert.rejects(svc.updateExtra(admin, "e1", { code: "kyb_hr" }), /already uses/);
  });
  it("sending the same code is not a change", async () => {
    const { svc } = fakeDs("active");
    await svc.updateExtra(admin, "e1", { code: "suite_hr", name: "HR" });
  });
  it("a partial patch writes only the fields sent (no defaults)", async () => {
    const { svc, row } = fakeDs("active");
    await svc.updateExtra(admin, "e1", { name: "HR suite" });
    assert.equal(row.name, "HR suite");
  });
});
