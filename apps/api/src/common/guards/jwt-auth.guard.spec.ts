import "reflect-metadata";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { Controller, ForbiddenException, Get, type INestApplication, Module, UnauthorizedException, VersioningType, type ExecutionContext } from "@nestjs/common";
import { APP_GUARD, NestFactory, Reflector } from "@nestjs/core";
import { exportJWK, generateKeyPair, SignJWT, type JWK, type KeyLike } from "jose";
import { Public } from "../decorators/public.decorator";
import { Roles } from "../../modules/auth/roles.decorator";
import { KeycloakJwtService } from "../../modules/auth/keycloak-jwt.service";
import type { AuthUser } from "../../modules/auth/auth.types";
import { JwtAuthGuard } from "./jwt-auth.guard";

/**
 * Security tests for the global token guard, with real RS256 tokens and a local JWKS server standing in for Keycloak.
 * Covers forged, unsigned, expired, wrong-issuer and wrong-audience tokens, realm separation and roles, and the
 * route matching that decides which realm a path belongs to (checked against a real Nest + Express app).
 */

let jwks: Server;
let base: string;
let customerKey: KeyLike;
let adminKey: KeyLike;
let attackerKey: KeyLike;
let jwt: KeycloakJwtService;
const keys: Record<string, JWK[]> = {};

const issuer = (realm: string) => `${base}/realms/${realm}`;

async function token(
  key: KeyLike,
  claims: Record<string, unknown>,
  o: { iss?: string; aud?: string | string[]; exp?: string | number; kid?: string } = {},
): Promise<string> {
  // Keycloak access tokens carry typ "Bearer"; a test can override it (ID token: "ID", refresh token: "Refresh").
  return new SignJWT({ typ: "Bearer", ...claims })
    .setProtectedHeader({ alg: "RS256", kid: o.kid ?? "k1" })
    .setIssuer(o.iss ?? issuer("docflow"))
    .setAudience(o.aud ?? "core-api")
    .setSubject(String(claims.sub ?? "sub-alice"))
    .setIssuedAt()
    .setExpirationTime(o.exp ?? "5m")
    .sign(key);
}

const customer = (claims: Record<string, unknown> = {}) =>
  token(customerKey, { email: "alice@acme.test", email_verified: true, azp: "core-store", ...claims });
const staff = (roles: string[]) =>
  token(adminKey, { email: "ops@docflow.test", realm_access: { roles } }, { iss: issuer("docflow-admin") });

