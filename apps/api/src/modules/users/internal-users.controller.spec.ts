import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isInternalClient } from "./internal-users.controller";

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
