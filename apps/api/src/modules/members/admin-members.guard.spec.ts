import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ForbiddenException, type ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { JwtAuthGuard } from "../../common/guards/jwt-auth.guard";
import type { KeycloakJwtService } from "../auth/keycloak-jwt.service";
import { AdminMembersController } from "./admin-members.controller";
import { StaffRemoveMemberDto } from "./members.dto";

/**
 * Who may call the Core Admin member routes, checked with the real global guard and the controller's real @Roles metadata.
 * The token itself is already verified (signature, issuer, ...) in jwt-auth.guard.spec.ts; here verify() just returns it.
 */
const ORG = "0b9c6c1e-0000-4000-8000-000000000001";
const PATHS: Record<string, string> = {
  list: `/api/v1/admin/organisations/${ORG}/members`,
  listInvitations: `/api/v1/admin/organisations/${ORG}/invitations`,
  resend: `/api/v1/admin/organisations/${ORG}/invitations/x/resend`,
  revoke: `/api/v1/admin/organisations/${ORG}/invitations/x`,
  remove: `/api/v1/admin/organisations/${ORG}/members/x`,
};
const READS = ["list", "listInvitations"];
const WRITES = ["resend", "revoke", "remove"];

function guard(roles: string[], acr = "mfa") {
  const jwt = {
    staffMfa: { enforced: true, requiredAcr: "mfa" },
    verify: async () => ({ realm: "admin", payload: { sub: "staff-1", email: "ops@docflow.test", acr, realm_access: { roles } } }),
  } as unknown as KeycloakJwtService;
  return new JwtAuthGuard(new Reflector(), jwt);
}

function ctx(method: string): ExecutionContext {
  const req = { path: PATHS[method], headers: { authorization: "Bearer t" } };
  return {
    getType: () => "http",
    getHandler: () => (AdminMembersController.prototype as unknown as Record<string, unknown>)[method],
    getClass: () => AdminMembersController,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return "allowed";
  } catch (e) {
    assert.ok(e instanceof ForbiddenException, String(e));
    return (e.getResponse() as { code?: string }).code ?? "403";
  }
};

describe("Core Admin member routes: who may call them", () => {
  for (const m of READS) {
    it(`support and platform_admin can read (${m})`, async () => {
      assert.equal(await code(guard(["support"]).canActivate(ctx(m))), "allowed");
      assert.equal(await code(guard(["platform_admin"]).canActivate(ctx(m))), "allowed");
    });
  }
  for (const m of WRITES) {
    it(`support gets 403 on ${m}; platform_admin may`, async () => {
      assert.equal(await code(guard(["support"]).canActivate(ctx(m))), "403");
      assert.equal(await code(guard(["platform_admin"]).canActivate(ctx(m))), "allowed");
    });
  }
  it("staff MFA applies here too: a password-only token gets 403 MFA_REQUIRED, even to read", async () => {
    assert.equal(await code(guard(["platform_admin"], "pwd").canActivate(ctx("list"))), "MFA_REQUIRED");
  });
  it("a staff member without a staff role gets 403", async () => {
    assert.equal(await code(guard(["offline_access"]).canActivate(ctx("list"))), "403");
  });

  it("remove needs a reason of 10 to 500 characters", () => {
    assert.equal(StaffRemoveMemberDto.schema.safeParse({}).success, false);
    assert.equal(StaffRemoveMemberDto.schema.safeParse({ reason: "   spam    " }).success, false);
    assert.equal(StaffRemoveMemberDto.schema.safeParse({ reason: "x".repeat(501) }).success, false);
    assert.equal(StaffRemoveMemberDto.schema.safeParse({ reason: "  Requested by the owner by phone  " }).data?.reason, "Requested by the owner by phone");
  });
});
