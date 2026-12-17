import "reflect-metadata";
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { Controller, Delete, Get, INestApplication, Post, UnauthorizedException, VersioningType } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { SkipThrottle } from "@nestjs/throttler";
import { GLOBAL_GUARDS } from "../../app.guards";
import { Public } from "../decorators/public.decorator";
import { buildRateLimitConfig } from "../../config/rate-limit.config";
import authConfig from "../../modules/auth/auth.config";
import { AuthModule } from "../../modules/auth/auth.module";
import { KeycloakJwtService } from "../../modules/auth/keycloak-jwt.service";
import { BILLING_LIMIT_KEY, BillingLimit, InviteLimit, OrgCreateLimit } from "../decorators/rate-limit.decorator";
import { CheckoutController } from "../../modules/checkout/checkout.controller";
import rateLimitConfig from "../../config/rate-limit.config";

const ISS = {
  customer: "http://kc.test/realms/docflow",
  admin: "http://kc.test/realms/docflow-admin",
};

/** Stand-in for Keycloak: tokens look like "user:<id>", "admin:<id>" or "svc:<azp>". */
const fakeJwt = {
  async verify(token: string) {
    const [kind, id] = token.split(":");
    if (kind === "user") return { realm: "customer" as const, payload: { sub: id, iss: ISS.customer } };
    if (kind === "svc") return { realm: "customer" as const, payload: { sub: `sa-${id}`, azp: id, iss: ISS.customer } };
    if (kind === "admin")
      return { realm: "admin" as const, payload: { sub: id, iss: ISS.admin, realm_access: { roles: ["platform_admin"] } } };
    throw new UnauthorizedException("Invalid token");
  },
};

@Controller({ version: "1" })
class ThingsController {
  @Get("things") list() { return { ok: true }; }
  @Post("things") create() { return { ok: true }; }
  @Delete("things") remove() { return { ok: true }; }
  @Post("organisations") @OrgCreateLimit() createOrg() { return { ok: true }; }
}

@Controller({ path: "internal", version: "1" })
class InternalController {
  @Get("ping") ping() { return { ok: true }; }
}

@Controller({ path: "internal/users", version: "1" })
class InviteStubController {
  @Post("invite") @InviteLimit() invite() { return { ok: true }; }
}

@Controller({ path: "admin", version: "1" })
class AdminController {
  @Get("ping") ping() { return { ok: true }; }
}

@Public()
@SkipThrottle()
@Controller("health")
class HealthStubController {
  @Get() live() { return { status: "ok" }; }
}

/** Same decorator as the real POST /v1/checkout/sessions (the real controller needs Stripe and the database). */
@Controller({ path: "checkout", version: "1" })
class CheckoutStubController {
  @Post("sessions") @BillingLimit() create() { return { ok: true }; }
}

@Public()
@SkipThrottle()
@Controller({ path: "stripe/webhook", version: "1" })
class WebhookStubController {
  @Post() handle() { return { received: true }; }
}

@Public()
@Controller({ path: "open", version: "1" })
class OpenController {
  @Get() open() { return { ok: true }; }
}

const apps: INestApplication[] = [];

async function start(env: Record<string, string> = {}) {
  // The config reads process.env when the app is built; restore afterwards so tests stay independent.
  const saved: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(env)) {
    saved[k] = process.env[k];
    process.env[k] = v;
  }
  try {
    const mod = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [authConfig, rateLimitConfig] }), AuthModule],
      controllers: [ThingsController, InternalController, InviteStubController, AdminController, HealthStubController, OpenController, CheckoutStubController, WebhookStubController],
      providers: [...GLOBAL_GUARDS],
    })
      .overrideProvider(KeycloakJwtService)
      .useValue(fakeJwt)
      .compile();
    const app = mod.createNestApplication({ logger: false });
    app.enableVersioning({ type: VersioningType.URI });
    await app.init();
    await app.listen(0);
    apps.push(app);
    const base = await app.getUrl();
    const call = (method: string, path: string, token?: string, headers: Record<string, string> = {}) =>
      fetch(base.replace("[::1]", "127.0.0.1") + path, {
        method,
        headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
      });
    return { call };
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

after(async () => {
  await Promise.all(apps.map((a) => a.close()));
});