/** A fake ExecutionContext for one request. */
function ctx(path: string, authorization?: string, meta: { isPublic?: boolean; roles?: string[] } = {}) {
  const req: { path: string; headers: Record<string, string>; user?: AuthUser } = {
    path,
    headers: authorization ? { authorization } : {},
  };
  const handler = () => undefined;
  if (meta.isPublic) Reflect.defineMetadata("isPublic", true, handler);
  if (meta.roles) Reflect.defineMetadata("roles", meta.roles, handler);
  const context = {
    getType: () => "http",
    getHandler: () => handler,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  return { context, req };
}

const guard = () => new JwtAuthGuard(new Reflector(), jwt);

before(async () => {
  const [c, a, x] = await Promise.all([generateKeyPair("RS256"), generateKeyPair("RS256"), generateKeyPair("RS256")]);
  customerKey = c.privateKey;
  adminKey = a.privateKey;
  attackerKey = x.privateKey;
  keys["/realms/docflow/protocol/openid-connect/certs"] = [{ ...(await exportJWK(c.publicKey)), kid: "k1", alg: "RS256", use: "sig" }];
  keys["/realms/docflow-admin/protocol/openid-connect/certs"] = [{ ...(await exportJWK(a.publicKey)), kid: "k1", alg: "RS256", use: "sig" }];

  jwks = createServer((req, res) => {
    const set = keys[req.url ?? ""];
    res.writeHead(set ? 200 : 404, { "content-type": "application/json" });
    res.end(JSON.stringify(set ? { keys: set } : {}));
  });
  await new Promise<void>((r) => jwks.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(jwks.address() as AddressInfo).port}`;

  const cfg = {
    audience: "core-api",
    customer: { realm: "docflow", issuer: issuer("docflow") },
    admin: { realm: "docflow-admin", issuer: issuer("docflow-admin") },
  };
  jwt = new KeycloakJwtService({ ...cfg, staffMfa: { enforced: false, requiredAcr: "mfa" } });
});

after(() => new Promise<void>((r) => jwks.close(() => r())));

describe("JwtAuthGuard: token checks", () => {
  it("accepts a valid customer token on a customer route and ignores any roles in it", async () => {
    const { context, req } = ctx("/api/v1/organisations", `Bearer ${await customer({ realm_access: { roles: ["platform_admin"] } })}`);
    assert.equal(await guard().canActivate(context), true);
    assert.equal(req.user?.realm, "customer");
    assert.equal(req.user?.email, "alice@acme.test");
    assert.deepEqual(req.user?.roles, [], "customer-realm roles must never be trusted");
  });

  it("lets @Public() routes through without a token", async () => {
    assert.equal(await guard().canActivate(ctx("/api/v1/public/plans", undefined, { isPublic: true }).context), true);
  });

  for (const [name, header] of [
    ["no Authorization header", undefined],
    ["a non-Bearer scheme", "Basic YWxpY2U6c2VjcmV0"],
    ["an empty bearer token", "Bearer "],
    ["garbage", "Bearer not.a.jwt"],
  ] as const) {
    it(`rejects ${name} with 401`, async () => {
      await assert.rejects(guard().canActivate(ctx("/api/v1/organisations", header).context), UnauthorizedException);
    });
  }

  it("rejects an unsigned alg=none token with 401", async () => {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const forged = `${b64({ alg: "none", typ: "JWT" })}.${b64({ iss: issuer("docflow"), aud: "core-api", sub: "x", exp: now + 300 })}.`;
    await assert.rejects(guard().canActivate(ctx("/api/v1/organisations", `Bearer ${forged}`).context), UnauthorizedException);
  });

  it("rejects a token signed with a key that is not in the realm's JWKS (forged) with 401", async () => {
    const forged = await token(attackerKey, { email: "alice@acme.test" });
    await assert.rejects(guard().canActivate(ctx("/api/v1/organisations", `Bearer ${forged}`).context), UnauthorizedException);
  });

  it("rejects a customer-realm key used to sign an admin-realm token with 401", async () => {
    const forged = await token(customerKey, { realm_access: { roles: ["platform_admin"] } }, { iss: issuer("docflow-admin") });
    await assert.rejects(guard().canActivate(ctx("/api/v1/admin/products", `Bearer ${forged}`).context), UnauthorizedException);
  });

  it("rejects an expired token with 401", async () => {
    const expired = await token(customerKey, {}, { exp: Math.floor(Date.now() / 1000) - 60 });
    await assert.rejects(guard().canActivate(ctx("/api/v1/organisations", `Bearer ${expired}`).context), UnauthorizedException);
  });

  it("rejects a token for another audience (e.g. a token meant for kyb-api only) with 401", async () => {
    const other = await token(customerKey, {}, { aud: "kyb-api" });
    await assert.rejects(guard().canActivate(ctx("/api/v1/organisations", `Bearer ${other}`).context), UnauthorizedException);
  });

  it("rejects a token from an unknown issuer (another Keycloak realm or server) with 401", async () => {
    const other = await token(customerKey, {}, { iss: issuer("master") });
    await assert.rejects(guard().canActivate(ctx("/api/v1/organisations", `Bearer ${other}`).context), UnauthorizedException);
  });
});

describe("JwtAuthGuard: realm separation and roles", () => {
  it("refuses a customer token on /admin with 403", async () => {
    await assert.rejects(guard().canActivate(ctx("/api/v1/admin/products", `Bearer ${await customer()}`).context), ForbiddenException);
  });

  it("refuses a staff token on a customer route with 403", async () => {
    await assert.rejects(guard().canActivate(ctx("/api/v1/organisations", `Bearer ${await staff(["platform_admin"])}`).context), ForbiddenException);
  });

  it("refuses a staff token without platform_admin or support on /admin with 403", async () => {
    await assert.rejects(guard().canActivate(ctx("/api/v1/admin/products", `Bearer ${await staff(["offline_access"])}`).context), ForbiddenException);
  });

  it("accepts support on a default /admin route", async () => {
    assert.equal(await guard().canActivate(ctx("/api/v1/admin/products", `Bearer ${await staff(["support"])}`).context), true);
  });

  it("refuses support on a @Roles('platform_admin') route with 403", async () => {
    const { context } = ctx("/api/v1/admin/products", `Bearer ${await staff(["support"])}`, { roles: ["platform_admin"] });
    await assert.rejects(guard().canActivate(context), ForbiddenException);
  });

  it("accepts platform_admin on a @Roles('platform_admin') route", async () => {
    const { context } = ctx("/api/v1/admin/products", `Bearer ${await staff(["platform_admin"])}`, { roles: ["platform_admin"] });
    assert.equal(await guard().canActivate(context), true);
  });
});

describe("JwtAuthGuard: admin path matching in a real Nest + Express app", () => {
  @Controller({ path: "admin/products", version: "1" })
  class AdminProductsController {
    @Get()
    list() {
      return { area: "admin" };
    }
  }

  @Controller({ path: "public/ping", version: "1" })
  @Public()
  class PublicController {
    @Get()
    ping() {
      return { ok: true };
    }
  }

  let app: INestApplication;
  let url: string;

  before(async () => {
    @Module({
      controllers: [AdminProductsController, PublicController],
      providers: [{ provide: APP_GUARD, useFactory: () => new JwtAuthGuard(new Reflector(), jwt) }],
    })
    class TestModule {}

    app = await NestFactory.create(TestModule, { logger: false });
    app.setGlobalPrefix("api");
    app.enableVersioning({ type: VersioningType.URI });
    await app.listen(0, "127.0.0.1");
    url = await app.getUrl();
  });

  after(() => app.close());

  const get = async (path: string, bearer?: string) =>
    (await fetch(`${url}${path}`, { headers: bearer ? { authorization: `Bearer ${bearer}` } : {} })).status;

  it("serves the admin route to staff", async () => {
    assert.equal(await get("/api/v1/admin/products", await staff(["support"])), 200);
  });

  for (const path of [
    "/api/v1/admin/products",
    "/api/v1/ADMIN/products",
    "/api/v1/Admin/products",
    "/api/V1/admin/products",
    "/API/v1/admin/products",
    "/api/v1/admin/products/",
    "/api/v1/%61dmin/products",
    "/api/v1//admin/products",
  ]) {
    it(`never lets a customer token reach the admin handler via ${path}`, async () => {
      const status = await get(path, await customer());
      assert.notEqual(status, 200, `customer token got ${status} on ${path}`);
    });
  }
});
