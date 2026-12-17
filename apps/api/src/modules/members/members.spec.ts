import "reflect-metadata";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ConflictException, ForbiddenException, HttpException } from "@nestjs/common";
import { renderMemberInvitationEmail } from "../mail/templates/member-invitation";
import { memberEvents } from "./member-events";
import { assertMayManage, type Change } from "./member-rules";
import { readMembersSource } from "./members.config";
import { MyOrganisationsQueryDto as MyOrgRoleProbe } from "../organisations/organisations.dto";
import { InvitationTokenDto, ProductInviteDto, UpdateMemberDto } from "./members.dto";

const codeOf = (fn: () => void) => {
  try {
    fn();
  } catch (e) {
    assert.ok(e instanceof HttpException);
    return { status: e.getStatus(), code: (e.getResponse() as { code?: string }).code };
  }
  return null;
};

const OWNER = { userId: "u-owner", role: "owner" as const };
const ADMIN = { userId: "u-admin", role: "admin" as const };
const OTHER_ADMIN = { userId: "u-admin2", role: "admin" as const };
const MEMBER = { userId: "u-member", role: "member" as const };

describe("member rules (who may change whom; MVP: owner and member only)", () => {
  const cases: [string, typeof OWNER | typeof ADMIN | typeof MEMBER, { userId: string; role: "owner" | "admin" | "member" }, Change, { status: number; code: string } | null][] = [
    ["owner changes a member's products", OWNER, MEMBER, { products: ["kyb"] }, null],
    ["owner deactivates a member", OWNER, MEMBER, { status: "deactivated" }, null],
    ["owner removes a member", OWNER, MEMBER, { remove: true }, null],
    ["owner removes an admin (one left in the database)", OWNER, ADMIN, { remove: true }, null],
    ["owner changes own products", OWNER, OWNER, { products: ["kyb"] }, null],
    ["owner changes own status", OWNER, OWNER, { status: "deactivated" }, { status: 403, code: "CANNOT_CHANGE_SELF" }],
    ["owner removes self", OWNER, OWNER, { remove: true }, { status: 403, code: "CANNOT_CHANGE_SELF" }],
    ["an admin removes a member: removing is the owner's alone", ADMIN, MEMBER, { remove: true }, { status: 403, code: "OWNER_ONLY" }],
    ["an admin removes another admin", ADMIN, OTHER_ADMIN, { remove: true }, { status: 403, code: "OWNER_ONLY" }],
    ["an admin removes the owner", ADMIN, OWNER, { remove: true }, { status: 409, code: "OWNER_IMMUTABLE" }],
    ["an admin changes a member's products", ADMIN, MEMBER, { products: ["kyb"] }, null],
    ["an admin deactivates a member", ADMIN, MEMBER, { status: "deactivated" }, null],
    ["an admin touches another admin", ADMIN, OTHER_ADMIN, { products: ["kyb"] }, { status: 403, code: "OWNER_ONLY" }],
    ["an admin deactivates the owner", ADMIN, OWNER, { status: "deactivated" }, { status: 409, code: "OWNER_IMMUTABLE" }],
    ["an admin changes own status", ADMIN, ADMIN, { status: "deactivated" }, { status: 403, code: "CANNOT_CHANGE_SELF" }],
  ];
  for (const [name, caller, target, change, expected] of cases) {
    it(`${name}: ${expected ? `${expected.status} ${expected.code}` : "allowed"}`, () => {
      assert.deepEqual(codeOf(() => assertMayManage(caller, target, change)), expected);
    });
  }

  it("uses the right exception classes", () => {
    assert.throws(() => assertMayManage(ADMIN, OWNER, { status: "deactivated" }), ConflictException);
    assert.throws(() => assertMayManage(ADMIN, MEMBER, { remove: true }), ForbiddenException);
  });
});

describe("member events (old ∪ new products)", () => {
  const s = (status: "active" | "deactivated" | "removed", products: string[], role: "owner" | "admin" | "member" = "member") => ({ status, role, products });

  it("[kyb, crm] -> [kyb, ws]: kyb updated, crm removed, ws added", () => {
    assert.deepEqual(memberEvents(s("active", ["crm", "kyb"]), s("active", ["kyb", "ws"])), [
      { product: "crm", type: "member.removed" },
      { product: "kyb", type: "member.updated" },
      { product: "ws", type: "member.added" },
    ]);
  });

  it("a new member: added to each product", () => {
    assert.deepEqual(memberEvents(null, s("active", ["kyb", "ws"])), [{ product: "kyb", type: "member.added" }, { product: "ws", type: "member.added" }]);
  });

  it("removed: member.removed to every product they had", () => {
    assert.deepEqual(memberEvents(s("active", ["kyb", "ws"]), s("removed", ["kyb", "ws"])), [{ product: "kyb", type: "member.removed" }, { product: "ws", type: "member.removed" }]);
  });

  it("deactivated: still known to the product, so member.updated (the product blocks them)", () => {
    assert.deepEqual(memberEvents(s("active", ["kyb"]), s("deactivated", ["kyb"])), [{ product: "kyb", type: "member.updated" }]);
  });

  it("a removed member who comes back: member.added", () => {
    assert.deepEqual(memberEvents(s("removed", ["kyb"]), s("active", ["kyb"])), [{ product: "kyb", type: "member.added" }]);
  });

  it("a role change: member.updated to each product; nothing changed: no event", () => {
    assert.deepEqual(memberEvents(s("active", ["kyb"], "member"), s("active", ["kyb"], "admin")), [{ product: "kyb", type: "member.updated" }]);
    assert.deepEqual(memberEvents(s("active", ["kyb"]), s("active", ["kyb"])), []);
  });
});