describe("rate limiting (memory store)", () => {
  it("the 61st write in a minute is 429 with Retry-After and the JSON body", async () => {
    const { call } = await start();
    for (let i = 1; i <= 60; i++) assert.equal((await call("POST", "/v1/things", "user:alice")).status, 201, `write ${i}`);

    const res = await call("POST", "/v1/things", "user:alice");
    assert.equal(res.status, 429);
    const retry = Number(res.headers.get("retry-after"));
    assert.ok(retry >= 1 && retry <= 60, `Retry-After=${retry}`);
    assert.equal(res.headers.get("ratelimit-limit"), "60");
    assert.equal(res.headers.get("ratelimit-remaining"), "0");
    assert.ok(Number(res.headers.get("ratelimit-reset")) >= 1);

    const body = (await res.json()) as Record<string, string>;
    assert.equal(body.error, "too_many_requests");
    assert.equal(body.message, `Too many requests. Try again in ${retry} seconds.`);
    assert.ok(body.requestId);
    assert.equal(body.requestId, res.headers.get("x-request-id"));
  });

  it("reads and writes are separate counters, and success responses carry the headers", async () => {
    const { call } = await start({ RL_WRITE_PER_MIN: "2" });
    await call("POST", "/v1/things", "user:alice");
    await call("POST", "/v1/things", "user:alice");
    assert.equal((await call("POST", "/v1/things", "user:alice")).status, 429);
    const read = await call("GET", "/v1/things", "user:alice");
    assert.equal(read.status, 200);
    assert.equal(read.headers.get("ratelimit-limit"), "300");
    assert.equal(read.headers.get("ratelimit-remaining"), "299");
  });

  it("two users do not share a counter (proves the limiter runs after auth)", async () => {
    const { call } = await start({ RL_WRITE_PER_MIN: "2" });
    await call("POST", "/v1/things", "user:alice");
    await call("POST", "/v1/things", "user:alice");
    assert.equal((await call("POST", "/v1/things", "user:alice")).status, 429);
    assert.equal((await call("POST", "/v1/things", "user:bob")).status, 201);
  });

  it("/health is never limited", async () => {
    const { call } = await start({ RL_ANON_PER_MIN: "1" });
    for (let i = 0; i < 20; i++) assert.equal((await call("GET", "/health")).status, 200);
  });

  it("no token on a public route is limited per IP", async () => {
    const { call } = await start({ RL_ANON_PER_MIN: "2" });
    assert.equal((await call("GET", "/v1/open")).status, 200);
    assert.equal((await call("GET", "/v1/open")).status, 200);
    assert.equal((await call("GET", "/v1/open")).status, 429);
  });

  it("TRUST_PROXY=false ignores X-Forwarded-For (not spoofable)", async () => {
    const { call } = await start({ RL_ANON_PER_MIN: "1" });
    assert.equal((await call("GET", "/v1/open", undefined, { "x-forwarded-for": "1.1.1.1" })).status, 200);
    assert.equal((await call("GET", "/v1/open", undefined, { "x-forwarded-for": "2.2.2.2" })).status, 429);
  });

  it("the kyb-api client uses the internal limit, keyed per client", async () => {
    const { call } = await start({ RL_INTERNAL_PER_MIN: "3", RL_WRITE_PER_MIN: "1", RL_READ_PER_MIN: "1" });
    for (let i = 0; i < 3; i++) {
      const ok = await call("GET", "/v1/internal/ping", "svc:kyb-api");
      assert.equal(ok.status, 200);
      assert.equal(ok.headers.get("ratelimit-limit"), "3");
    }
    assert.equal((await call("GET", "/v1/internal/ping", "svc:kyb-api")).status, 429);
    assert.equal((await call("GET", "/v1/internal/ping", "svc:other-client")).status, 200);
  });

  it("@InviteLimit: 60 invites a minute per service client, on top of the internal limit", async () => {
    const { call } = await start();
    for (let i = 1; i <= 60; i++) assert.equal((await call("POST", "/v1/internal/users/invite", "svc:crm-api")).status, 201, `invite ${i}`);
    const res = await call("POST", "/v1/internal/users/invite", "svc:crm-api");
    assert.equal(res.status, 429);
    assert.equal(res.headers.get("ratelimit-limit"), "60");
    // another client has its own counter, and the client's other internal calls are not blocked by the invite cap
    assert.equal((await call("POST", "/v1/internal/users/invite", "svc:kyb-api")).status, 201);
    assert.equal((await call("GET", "/v1/internal/ping", "svc:crm-api")).status, 200);
  });

  it("RL_INVITE_PER_MIN changes the invite cap", async () => {
    const { call } = await start({ RL_INVITE_PER_MIN: "2" });
    await call("POST", "/v1/internal/users/invite", "svc:crm-api");
    await call("POST", "/v1/internal/users/invite", "svc:crm-api");
    assert.equal((await call("POST", "/v1/internal/users/invite", "svc:crm-api")).status, 429);
  });

  it("staff are limited per staff id on /admin", async () => {
    const { call } = await start({ RL_ADMIN_PER_MIN: "2" });
    await call("GET", "/v1/admin/ping", "admin:s1");
    await call("GET", "/v1/admin/ping", "admin:s1");
    assert.equal((await call("GET", "/v1/admin/ping", "admin:s1")).status, 429);
    assert.equal((await call("GET", "/v1/admin/ping", "admin:s2")).status, 200);
  });

  it("@OrgCreateLimit adds an hourly cap per user", async () => {
    const { call } = await start({ RL_ORG_CREATE_PER_HOUR: "2" });
    assert.equal((await call("POST", "/v1/organisations", "user:alice")).status, 201);
    assert.equal((await call("POST", "/v1/organisations", "user:alice")).status, 201);
    const res = await call("POST", "/v1/organisations", "user:alice");
    assert.equal(res.status, 429);
    assert.ok(Number(res.headers.get("retry-after")) > 60, "hourly window");
    assert.equal((await call("POST", "/v1/organisations", "user:bob")).status, 201);
  });

  it("RATE_LIMIT_ENABLED=false disables it", async () => {
    const { call } = await start({ RATE_LIMIT_ENABLED: "false", RL_WRITE_PER_MIN: "1", RL_ANON_PER_MIN: "1" });
    for (let i = 0; i < 5; i++) {
      const res = await call("POST", "/v1/things", "user:alice");
      assert.equal(res.status, 201);
      assert.equal(res.headers.get("ratelimit-limit"), null);
    }
    for (let i = 0; i < 5; i++) assert.equal((await call("GET", "/v1/open")).status, 200);
  });
});

