import { describe, expect, it } from "vitest";
import type { Member } from "@/lib/members";
import { canRemove, leftText, ROLE_TEXT, seatsLeft } from "./member-ui";

const m = (role: Member["role"], email: string, o: Partial<Member> = {}): Member => ({
  userId: email, email, firstName: null, lastName: null, role, status: "active", isOwner: role === "owner", products: [], joinedAt: "2026-12-01T00:00:00Z", version: 1, ...o,
});
const OWNER = { role: "owner" as const, email: "boss@acme.test" };
const ADMIN = { role: "admin" as const, email: "adm@acme.test" };
const MEMBER = { role: "member" as const, email: "plain@acme.test" };

describe("Remove from organisation: owner only, shown only where the API allows it", () => {
  it("the owner removes members (and an admin left in the database), never the owner row, never a removed row", () => {
    expect(canRemove(OWNER, m("member", "x@acme.test"))).toBe(true);
    expect(canRemove(OWNER, m("admin", "a2@acme.test"))).toBe(true);
    expect(canRemove(OWNER, m("owner", "boss@acme.test"))).toBe(false);
    expect(canRemove(OWNER, m("member", "x@acme.test", { status: "removed" }))).toBe(false);
  });
  it("nobody else removes anyone (admins included)", () => {
    expect(canRemove(ADMIN, m("member", "x@acme.test"))).toBe(false);
    expect(canRemove(MEMBER, m("member", "x@acme.test"))).toBe(false);
  });
  it("roles shown: Owner and Member only", () => {
    expect([ROLE_TEXT.owner, ROLE_TEXT.admin, ROLE_TEXT.member]).toEqual(["Owner", "Member", "Member"]);
  });
  it("seats left", () => {
    expect(seatsLeft({ product: "kyb", live: true, limit: 5, used: 3 })).toBe(2);
    expect(leftText({ product: "kyb", live: true, limit: 3, used: 3 })).toBe("No seats left");
    expect(leftText({ product: "kyb", live: true, limit: null, used: 9 })).toBe("Unlimited seats");
  });
});

describe("personName", () => {
  it("an email in the name fields is not a name: falls back to the email's local part", async () => {
    const { personName } = await import("./member-ui");
    expect(personName({ firstName: "dev@docflow.ae", lastName: null, email: "jehaddevdocflow@gmail.com" })).toBe("jehaddevdocflow");
    expect(personName({ firstName: "Ana", lastName: "Silva", email: "ana@acme.test" })).toBe("Ana Silva");
  });
});
