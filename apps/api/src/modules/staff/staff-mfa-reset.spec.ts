import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ForbiddenException, NotFoundException } from "@nestjs/common";
import type { DataSource, Repository } from "typeorm";
import type { AuthUser } from "../auth/auth.types";
import type { KcUser, KeycloakAdminService } from "./keycloak-admin.service";
import { ResetStaffMfaDto } from "./staff.dto";
import type { StaffInvitation } from "./staff-invitation.entity";
import { StaffService } from "./staff.service";

const ACTOR: AuthUser = { id: "admin-1", realm: "admin", email: "boss@docflow.test", roles: ["platform_admin"] };
const TARGET = "staff-2";

function setup(o: { user?: KcUser | undefined; roles?: string[]; otp?: number; failOn?: string } = {}) {
  const calls: string[] = [];
  const audits: unknown[][] = [];
  const step = (name: string) => {
    calls.push(name);
    if (o.failOn === name) throw new Error(`${name} failed`);
  };
  const kc = {
    getUser: async (id: string) => { step(`getUser:${id}`); return "user" in o ? o.user : { id, email: "lost@docflow.test" }; },
    realmRoles: async () => { step("realmRoles"); return o.roles ?? ["support"]; },
    removeOtpCredentials: async () => { step("removeOtp"); return o.otp ?? 1; },
    addRequiredAction: async (_id: string, action: string) => step(`addRequiredAction:${action}`),
    logoutUser: async () => step("logout"),
  } as unknown as KeycloakAdminService;
  const ds = { query: async (_sql: string, params: unknown[]) => { audits.push(params); return []; } } as unknown as DataSource;
  const svc = new StaffService(kc, ds, {} as Repository<StaffInvitation>);
  return { svc, calls, audits };
}

describe("StaffService.resetMfa", () => {
  it("removes the TOTP, requires a new one, ends the sessions, then writes staff.mfa_reset with the reason", async () => {
    const { svc, calls, audits } = setup({ otp: 2 });
    const res = await svc.resetMfa(ACTOR, TARGET, "Lost phone, confirmed on a video call");
    assert.deepEqual(res, { removedCredentials: 2, sessionsEnded: true });
    assert.deepEqual(calls, [`getUser:${TARGET}`, "realmRoles", "removeOtp", "addRequiredAction:CONFIGURE_TOTP", "logout"]);
    assert.equal(audits.length, 1);
    const [actorId, actorEmail, action, targetId, changes, metadata] = audits[0]!;
    assert.deepEqual([actorId, actorEmail, action, targetId, changes], [ACTOR.id, ACTOR.email, "staff.mfa_reset", TARGET, "{}"]);
    assert.deepEqual(JSON.parse(metadata as string), { email: "lost@docflow.test", reason: "Lost phone, confirmed on a video call", removedCredentials: 2 });
  });

  it("never resets your own MFA (403 MFA_RESET_SELF) and calls nothing", async () => {
    const { svc, calls, audits } = setup();
    await assert.rejects(svc.resetMfa(ACTOR, ACTOR.id, "I lost my own phone"), (e: unknown) => {
      assert.ok(e instanceof ForbiddenException);
      assert.equal((e.getResponse() as { code: string }).code, "MFA_RESET_SELF");
      return true;
    });
    assert.deepEqual(calls, []);
    assert.equal(audits.length, 0);
  });

  it("404 for an unknown user", async () => {
    const { svc, calls } = setup({ user: undefined });
    await assert.rejects(svc.resetMfa(ACTOR, TARGET, "Lost phone, confirmed"), NotFoundException);
    assert.ok(!calls.includes("removeOtp"));
  });

  it("404 for a realm user without a staff role (e.g. the core-admin-api service account): nothing is changed", async () => {
    const { svc, calls, audits } = setup({ roles: ["default-roles-docflow-admin"] });
    await assert.rejects(svc.resetMfa(ACTOR, TARGET, "Lost phone, confirmed"), NotFoundException);
    assert.ok(!calls.includes("removeOtp"));
    assert.equal(audits.length, 0);
  });

  it("a failure in Keycloak stops before the audit entry (nothing is recorded as done that was not done)", async () => {
    const { svc, audits } = setup({ failOn: "logout" });
    await assert.rejects(svc.resetMfa(ACTOR, TARGET, "Lost phone, confirmed"), /logout failed/);
    assert.equal(audits.length, 0);
  });
});

describe("ResetStaffMfaDto", () => {
  const schema = (ResetStaffMfaDto as unknown as { schema: { safeParse: (v: unknown) => { success: boolean; data?: { reason: string } } } }).schema;

  it("requires a reason of 10 to 500 characters, trimmed", () => {
    assert.equal(schema.safeParse({}).success, false);
    assert.equal(schema.safeParse({ reason: "   lost    " }).success, false);
    assert.equal(schema.safeParse({ reason: "x".repeat(501) }).success, false);
    assert.equal(schema.safeParse({ reason: "  Lost phone, confirmed  " }).data?.reason, "Lost phone, confirmed");
  });
});