describe("members DTOs", () => {
  it("product invite: email lower-cased; role codes are only shape-checked (any code, up to 20, de-duplicated)", () => {
    const ok = ProductInviteDto.schema.safeParse({ email: "  Ana@Acme.TEST ", invitedByUserId: "0b9c6c1e-0000-4000-8000-000000000001", product: "kyb", productRoles: ["maker", "Checker.L2", "maker"] });
    assert.ok(ok.success);
    assert.deepEqual([ok.data?.email, ok.data?.productRoles], ["ana@acme.test", ["maker", "Checker.L2"]]);
    assert.deepEqual(ProductInviteDto.schema.safeParse({ email: "a@b.c", invitedByUserId: "0b9c6c1e-0000-4000-8000-000000000001", product: "kyb" }).data?.productRoles, []);
    assert.equal(ProductInviteDto.schema.safeParse({ email: "a@b.c", invitedByUserId: "not-a-uuid", product: "kyb", productRoles: [] }).success, false);
    assert.equal(ProductInviteDto.schema.safeParse({ email: "a@b.c", invitedByUserId: "0b9c6c1e-0000-4000-8000-000000000001", product: "kyb", productRoles: Array(21).fill("x").map((x, i) => x + i) }).success, false);
  });

  it("update: needs a version and a status or products change; no role field at all (a role in the request is refused)", () => {
    assert.equal(UpdateMemberDto.schema.safeParse({ version: 1 }).success, false);
    assert.equal(UpdateMemberDto.schema.safeParse({ status: "active" }).success, false);
    for (const role of ["owner", "admin", "member"]) {
      assert.equal(UpdateMemberDto.schema.safeParse({ version: 1, role }).success, false, role);
      assert.equal(UpdateMemberDto.schema.safeParse({ version: 1, products: ["kyb"], role }).success, false, `${role} with products`);
    }
    assert.equal(UpdateMemberDto.schema.safeParse({ version: 1, status: "removed" }).success, false);
    assert.ok(UpdateMemberDto.schema.safeParse({ version: 3, products: [] }).success);
  });

  it("token: exactly 43 base64url characters", () => {
    assert.ok(InvitationTokenDto.schema.safeParse({ token: "a".repeat(43) }).success);
    for (const bad of ["a".repeat(42), "a".repeat(44), `${"a".repeat(42)}=`, "../../etc/passwd"]) {
      assert.equal(InvitationTokenDto.schema.safeParse({ token: bad }).success, false, bad);
    }
  });

  it("/v1/me/organisations?role=: owner, admin and/or member; absent = legacy (owned only)", () => {
    assert.deepEqual(MyOrgRoleProbe.schema.safeParse({ role: "owner,admin,member" }).data?.role, ["owner", "admin", "member"]);
    assert.equal(MyOrgRoleProbe.schema.safeParse({}).data?.role, undefined);
    assert.equal(MyOrgRoleProbe.schema.safeParse({ role: "billing" }).success, false);
  });
});

describe("invitation email", () => {
  const d = {
    organisationName: "Acme <LLC>", inviterName: "Sara", inviteeEmail: "ana@acme.test", role: "admin" as const,
    productNames: ["DocFlow KYB", "Workspace"], acceptUrl: "https://my.docflow.ae/invite/accept#token=abc", expiresAt: "2026-12-23T08:00:00Z",
  };
  it("names the organisation, role and products, links to the accept page, escapes HTML", () => {
    const { subject, html, text } = renderMemberInvitationEmail(d);
    assert.equal(subject, "Sara invited you to Acme <LLC> on DocFlow");
    assert.ok(html.includes("Acme &lt;LLC&gt;") && !html.includes("Acme <LLC>"));
    assert.ok(html.includes('href="https://my.docflow.ae/invite/accept#token=abc"'));
    assert.ok(text.includes("as an admin, with access to DocFlow KYB, Workspace"));
    assert.ok(text.includes("23 December 2026"));
  });
  it("never puts a non-http link in the email", () => {
    const { html, text } = renderMemberInvitationEmail({ ...d, acceptUrl: "javascript:alert(1)" });
    assert.ok(!html.includes("javascript:") && !text.includes("javascript:"));
  });
});

describe("MEMBERS_SOURCE", () => {
  it("defaults to legacy; only legacy or core", () => {
    assert.equal(readMembersSource(undefined), "legacy");
    assert.equal(readMembersSource(" core "), "core");
    assert.throws(() => readMembersSource("members"), /MEMBERS_SOURCE/);
  });
});
