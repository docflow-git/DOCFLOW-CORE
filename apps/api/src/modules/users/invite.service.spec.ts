import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConflictException, ForbiddenException, UnprocessableEntityException } from "@nestjs/common";
import { QueryFailedError } from "typeorm";
import type { AuthUser } from "../auth/auth.types";
import type { KcUser } from "../staff/keycloak-admin.service";
import { InviteUserDto } from "./invite.dto";
import { INVITE_ACTIONS, INVITE_LIFESPAN_SECONDS, InviteService, isInsideAppUrl } from "./invite.service";

const caller: AuthUser = { id: "sa-1", realm: "customer", azp: "crm-api", roles: [] };
const workspace = { code: "workspace", appUrl: "https://crm.docflow.ae", keycloakClientId: "crm-web" };
const dto = { email: "new@acme.ae", firstName: "Sara", lastName: "Hassan", redirectUri: "https://crm.docflow.ae/welcome" };

/** In-memory stand-ins: a products lookup, a users table, and a Keycloak that records every change made to it. */
function setup(o: { product?: object | null; kcUser?: KcUser; hasPassword?: boolean; coreUserId?: string; createReturns?: string | undefined; sendFails?: boolean; insertError?: Error } = {}) {
  const calls: string[] = [];
  const inserted: unknown[][] = [];
  let kcUser = o.kcUser;
  const ds = {
    query: async (sql: string, params: unknown[]) => {
      if (/FROM products/.test(sql)) { calls.push(`product:${params[0]}`); return o.product === null ? [] : [o.product ?? workspace]; }
      if (/^\s*SELECT id FROM users/.test(sql)) return o.coreUserId ? [{ id: o.coreUserId }] : [];
      if (/INSERT INTO users/.test(sql)) { if (o.insertError) throw o.insertError; inserted.push(params); return [{ id: "core-new" }]; }
      throw new Error(`unexpected sql ${sql}`);
    },
  };
  const kc = {
    findByEmail: async () => kcUser,
    hasPassword: async (id: string) => { calls.push(`credentials:${id}`); return o.hasPassword ?? true; },
    createCustomerUser: async (u: unknown) => {
      calls.push(`create:${JSON.stringify(u)}`);
      if ("createReturns" in o && o.createReturns === undefined) { kcUser = { id: "kc-race", email: dto.email, emailVerified: false }; return undefined; }
      return o.createReturns ?? "kc-new";
    },
    executeActionsEmail: async (id: string, args: unknown) => {
      calls.push(`email:${id}:${JSON.stringify(args)}`);
      if (o.sendFails) throw new Error("smtp down");
    },
    deleteUser: async (id: string) => { calls.push(`delete:${id}`); },
  };
  return { svc: new InviteService(ds as never, kc as never), calls, inserted };
}

describe("isInsideAppUrl", () => {
  it("accepts the app url itself and pages under it", () => {
    assert.equal(isInsideAppUrl("https://crm.docflow.ae", "https://crm.docflow.ae"), true);
    assert.equal(isInsideAppUrl("https://crm.docflow.ae/", "https://crm.docflow.ae"), true);
    assert.equal(isInsideAppUrl("https://crm.docflow.ae/welcome?x=1", "https://crm.docflow.ae/"), true);
    assert.equal(isInsideAppUrl("https://docflow.ae/crm/welcome", "https://docflow.ae/crm"), true);
  });
  it("rejects look-alike hosts, other origins, other paths and credentials", () => {
    assert.equal(isInsideAppUrl("https://crm.docflow.ae.evil.com/x", "https://crm.docflow.ae"), false);
    assert.equal(isInsideAppUrl("https://crm.docflow.ae@evil.com/x", "https://crm.docflow.ae"), false);
    assert.equal(isInsideAppUrl("https://user:pw@crm.docflow.ae/x", "https://crm.docflow.ae"), false);
    assert.equal(isInsideAppUrl("http://crm.docflow.ae/x", "https://crm.docflow.ae"), false);
    assert.equal(isInsideAppUrl("https://docflow.ae/crm-evil", "https://docflow.ae/crm"), false);
    assert.equal(isInsideAppUrl("https://docflow.ae/other", "https://docflow.ae/crm"), false);
    assert.equal(isInsideAppUrl("javascript:alert(1)", "https://crm.docflow.ae"), false);
    assert.equal(isInsideAppUrl("not a url", "https://crm.docflow.ae"), false);
  });
});

describe("InviteUserDto", () => {
  const parse = (b: object) => InviteUserDto.schema.parse(b);
  it("trims and lowercases the email", () => assert.equal(parse({ ...dto, email: "  New@Acme.AE " }).email, "new@acme.ae"));
  it("rejects a bad email, missing names and a non-url redirect", () => {
    assert.throws(() => parse({ ...dto, email: "nope" }));
    assert.throws(() => parse({ ...dto, firstName: " " }));
    assert.throws(() => parse({ ...dto, lastName: undefined }));
    assert.throws(() => parse({ ...dto, redirectUri: "/relative" }));
  });
});

