# Rate limiting in the Core API

How the API limits how often someone can call it, what is limited, and what is not.

**Last updated 16 December 2026:** the per-IP limit before login checks, `@BillingLimit()` on checkout and the production startup checks were added. All 27 tests in `src/common/guards/rate-limit.guard.spec.ts` pass. Remaining gaps are in [Known gaps](#known-gaps).

## The files

| File | What it does |
|---|---|
| `src/common/guards/rate-limit.guard.ts` | Both limiters: `IpRateLimitGuard` (per IP, before login checks) and `RateLimitGuard` (per user, staff member or service). They share one function that counts and returns 429. |
| `src/app.guards.ts` | Registers the global guards in order: `IpRateLimitGuard` → `JwtAuthGuard` → `RateLimitGuard`. |
| `src/config/rate-limit.config.ts` | Reads and validates the `RATE_LIMIT_*`, `RL_*` and `TRUST_PROXY` settings, including the production rules. Bad values stop the API at startup. |
| `src/common/providers/rate-limit-storage.provider.ts` | Where the counters live: in memory or in Redis. Both guards use the same store. |
| `src/common/decorators/rate-limit.decorator.ts` | `@OrgCreateLimit()`, `@BillingLimit()`, `@InviteLimit()`: stricter extra limits for single routes. |
| `src/main.ts` | `trust proxy` (which client IP is used) and CORS headers the browser may read. |
| `src/common/guards/rate-limit.guard.spec.ts` | Tests. |

The counting itself (`increment`) comes from `@nestjs/throttler`; the guards are our own.

## How one request is checked

```
request
  │
  ▼
IpRateLimitGuard ── over RL_IP_PER_MIN for this IP ──► 429
  │  counts EVERY request (signed in or not, valid token or not)
  ▼
JwtAuthGuard ── no token / bad token on a protected route ──► 401 (already counted above)
  │  sets req.user (only on protected routes)
  ▼
RateLimitGuard
  1. pick the MAIN bucket (table below)
  2. add EXTRA buckets from decorators on the route
  3. count +1 in every bucket
  4. any bucket over its limit ──► 429
  5. otherwise add RateLimit-* headers and continue to the controller
```

Both limiters do nothing when `RATE_LIMIT_ENABLED=false` or the route has `@SkipThrottle()`.

There are two layers:
- **The per-IP ceiling** stops floods and token guessing before any token is checked.
- **The per-identity limits** count by **who you are** (user, staff member or service), so two people on the same office network don't share those counters.

## Layer 1: per-IP ceiling (before login checks)

| Counts | Counted per | Default limit | Setting |
|---|---|---|---|
| every request except `/health` and the Stripe webhook | client IP (`ip:<ip>`) | **300 / min** | `RL_IP_PER_MIN` |

- Requests with **no token or a bad token** count here. The 301st within a minute gets **429 instead of 401**.
- Valid requests count too. When an IP is blocked, **every** request from it is refused for the rest of the window, including valid sign-ins and public pages.
- It only sets `RateLimit-*` headers when it blocks a request. On success the headers come from layer 2.
- **Shared networks:** everyone behind one office or mobile-carrier IP shares this 300/min. Raise `RL_IP_PER_MIN` if real customers hit it (watch for `bucket=ip` in the 429 logs).

## Layer 2: per-identity limits (after login checks)

### Main bucket: one per request

Exactly one of these applies, checked top to bottom:

| Route | Caller | Bucket | Counted per | Default limit | Setting |
|---|---|---|---|---|---|
| `/v1/admin/*` | staff (admin realm) | `admin` | staff id (`s:<sub>`) | **120 / min** | `RL_ADMIN_PER_MIN` |
| `/v1/internal/*` | product service (`kyb-api`, `crm-api`) | `internal` | client id (`c:<azp>`) | **1000 / min** | `RL_INTERNAL_PER_MIN` |
| any other route, `GET`/`HEAD`/`OPTIONS` | signed-in customer | `read` | user id (`u:<sub>`) | **300 / min** | `RL_READ_PER_MIN` |
| any other route, `POST`/`PATCH`/`PUT`/`DELETE` | signed-in customer | `write` | user id (`u:<sub>`) | **60 / min** | `RL_WRITE_PER_MIN` |
| `@Public()` routes | anyone | `anon` | client IP (`ip:<ip>`) | **30 / min** | `RL_ANON_PER_MIN` |

Notes:
- Reads and writes are **separate counters**, so 300 page loads don't use up your 60 saves.
- The `/admin` and `/internal` check ignores letter case, so `/API/V1/ADMIN/...` is still counted as admin.
- `@Public()` routes skip the login check, so `req.user` is never set there. **A signed-in visitor on a public route is still counted by IP.**
- A service client calling `/internal` through one IP also counts towards that IP's layer-1 ceiling. If a product service needs more than `RL_IP_PER_MIN`, raise it.

Public routes today: `GET /v1/products`, `GET /v1/products/logos/:name`, `GET /v1/store/products/:code`, `GET /v1/products/:code/plans`. Health and the Stripe webhook are public too but are skipped (see [Not limited at all](#not-limited-at-all)).

### Extra buckets: stricter limits on single routes

A decorator adds a second counter **on top of** the main one, and both must stay under their limit.

| Decorator | Bucket | Counted per | Default limit | Setting | Used on |
|---|---|---|---|---|---|
| `@OrgCreateLimit()` | `org-create` | user | **5 / hour** | `RL_ORG_CREATE_PER_HOUR` | `POST /v1/organisations` (`organisations.controller.ts`) |
| `@BillingLimit()` | `billing` | organisation (`:orgId` in the URL), else user | **10 / min** | `RL_BILLING_PER_MIN` | `POST /v1/checkout/sessions` (`checkout.controller.ts`): no `:orgId`, so **per user** |
| `@InviteLimit()` | `invite` | service client | **60 / min** | `RL_INVITE_PER_MIN` | `POST /v1/internal/users/invite` (`internal-users.controller.ts`) |

- The extra counter is checked before the controller runs, so **every attempt counts**, including ones that then fail validation.
- Hitting the billing limit only blocks checkout. The user's other writes keep working.

## Not limited at all

`@SkipThrottle()` turns off **both** layers for:
- `GET /health` and `GET /health/ready` (`src/health/health.controller.ts`). Load balancers poll these.
- `POST /v1/stripe/webhook` (`src/modules/stripe/stripe-webhook.controller.ts`). Stripe sends bursts, every request must carry a valid Stripe signature, and events are de-duplicated.

Setting `RATE_LIMIT_ENABLED=false` turns everything off. It is meant for local load tests only.

## What happens when you hit the limit

The response is the same for both layers:

```http
HTTP/1.1 429 Too Many Requests
Retry-After: 42
RateLimit-Limit: 60
RateLimit-Remaining: 0
RateLimit-Reset: 42

{ "error": "too_many_requests", "message": "Too many requests. Try again in 42 seconds.", "requestId": "…" }
```

- **Every successful response** carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` (in seconds) for the layer-2 limits. When several buckets apply, the headers show the one closest to its limit.
- The browser apps can read these headers because `main.ts` lists them in the CORS `exposedHeaders`.
- The API logs each 429 as a warning, for example `429 requestId=… keyType=ip bucket=ip route=GET /v1/…`. The `bucket` tells you which limit was hit. The log has the key type, not the user id or IP.

### How the counting window works

- Each request is remembered for the window length (1 minute, or 1 hour for organisation creation) and then forgotten on its own. This is a **sliding** window, not a reset on every full minute.
- The request that goes **over** the limit starts a **block for one full window**. While blocked, every request in that bucket gets 429 and is not counted. When the block ends, the counter starts again.
- Example with the write limit of 60/min: the 61st write inside a minute gets 429, and so does every write for the next 60 seconds.

## Where the counters live

| `RATE_LIMIT_STORE` | Behaviour | Use for |
|---|---|---|
| `memory` (default) | Counters stay in this API process only and reset on restart. **Each instance counts separately**, so with 3 instances a user effectively gets 3× the limit. | Local development, staging with one instance |
| `redis` | Every instance shares the counters through Redis. Needs `REDIS_URL`, and the API refuses to start without it. The limiter opens its own Redis connection. | Production (required), staging with several instances |

The API logs which store it uses at startup.

## Client IP and `TRUST_PROXY`

The client IP is used for layer 1 (every request) and for the `anon` bucket (public routes).

| `TRUST_PROXY` | Client IP comes from | When |
|---|---|---|
| `false` (default) | The TCP connection. `X-Forwarded-For` is ignored, so it can't be faked. | Running the API directly, locally |
| `1`, `2`, … | `X-Forwarded-For`, trusting that many proxy hops | Behind a load balancer or reverse proxy: set it to the number of proxies in front of the API. **Required in production.** |
| `true` | The left-most `X-Forwarded-For` entry | **Never.** Anyone can send their own header and get a fresh IP and a fresh counter. Refused in production. |

Behind a load balancer with `TRUST_PROXY=false`, every visitor appears to come from the load balancer's IP. All traffic would then share one 300/min layer-1 counter and one 30/min public counter. This is why production requires a hop count.

## Production rules (enforced at startup)

When `NODE_ENV=production`, the API **refuses to start** unless all of these hold:

| Rule | Startup error if broken |
|---|---|
| `RATE_LIMIT_STORE=redis` | `RATE_LIMIT_STORE: must be redis when NODE_ENV=production` |
| `REDIS_URL` is set | `REDIS_URL: required when RATE_LIMIT_STORE=redis` |
| `TRUST_PROXY` is a whole number ≥ 1 (not `false`, not `true`, not unset) | `TRUST_PROXY: must be the number of proxy hops (e.g. 1) when NODE_ENV=production` |

These rules apply even with `RATE_LIMIT_ENABLED=false`. Other `NODE_ENV` values such as `development`, `staging` and `test` keep the local defaults. Staging must not use `NODE_ENV=production` anyway, because the Stripe webhook would then reject test events (see `STRIPE-STAGING.md`).

**Production settings:**
```env
NODE_ENV=production
RATE_LIMIT_ENABLED=true
RATE_LIMIT_STORE=redis
REDIS_URL=rediss://…
TRUST_PROXY=1          # number of proxies in front of the API
```

## Settings

| Setting | Default | Meaning |
|---|---|---|
| `RATE_LIMIT_ENABLED` | `true` | `false` turns both limiters off |
| `RATE_LIMIT_STORE` | `memory` | `memory` or `redis` (`redis` is required in production) |
| `REDIS_URL` | – | Required when the store is `redis` |
| `TRUST_PROXY` | `false` | `false`, `true` or a hop count (production requires a hop count) |
| `RL_IP_PER_MIN` | 300 | **Every request, per IP, before login checks** |
| `RL_ANON_PER_MIN` | 30 | Public routes, per IP |
| `RL_READ_PER_MIN` | 300 | Customer reads, per user |
| `RL_WRITE_PER_MIN` | 60 | Customer writes, per user |
| `RL_ADMIN_PER_MIN` | 120 | Admin API, per staff member |
| `RL_INTERNAL_PER_MIN` | 1000 | Product services, per client |
| `RL_ORG_CREATE_PER_HOUR` | 5 | Organisation creation, per user |
| `RL_BILLING_PER_MIN` | 10 | Checkout (`@BillingLimit()` routes), per organisation or user |
| `RL_INVITE_PER_MIN` | 60 | Invites, per service client |

All of these are listed in `apps/api/.env.example`. Each limit must be a positive whole number, and an empty value means "use the default".

## Adding a limit to a route

```ts
import { BillingLimit } from "../../common/decorators/rate-limit.decorator";

@Post(":orgId/upgrade")
@BillingLimit()          // 10/min for this organisation, on top of the normal 60/min write limit
upgrade(@Param("orgId") orgId: string) { … }
```

To turn **both** limiters off for a route, use this only for machine-to-machine calls that are verified another way:

```ts
import { SkipThrottle } from "@nestjs/throttler";

@SkipThrottle()
@Post("webhook")
```

To add a new kind of limit:
1. Add a setting in `rate-limit.config.ts`.
2. Add a decorator in `rate-limit.decorator.ts`.
3. Add a `checks.push(…)` in `RateLimitGuard.checksFor()`.
4. Add a test in the spec.

## Testing

```bash
cd apps/api
pnpm test                                   # all API tests
node --require ts-node/register --test src/common/guards/rate-limit.guard.spec.ts   # only the limiters
```

The 27 tests cover:
- **Per-identity limits:**
  - the 61st write returns 429 with `Retry-After` and the JSON body;
  - reads and writes are separate counters;
  - two users don't share a counter;
  - public routes are limited per IP;
  - `X-Forwarded-For` is ignored when `TRUST_PROXY=false`;
  - service clients use the internal limit, counted per client;
  - the invite limit and its setting;
  - staff are limited per staff id on `/admin`;
  - the hourly organisation-creation limit;
  - `RATE_LIMIT_ENABLED=false` turns it off.
- **Per-IP ceiling:**
  - the **301st request with a bad token gets 429, not 401**;
  - requests with no token count, and a blocked IP is refused on every route;
  - valid requests count too, and `RL_IP_PER_MIN` changes the limit;
  - `/health` and the Stripe webhook are never limited;
  - success responses keep the per-user headers;
  - `RATE_LIMIT_ENABLED=false` turns it off too.
- **Billing limit:**
  - the real `POST /v1/checkout/sessions` carries `@BillingLimit()`;
  - the 11th checkout in a minute gets 429, counted per user, and other writes still work;
  - `RL_BILLING_PER_MIN` changes the limit.
- **Config:**
  - production refuses to start without Redis or `REDIS_URL`;
  - production refuses `TRUST_PROXY` unset, `false`, `true` or `0`;
  - production starts with Redis, `REDIS_URL` and a hop count;
  - other environments keep the local defaults;
  - `RL_IP_PER_MIN` defaults to 300 and must be positive;
  - `REDIS_URL` is required with the Redis store.

Not covered by tests:
- the Redis store itself;
- `TRUST_PROXY` with a hop count against real `X-Forwarded-For` headers (the test app does not apply `main.ts`).

## Known gaps

| # | Gap | Risk | Fix |
|---|---|---|---|
| 1 | **Signed-in users are counted by IP on public routes.** | A company network with many users opening the store at once shares 30/min there. | Raise `RL_ANON_PER_MIN` once `TRUST_PROXY` is right, or read an optional token on public routes. |
| 2 | **The front ends ignore 429.** No code in the store, admin, website or accounts apps handles 429 or `Retry-After`. | Users see a generic error instead of "please wait N seconds". | Show the API's message and wait `Retry-After` seconds before retrying. |
| 3 | **The per-IP ceiling is shared by everyone behind one IP.** | A large office or carrier NAT could reach 300/min with normal use. | Watch the `bucket=ip` 429 logs after launch and raise `RL_IP_PER_MIN` if needed. |

Fixed on 16 December 2026: failed-login requests were not counted (now layer 1), `@BillingLimit()` was unused (now on checkout), production safety was only a warning (now a startup error), and the `.env.example` settings were incomplete (`RL_IP_PER_MIN` added, all limits documented).
