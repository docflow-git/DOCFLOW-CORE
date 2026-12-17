import "reflect-metadata";
import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { KeycloakAdminService, STAFF_INVITE_ACTIONS } from "./keycloak-admin.service";

/** Stand-in for Keycloak: token endpoint + admin API, answering from a script. */
function fakeKeycloak(admin: (url: string, auth: string, n: number) => Response) {
  const tokens: string[] = [];
  let adminCalls = 0;
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/protocol/openid-connect/token")) {
      const t = `token-${tokens.length + 1}`;
      tokens.push(t);
      return new Response(JSON.stringify({ access_token: t, expires_in: 300 }), { status: 200 });
    }
    adminCalls++;
    return admin(url, new Headers(init?.headers).get("authorization") ?? "", adminCalls);
  }) as typeof fetch;
  return { tokens, adminCalls: () => adminCalls };
}

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

const service = () => new KeycloakAdminService({ baseUrl: "http://kc", realm: "docflow-admin", clientId: "core-admin-api", clientSecret: "s" });

describe("KeycloakAdminService", () => {
  it("a 401 from the admin API (stale cached token) gets a new token and retries once", async () => {
    const kc = fakeKeycloak((_url, auth) => (auth === "Bearer token-1" ? new Response("{}", { status: 401 }) : new Response(JSON.stringify({ id: "u1" }), { status: 200 })));
    assert.deepEqual(await service().getUser("u1"), { id: "u1" });
    assert.deepEqual(kc.tokens, ["token-1", "token-2"]);
    assert.equal(kc.adminCalls(), 2);
  });

  it("retries only once: a second 401 is reported as an identity provider error", async () => {
    const kc = fakeKeycloak(() => new Response("{}", { status: 401 }));
    await assert.rejects(service().getUser("u1"), /Identity provider error/);
    assert.equal(kc.adminCalls(), 2);
  });

  it("reuses the cached token while Keycloak accepts it", async () => {
    const kc = fakeKeycloak(() => new Response(JSON.stringify({ id: "u1" }), { status: 200 }));
    const svc = service();
    await svc.getUser("u1");
    await svc.getUser("u1");
    assert.deepEqual(kc.tokens, ["token-1"]);
  });

  it("staff invitations ask for password, profile and TOTP", () => {
    assert.deepEqual(STAFF_INVITE_ACTIONS, ["UPDATE_PASSWORD", "UPDATE_PROFILE", "CONFIGURE_TOTP"]);
  });
});
