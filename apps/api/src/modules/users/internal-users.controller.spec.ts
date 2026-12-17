import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ForbiddenException } from "@nestjs/common";
import type { DataSource } from "typeorm";
import type { OrganisationAccessService } from "../access/organisation-access.service";
import type { AuthUser } from "../auth/auth.types";
import { InternalUsersController, isInternalClient } from "./internal-users.controller";
import type { InviteService } from "./invite.service";

describe("isInternalClient", () => {
  const svc = { realm: "customer" as const, azp: "kyb-api" };
  it("accepts an allowed service client", () => assert.equal(isInternalClient(svc, ["kyb-api"]), true));
  it("refuses another client", () => assert.equal(isInternalClient({ ...svc, azp: "kyb-web" }, ["kyb-api"]), false));
  it("refuses a person's token even from an allowed client (it has an email)", () => assert.equal(isInternalClient({ ...svc, email: "a@b.c" }, ["kyb-api"]), false));
  it("refuses admin-realm tokens and tokens without azp", () => {
    assert.equal(isInternalClient({ realm: "admin", azp: "kyb-api" }, ["kyb-api"]), false);
    assert.equal(isInternalClient({ realm: "customer" }, ["kyb-api"]), false);
  });
});

describe("GET internal/users/by-sub/:sub", () => {
  const caller = (azp: string): AuthUser => ({ id: "svc", realm: "customer", azp, roles: [] });
  const byClient: Record<string, string> = { "kyb-api": "kyb", "crm-api": "workspace" };
  function build() {
    const calls: { sql: string; params: unknown[] }[] = [];
    const ds = {
      query: async (sql: string, params: unknown[]) => {
        calls.push({ sql, params });
        if (sql.includes("FROM products")) return byClient[params[0] as string] ? [{ code: byClient[params[0] as string] }] : [];
        return sql.includes("FROM users") ? [{ id: "u1", email: "a@b.c", firstName: null, lastName: null }] : [];
      },
    } as unknown as DataSource;
    const listed: unknown[][] = [];
    const memberships: unknown[][] = [];
    const access = {
      listOwned: async (userId: string, product: string) => {
        listed.push([userId, product]);
        return [
          { id: "o1", publicCode: "ORG-1", name: "Acme", status: "active", createdAt: new Date(), products: [], subscriptionStatus: "trialing" },
          { id: "o2", publicCode: "ORG-2", name: "Beta", status: "active", createdAt: new Date(), products: [], subscriptionStatus: "none" },
        ];
      },
      listByMembership: async (...args: unknown[]) => {
        memberships.push(args);
        return [{ id: "o3", publicCode: "ORG-3", name: "Gamma", status: "active", createdAt: new Date(), products: [], role: "member", subscriptionStatus: "active" }];
      },
    } as unknown as OrganisationAccessService;
    const organisationParams = () => listed[0];
    return { controller: new InternalUsersController(ds, {} as InviteService, access), calls, organisationParams, memberships };
  }

  it("returns only the caller's product, derived from azp, with or without a matching ?product", async () => {
    for (const [azp, product, expected] of [["crm-api", undefined, "workspace"], ["kyb-api", undefined, "kyb"], ["kyb-api", "kyb", "kyb"]] as const) {
      const { controller, organisationParams } = build();
      await controller.bySub("sub", caller(azp), product);
      assert.deepEqual(organisationParams(), ["u1", expected]);
    }
  });

  it("returns ALL owned organisations (role owner) and those where the person is an active member with the caller's product", async () => {
    const { controller, memberships } = build();
    const res = await controller.bySub("sub", caller("kyb-api"));
    assert.deepEqual(res.organisations.map((o) => [o.name, o.isOwner, o.role, o.subscriptionStatus]), [
      ["Acme", true, "owner", "trialing"], ["Beta", true, "owner", "none"], ["Gamma", false, "member", "active"],
    ]);
    assert.deepEqual(memberships, [["u1", ["admin", "member"], "kyb", { requireProduct: true }]]);
  });

  it("answers 403 for another product, a malformed or repeated ?product, and reads nothing about the person", async () => {
    for (const bad of ["workspace", "", ["kyb", "workspace"] as unknown as string]) {
      const { controller, calls } = build();
      await assert.rejects(controller.bySub("sub", caller("kyb-api"), bad), ForbiddenException);
      assert.equal(calls.length, 1);
    }
  });

  it("answers 403 for an allowed client that belongs to no product (no 'all organisations' fallback)", async () => {
    process.env.INTERNAL_CLIENTS = "kyb-api,tool-api";
    try {
      const { controller, organisationParams } = build();
      await assert.rejects(controller.bySub("sub", caller("tool-api")), ForbiddenException);
      assert.equal(organisationParams(), undefined);
    } finally {
      delete process.env.INTERNAL_CLIENTS;
    }
  });
});