describe("InviteService.invite", () => {
  it("a client no product owns is forbidden", async () => {
    await assert.rejects(setup({ product: null }).svc.invite(caller, dto), ForbiddenException);
  });
  it("finds the product by the token's azp", async () => {
    const { svc, calls } = setup();
    await svc.invite(caller, dto);
    assert.equal(calls[0], "product:crm-api");
  });
  it("a redirect outside the product's app_url is refused before anything is created", async () => {
    const { svc, calls } = setup();
    await assert.rejects(svc.invite(caller, { ...dto, redirectUri: "https://crm.docflow.ae.evil.com/x" }), UnprocessableEntityException);
    assert.ok(!calls.some((c) => c.startsWith("create:")));
  });

  it("new person: creates the account, emails UPDATE_PASSWORD only (email code on first sign-in) for 72h, adds the Core row", async () => {
    const { svc, calls, inserted } = setup();
    assert.deepEqual(await svc.invite(caller, dto), { userId: "core-new", isNew: true, emailed: true });
    assert.equal(calls[1], `create:${JSON.stringify({ email: dto.email, firstName: "Sara", lastName: "Hassan" })}`);
    assert.deepEqual(INVITE_ACTIONS, ["UPDATE_PASSWORD"]);
    assert.equal(INVITE_LIFESPAN_SECONDS, 259200);
    assert.equal(calls[2], `email:kc-new:${JSON.stringify({ actions: INVITE_ACTIONS, clientId: "crm-web", redirectUri: dto.redirectUri, lifespanSeconds: 259200 })}`);
    assert.deepEqual(inserted[0], ["kc-new", dto.email, false, "Sara", "Hassan"]);
  });

  it("existing Keycloak user: nothing changes in Keycloak, isNew is false, the Core row is created if missing", async () => {
    const { svc, calls, inserted } = setup({ kcUser: { id: "kc-old", email: dto.email, emailVerified: true } });
    assert.deepEqual(await svc.invite(caller, dto), { userId: "core-new", isNew: false, emailed: false });
    assert.ok(!calls.some((c) => /^(create|email|delete):/.test(c)), calls.join("|"));
    assert.deepEqual(inserted[0], ["kc-old", dto.email, true, "Sara", "Hassan"]);
  });
  it("existing user with a Core row: the row is returned as it is, nothing is written", async () => {
    const { svc, calls, inserted } = setup({ kcUser: { id: "kc-old", email: dto.email }, coreUserId: "core-123" });
    assert.deepEqual(await svc.invite(caller, dto), { userId: "core-123", isNew: false, emailed: false });
    assert.equal(inserted.length, 0);
    assert.ok(!calls.some((c) => /^(create|email|delete):/.test(c)));
  });

  it("if the email cannot be sent the new account is removed again, and the error is raised", async () => {
    const { svc, calls, inserted } = setup({ sendFails: true });
    await assert.rejects(svc.invite(caller, dto), /smtp down/);
    assert.ok(calls.includes("delete:kc-new"));
    assert.equal(inserted.length, 0);
  });
  it("two invites racing for the same address: the loser treats the person as existing and sends nothing", async () => {
    const { svc, calls } = setup({ createReturns: undefined });
    assert.deepEqual(await svc.invite(caller, dto), { userId: "core-new", isNew: false, emailed: false });
    assert.ok(!calls.some((c) => c.startsWith("email:")));
  });
  it("an email already used by another Core account is a 409", async () => {
    const err = Object.assign(new QueryFailedError("q", [], { code: "23505" } as never), { driverError: { code: "23505" } });
    await assert.rejects(setup({ insertError: err }).svc.invite(caller, dto), ConflictException);
  });
  it("the reply holds only userId, isNew and emailed (never a link)", async () => {
    assert.deepEqual(Object.keys(await setup().svc.invite(caller, dto)).sort(), ["emailed", "isNew", "userId"]);
  });

  it("invited before but no password yet: a fresh 72h set-password link is emailed, the account is kept as it is", async () => {
    const { svc, calls, inserted } = setup({ kcUser: { id: "kc-pending", email: dto.email, emailVerified: false }, hasPassword: false });
    assert.deepEqual(await svc.invite(caller, dto), { userId: "core-new", isNew: false, emailed: true });
    assert.ok(calls.includes("credentials:kc-pending"));
    assert.ok(calls.includes(`email:kc-pending:${JSON.stringify({ actions: INVITE_ACTIONS, clientId: "crm-web", redirectUri: dto.redirectUri, lifespanSeconds: 259200 })}`));
    assert.ok(!calls.some((c) => /^(create|delete):/.test(c)), calls.join("|"));
    assert.equal(inserted.length, 1);
  });
  it("no password yet and the email fails: the error is raised and the existing account is not deleted", async () => {
    const { svc, calls } = setup({ kcUser: { id: "kc-pending", email: dto.email }, hasPassword: false, sendFails: true });
    await assert.rejects(svc.invite(caller, dto), /smtp down/);
    assert.ok(!calls.some((c) => c.startsWith("delete:")));
  });
});