describe("per-IP limit before authentication (RL_IP_PER_MIN)", () => {
  it("the 301st request with a bad token from one IP gets 429, not 401", async () => {
    const { call } = await start();
    for (let i = 1; i <= 300; i++) assert.equal((await call("GET", "/v1/things", "bad-token")).status, 401, `request ${i}`);
    const res = await call("GET", "/v1/things", "bad-token");
    assert.equal(res.status, 429);
    assert.ok(Number(res.headers.get("retry-after")) >= 1);
    assert.equal(res.headers.get("ratelimit-limit"), "300");
    assert.equal(res.headers.get("ratelimit-remaining"), "0");
    const body = (await res.json()) as Record<string, string>;
    assert.equal(body.error, "too_many_requests");
    assert.equal(body.requestId, res.headers.get("x-request-id"));
  });

  it("counts requests with no token, and the block then applies to every route from that IP", async () => {
    const { call } = await start({ RL_IP_PER_MIN: "3" });
    for (let i = 0; i < 3; i++) assert.equal((await call("POST", "/v1/things")).status, 401);
    assert.equal((await call("POST", "/v1/things")).status, 429);
    assert.equal((await call("GET", "/v1/admin/ping", "admin:s1")).status, 429, "a valid token from the same IP is blocked too");
    assert.equal((await call("GET", "/v1/open")).status, 429);
  });

  it("valid requests count towards it as well, and RL_IP_PER_MIN changes it", async () => {
    const { call } = await start({ RL_IP_PER_MIN: "2" });
    assert.equal((await call("GET", "/v1/things", "user:alice")).status, 200);
    assert.equal((await call("GET", "/v1/things", "user:bob")).status, 200);
    assert.equal((await call("GET", "/v1/things", "user:carol")).status, 429);
  });

  it("/health and the Stripe webhook are never limited", async () => {
    const { call } = await start({ RL_IP_PER_MIN: "1", RL_ANON_PER_MIN: "1" });
    for (let i = 0; i < 10; i++) {
      assert.equal((await call("GET", "/health")).status, 200);
      assert.equal((await call("POST", "/v1/stripe/webhook")).status, 201);
    }
  });

  it("successful responses keep the per-user headers, not the IP ones", async () => {
    const { call } = await start();
    const res = await call("POST", "/v1/things", "user:alice");
    assert.equal(res.headers.get("ratelimit-limit"), "60");
  });

  it("RATE_LIMIT_ENABLED=false turns it off too", async () => {
    const { call } = await start({ RATE_LIMIT_ENABLED: "false", RL_IP_PER_MIN: "1" });
    for (let i = 0; i < 5; i++) assert.equal((await call("GET", "/v1/things", "bad-token")).status, 401);
  });
});

