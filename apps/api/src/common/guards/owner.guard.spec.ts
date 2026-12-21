import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import type { DataSource } from "typeorm";
import type { AuthUser } from "../../modules/auth/auth.types";
import { OwnerGuard } from "./owner.guard";

const ORG_A = "0b9c6c1e-0000-4000-8000-00000000000a";
const ORG_B = "0b9c6c1e-0000-4000-8000-00000000000b";
const ORG_CLOSED = "0b9c6c1e-0000-4000-8000-00000000000c";

/** users (by keycloak_sub) and organisations; the fake answers the guard's one query from them. */
const users = [
  { id: "u-alice", sub: "sub-alice", status: "active" }, // owns A
  { id: "u-bob", sub: "sub-bob", status: "active" }, // owns B
  { id: "u-member", sub: "sub-member", status: "active" }, // invited inside a product only: owns nothing in Core
  { id: "u-closed", sub: "sub-closed", status: "active" }, // owned only a closed organisation
];
const orgs = [
  { id: ORG_A, owner: "u-alice", status: "active" },
  { id: ORG_B, owner: "u-bob", status: "suspended" },
  { id: ORG_CLOSED, owner: "u-closed", status: "closed" },
];

function guard() {
  let queries = 0;
  const ds = {
    query: async (sql: string, params: string[]) => {
      queries++;
      const u = users.find((x) => x.sub === params[0] && x.status === "active");
      if (!u) return [];
      const isOwner = orgs.some((o) => o.owner === u.id && o.status !== "closed");
      const ownsOrg = sql.includes("o.id = $2") ? orgs.some((o) => o.id === params[1] && o.owner === u.id) : true;
      return [{ isOwner, ownsOrg }];
    },
  } as unknown as DataSource;
  return { guard: new OwnerGuard(ds), queries: () => queries };
}

const ctx = (user: Partial<AuthUser> | undefined, params: Record<string, string> = {}) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ user: user && { realm: "customer", roles: [], email: "x@y.z", ...user }, params }) }) }) as unknown as ExecutionContext;

const notAnOwner = (e: unknown) =>
  e instanceof ForbiddenException && (e.getResponse() as { code: string }).code === "NOT_AN_OWNER";

describe("OwnerGuard", () => {
  it("does not treat a proforma id as an organisation id", async () => {
    const proformaId = "11111111-1111-4111-8111-111111111111";
    assert.equal(await guard().guard.canActivate(ctx({ id: "sub-alice" }, { proformaId })), true);
    await assert.rejects(guard().guard.canActivate(ctx({ id: "sub-member" }, { proformaId })), notAnOwner);
  });

  it("lets an owner in (routes without an organisation id), with one query", async () => {
    const g = guard();
    assert.equal(await g.guard.canActivate(ctx({ id: "sub-alice" })), true);
    assert.equal(g.queries(), 1);
  });

  it("lets the owner read their own organisation's billing", async () => {
    assert.equal(await guard().guard.canActivate(ctx({ id: "sub-alice" }, { id: ORG_A })), true);
  });

  it("403 NOT_AN_OWNER for a signed-in user who owns no organisation (e.g. a product member)", async () => {
    await assert.rejects(guard().guard.canActivate(ctx({ id: "sub-member" })), notAnOwner);
  });

  it("an owner of only a closed organisation is not an owner", async () => {
    await assert.rejects(guard().guard.canActivate(ctx({ id: "sub-closed" })), notAnOwner);
  });

  it("the owner of organisation A cannot read organisation B's billing (403, same as an unknown id)", async () => {
    await assert.rejects(guard().guard.canActivate(ctx({ id: "sub-alice" }, { id: ORG_B })), notAnOwner);
    await assert.rejects(guard().guard.canActivate(ctx({ id: "sub-alice" }, { id: "0b9c6c1e-0000-4000-8000-0000000000ff" })), notAnOwner);
  });

  it("a malformed id is refused before any query (no 500 from Postgres)", async () => {
    const g = guard();
    await assert.rejects(g.guard.canActivate(ctx({ id: "sub-alice" }, { id: "../../etc" })), notAnOwner);
    assert.equal(g.queries(), 0);
  });

  it("refuses service tokens (no email), admin tokens, unknown users and anonymous requests", async () => {
    await assert.rejects(guard().guard.canActivate(ctx({ id: "sub-alice", email: undefined, azp: "kyb-api" })), notAnOwner);
    await assert.rejects(guard().guard.canActivate(ctx({ id: "sub-alice", realm: "admin" })), notAnOwner);
    await assert.rejects(guard().guard.canActivate(ctx({ id: "sub-nobody" })), notAnOwner);
    await assert.rejects(guard().guard.canActivate(ctx(undefined)), notAnOwner);
  });
});

describe("where OwnerGuard is applied", () => {
  // Imported here so the guard tests above do not depend on the controllers.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { GUARDS_METADATA } = require("@nestjs/common/constants") as { GUARDS_METADATA: string };
  const { OrganisationsController } = require("../../modules/organisations/organisations.controller");
  const { CheckoutController } = require("../../modules/checkout/checkout.controller");
  /* eslint-enable @typescript-eslint/no-require-imports */
  const guarded = (target: object) => ((Reflect.getMetadata(GUARDS_METADATA, target) ?? []) as unknown[]).includes(OwnerGuard);

  it("guards checkout and every per-organisation My Dashboard route", () => {
    assert.ok(guarded(CheckoutController), "checkout (class level)");
    for (const route of ["start", "subscriptions", "invoices"]) assert.ok(guarded(OrganisationsController.prototype[route]), route);
  });

  it("leaves GET/POST /v1/organisations open: a new user owns nothing yet and must be able to create one", () => {
    assert.ok(!guarded(OrganisationsController), "not on the class");
    for (const route of ["list", "create"]) assert.ok(!guarded(OrganisationsController.prototype[route]), route);
  });
});
