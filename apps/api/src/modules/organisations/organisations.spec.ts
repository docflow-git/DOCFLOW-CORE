import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConflictException, ForbiddenException } from "@nestjs/common";
import type { DataSource } from "typeorm";
import { DEFAULT_ORG_LIMIT_PER_USER, readOrgLimit } from "../../config/organisation.config";
import type { AuthUser } from "../auth/auth.types";
import type { UsersService } from "../users/users.service";
import { CreateOrganisationDto } from "./organisations.dto";
import { OrganisationsService } from "./organisations.service";

const auth: AuthUser = { id: "sub-1", realm: "customer", email: "owner@example.com", roles: [] };
const profile = { id: "user-1", email: "owner@example.com" };

/** Fake database: answers the count query with `owned`, records every statement. */
function build(opts: { owned: number; limit?: number; profile?: unknown; insertError?: unknown }) {
  const statements: string[] = [];
  const manager = {
    query: async (sql: string) => {
      statements.push(sql);
      if (sql.includes("count(*)")) return [{ count: opts.owned }];
      if (sql.includes("INSERT INTO organisations")) {
        if (opts.insertError) throw opts.insertError;
        return [{ id: "org-new", name: "New" }];
      }
      return [];
    }
  };
  const ds = { transaction: async (cb: (m: typeof manager) => unknown) => cb(manager), query: async () => [] } as unknown as DataSource;
  const users = { syncFromToken: async () => (opts.profile === undefined ? profile : opts.profile) } as unknown as UsersService;
  const service = new OrganisationsService(ds, users, { limitPerUser: opts.limit ?? 5 });
  return { service, statements };
}

describe("OrganisationsService.create", () => {
  it("creates an organisation, its owner history and an audit row while the user is under the limit", async () => {
    const { service, statements } = build({ owned: 4 });
    const org = await service.create(auth, { name: "New" });
    assert.equal(org.id, "org-new");
    assert.ok(statements[0]!.includes("pg_advisory_xact_lock"), "locks the user so parallel requests cannot pass the limit");
    assert.ok(statements.some((s) => s.includes("organisation_owner_history")));
    assert.ok(statements.some((s) => s.includes("audit_log")));
  });

  it("never reuses one SQL parameter for columns of different types (Postgres: 'inconsistent types deduced for parameter')", async () => {
    const { service, statements } = build({ owned: 0 });
    await service.create(auth, { name: "Acme" });
    const audit = statements.find((s) => s.includes("INSERT INTO audit_log"))!;
    const params = [...audit.matchAll(/\$(\d+)/g)].map((m) => m[1]);
    assert.equal(new Set(params).size, params.length, "each parameter is used once in the audit_log insert");
  });

  it("answers 409 ORG_LIMIT_REACHED with a clear message at the limit, and writes nothing", async () => {
    const { service, statements } = build({ owned: 5 });
    await assert.rejects(service.create(auth, { name: "Sixth" }), (e: unknown) => {
      assert.ok(e instanceof ConflictException);
      const body = e.getResponse() as { message: string; code: string; limit: number };
      assert.equal(body.code, "ORG_LIMIT_REACHED");
      assert.match(body.message, /at most 5 organisations/);
      return true;
    });
    assert.ok(!statements.some((s) => s.includes("INSERT")));
  });

  it("uses the configured limit (ORG_LIMIT_PER_USER)", async () => {
    await assert.rejects(build({ owned: 2, limit: 2 }).service.create(auth, { name: "X1" }), ConflictException);
    await build({ owned: 2, limit: 3 }).service.create(auth, { name: "X1" });
  });

  it("answers 409 ORG_NAME_TAKEN when the owner already has an organisation with that name", async () => {
    const { service } = build({ owned: 1, insertError: { code: "23505" } });
    await assert.rejects(service.create(auth, { name: "Same" }), (e: unknown) => e instanceof ConflictException && (e.getResponse() as { code: string }).code === "ORG_NAME_TAKEN");
  });

  it("refuses a token that is not a customer", async () => {
    await assert.rejects(build({ owned: 0, profile: null }).service.create(auth, { name: "Nope" }), ForbiddenException);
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

  it("needs a name of 2-150 characters and a valid optional billing email", () => {
    const parse = (v: object) => CreateOrganisationDto.schema.parse(v);
    assert.deepEqual(parse({ name: "  Acme  ", billingEmail: "A@B.com" }), { name: "Acme", billingEmail: "a@b.com" });
    assert.throws(() => parse({ name: "A" }));
    assert.throws(() => parse({ name: "Acme", billingEmail: "nope" }));
  });
});