describe("@BillingLimit on checkout", () => {
  it("POST /v1/checkout/sessions carries @BillingLimit()", () => {
    assert.equal(Reflect.getMetadata(BILLING_LIMIT_KEY, CheckoutController.prototype.create), true);
  });

  it("the 11th checkout in a minute is 429, per user, without blocking the user's other writes", async () => {
    const { call } = await start();
    for (let i = 1; i <= 10; i++) assert.equal((await call("POST", "/v1/checkout/sessions", "user:alice")).status, 201, `checkout ${i}`);
    const res = await call("POST", "/v1/checkout/sessions", "user:alice");
    assert.equal(res.status, 429);
    assert.equal(res.headers.get("ratelimit-limit"), "10");
    assert.equal((await call("POST", "/v1/checkout/sessions", "user:bob")).status, 201, "another user has their own counter");
    assert.equal((await call("POST", "/v1/things", "user:alice")).status, 201, "other writes still work");
  });

  it("RL_BILLING_PER_MIN changes the cap", async () => {
    const { call } = await start({ RL_BILLING_PER_MIN: "1" });
    assert.equal((await call("POST", "/v1/checkout/sessions", "user:alice")).status, 201);
    assert.equal((await call("POST", "/v1/checkout/sessions", "user:alice")).status, 429);
  });
});

describe("rate limit config", () => {
  const prod = (env: Record<string, string>) => buildRateLimitConfig({ NODE_ENV: "production", ...env } as NodeJS.ProcessEnv);

  it("production refuses to start without the redis store", () => {
    assert.throws(() => prod({ TRUST_PROXY: "1" }), /RATE_LIMIT_STORE: must be redis/);
    assert.throws(() => prod({ RATE_LIMIT_STORE: "memory", TRUST_PROXY: "1" }), /RATE_LIMIT_STORE: must be redis/);
    assert.throws(() => prod({ RATE_LIMIT_STORE: "redis", TRUST_PROXY: "1" }), /REDIS_URL/);
  });

  it("production refuses TRUST_PROXY unset, false or true: it must be a hop count", () => {
    const redis = { RATE_LIMIT_STORE: "redis", REDIS_URL: "redis://x:1" };
    assert.throws(() => prod(redis), /TRUST_PROXY: must be the number of proxy hops/);
    assert.throws(() => prod({ ...redis, TRUST_PROXY: "false" }), /TRUST_PROXY/);
    assert.throws(() => prod({ ...redis, TRUST_PROXY: "true" }), /TRUST_PROXY/);
    assert.throws(() => prod({ ...redis, TRUST_PROXY: "0" }), /TRUST_PROXY/);
  });

  it("production starts with redis + REDIS_URL + a hop count", () => {
    const cfg = prod({ RATE_LIMIT_STORE: "redis", REDIS_URL: "redis://x:1", TRUST_PROXY: "2" });
    assert.equal(cfg.store, "redis");
    assert.equal(cfg.trustProxy, 2);
  });

  it("other environments keep the dev defaults (memory, TRUST_PROXY=false)", () => {
    for (const NODE_ENV of ["development", "staging", "test"]) {
      const cfg = buildRateLimitConfig({ NODE_ENV } as NodeJS.ProcessEnv);
      assert.equal(cfg.store, "memory");
      assert.equal(cfg.trustProxy, false);
    }
  });

  it("RL_IP_PER_MIN defaults to 300 and must be positive", () => {
    assert.equal(buildRateLimitConfig({} as NodeJS.ProcessEnv).limits.ipPerMin, 300);
    assert.equal(buildRateLimitConfig({ RL_IP_PER_MIN: "50" } as NodeJS.ProcessEnv).limits.ipPerMin, 50);
    assert.throws(() => buildRateLimitConfig({ RL_IP_PER_MIN: "0" } as NodeJS.ProcessEnv), /RL_IP_PER_MIN/);
  });

  it("requires REDIS_URL only when the store is redis", () => {
    assert.equal(buildRateLimitConfig({} as NodeJS.ProcessEnv).store, "memory");
    assert.throws(() => buildRateLimitConfig({ RATE_LIMIT_STORE: "redis" } as NodeJS.ProcessEnv), /REDIS_URL/);
    assert.equal(
      buildRateLimitConfig({ RATE_LIMIT_STORE: "redis", REDIS_URL: "redis://x:1" } as NodeJS.ProcessEnv).redisUrl,
      "redis://x:1",
    );
    assert.throws(() => buildRateLimitConfig({ RL_READ_PER_MIN: "0" } as NodeJS.ProcessEnv), /RL_READ_PER_MIN/);
  });
});
