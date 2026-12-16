import "reflect-metadata";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, it } from "node:test";
import { ForbiddenException, UnauthorizedException, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { exportJWK, generateKeyPair, SignJWT, type JWK, type KeyLike } from "jose";
import { KeycloakJwtService } from "../../modules/auth/keycloak-jwt.service";
import type { AuthUser } from "../../modules/auth/auth.types";
import { JwtAuthGuard } from "./jwt-auth.guard";

/**
 * Token guard: algorithm and token-type pinning (audit A6) and staff MFA (STAFF_MFA_ENFORCED: /admin/* needs acr "mfa").
 * Real RS256 tokens and a local JWKS server stand in for Keycloak.
 */

let jwks: Server;
let base: string;
let customerKey: KeyLike;
let adminKey: KeyLike;
let attackerKey: KeyLike;
let jwt: KeycloakJwtService;
/** Same verifier with STAFF_MFA_ENFORCED on. */
let jwtMfa: KeycloakJwtService;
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
const staff = (roles: string[], claims: Record<string, unknown> = {}) =>
  token(adminKey, { email: "ops@docflow.test", realm_access: { roles }, ...claims }, { iss: issuer("docflow-admin") });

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
const mfaGuard = () => new JwtAuthGuard(new Reflector(), jwtMfa);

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
  jwtMfa = new KeycloakJwtService({ ...cfg, staffMfa: { enforced: true, requiredAcr: "mfa" } });
});

after(() => new Promise<void>((r) => jwks.close(() => r())));

describe("JwtAuthGuard: algorithm and token type", () => {
  it("rejects a validly signed token with another algorithm (RS384) with 401: only RS256 is accepted", async () => {
    const rs384 = await new SignJWT({ typ: "Bearer", email: "alice@acme.test" })
      .setProtectedHeader({ alg: "RS384", kid: "k1" })
      .setIssuer(issuer("docflow")).setAudience("core-api").setSubject("sub-alice").setIssuedAt().setExpirationTime("5m")
      .sign(customerKey);
    await assert.rejects(guard().canActivate(ctx("/api/v1/organisations", `Bearer ${rs384}`).context), UnauthorizedException);
  });

  for (const typ of ["ID", "Refresh", undefined]) {
    it(`rejects a token whose typ is ${JSON.stringify(typ)} (not an access token) with 401`, async () => {
      const t = await token(customerKey, { typ });
      await assert.rejects(guard().canActivate(ctx("/api/v1/organisations", `Bearer ${t}`).context), UnauthorizedException);
    });
  }
});

describe("JwtAuthGuard: staff MFA (STAFF_MFA_ENFORCED)", () => {
  const reason = async (p: Promise<unknown>) => {
    try {
      await p;
    } catch (e) {
      assert.ok(e instanceof ForbiddenException, `expected 403, got ${e}`);
      return (e.getResponse() as { code?: string }).code;
    }
    assert.fail("expected the guard to refuse");
  };

  it("refuses a staff token without acr (password only) with 403 MFA_REQUIRED", async () => {
    assert.equal(await reason(mfaGuard().canActivate(ctx("/api/v1/admin/products", `Bearer ${await staff(["platform_admin"])}`).context)), "MFA_REQUIRED");
  });

  it("refuses a staff token with acr \"pwd\" (level 1) with 403 MFA_REQUIRED, also on /admin/me", async () => {
    const t = await staff(["support"], { acr: "pwd" });
    assert.equal(await reason(mfaGuard().canActivate(ctx("/api/v1/admin/products", `Bearer ${t}`).context)), "MFA_REQUIRED");
    assert.equal(await reason(mfaGuard().canActivate(ctx("/api/v1/admin/me", `Bearer ${t}`).context)), "MFA_REQUIRED");
  });

  for (const acr of ["1", "0", "MFA", "mfa ", 2]) {
    it(`refuses acr ${JSON.stringify(acr)}: only the exact value "mfa" counts`, async () => {
      assert.equal(await reason(mfaGuard().canActivate(ctx("/api/v1/admin/products", `Bearer ${await staff(["platform_admin"], { acr })}`).context)), "MFA_REQUIRED");
    });
  }

  it("accepts a staff token with acr \"mfa\"", async () => {
    const { context, req } = ctx("/api/v1/admin/products", `Bearer ${await staff(["platform_admin"], { acr: "mfa" })}`, { roles: ["platform_admin"] });
    assert.equal(await mfaGuard().canActivate(context), true);
    assert.equal(req.user?.realm, "admin");
  });

  it("checks the role before MFA: support with acr \"mfa\" still gets 403 on a platform_admin route (not MFA_REQUIRED)", async () => {
    const { context } = ctx("/api/v1/admin/products", `Bearer ${await staff(["support"], { acr: "mfa" })}`, { roles: ["platform_admin"] });
    assert.notEqual(await reason(mfaGuard().canActivate(context)), "MFA_REQUIRED");
  });

  it("does not touch customer routes: a customer token without acr is still accepted", async () => {
    assert.equal(await mfaGuard().canActivate(ctx("/api/v1/organisations", `Bearer ${await customer()}`).context), true);
  });

  it("is off when STAFF_MFA_ENFORCED is false: a password-only staff token is accepted", async () => {
    assert.equal(await guard().canActivate(ctx("/api/v1/admin/products", `Bearer ${await staff(["support"], { acr: "pwd" })}`).context), true);
  });
});
