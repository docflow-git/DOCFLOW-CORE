# DocFlow monorepo

pnpm workspaces monorepo (`corepack enable` once, then pnpm 12 is picked up from `packageManager`).

| App | Stack | Port |
|---|---|---|
| `apps/api` | NestJS (only backend: `/v1`, `/admin`, `/internal`, `/webhooks`) | 4100 |
| `apps/admin` | Vite + React (Core Admin dashboard, calls api `/admin/*`) | 5180 (proxies `/api` → api) |
| `apps/store` | Next.js + Tailwind + shadcn (Core Store) | 3003 (proxies `/api` → api) |
| `apps/accounts` | Keycloak login theme `docflow` (Keycloakify, see `apps/accounts/README.md`) | 5182 |
| `packages/ui` | Design tokens, fonts and shadcn-style components | – |
| `packages/shared` | shared TS types | – |

```bash
pnpm install
pnpm --filter @docflow/shared build   # once, before running the APIs
pnpm dev                              # all apps
pnpm dev:api | dev:admin | dev:store | accounts:dev
```

## Auth (Keycloak)

```bash
pnpm keycloak:up     # Keycloak on http://localhost:8080 (console: admin / admin)
```

Realm `docflow` is imported from `infra/keycloak/docflow-realm.json`.

| User | Password | Roles |
|---|---|---|
| admin@docflow.test | admin123 | admin, user |
| user@docflow.test | user123 | user |

- `store` logs in with `keycloak-js` (public client `core-store`, PKCE) and sends the bearer token to `/api`. `accounts` is the login theme that Keycloak shows to every client.
- `api` and `admin` validate the JWT against Keycloak's JWKS via `@docflow/auth` (global guard). Use `@Public()` to open a route and `@Roles('admin')` to restrict one. `admin` `/me` requires the `admin` role.
- Copy each app's `.env.example` to `.env` to override URLs.

## Plans, pricing and checkout

**Plans live only in DocFlow.** Nothing about a plan is stored in Stripe: the `plans` table has no Stripe ids, and publishing or archiving a plan never calls Stripe.

- Lifecycle: `draft` → `active` → `archived`, or `draft` → `discarded` (soft delete: the API role has no `DELETE`). Only `product_code` and `code` are frozen once a plan is published.
- Editing the price of an **active** plan only affects **new** subscribers. Old and new price are both written to `audit_log` (`changes.priceAmount = [old, new]`).
- Money is a decimal **string** (`"200.00"`) end to end, never a JS number. `price_amount = 0` is a free plan.
- A plan's `features` are defined on the plan itself, as `{ key: value }` where the value is a whole number (an amount) or a boolean (on/off). The admin types them one per line in the plan form (`Team members: 5`, `Priority support: on`). The `products.feature_schema` column is no longer used.

**Checkout rule (not built yet; follow this when it is):**

1. The store sends **only `planId`**. The frontend never sends an amount.
2. Core reads the plan from the `plans` table and takes the price from there.
3. If `price_amount = 0`, **do not call Stripe**: create the subscription as active directly.
4. Otherwise Core sends the price to Stripe at checkout time with `line_items.price_data` (amount, currency, interval, product name from the plan).
5. At subscribe time Core **copies the plan's price fields into the subscription row** (`price_amount`, `currency`, `billing_interval`, `interval_count`, `vat_inclusive`). The subscription keeps that price even if the plan is edited later. `subscriptions.stripe_price_id` is nullable (free plans never get one).

## Rate limiting (`apps/api`)

A global guard (`src/common/guards/rate-limit.guard.ts`) runs **after** `JwtAuthGuard`, so it can key on the verified identity.
Config is validated with Zod at startup (a bad value stops the app); the chosen store is logged on boot.

| Route | Key | Env (default) |
|---|---|---|
| `GET` on `/v1/*` | `u:<user id>` | `RL_READ_PER_MIN` (300/min) |
| `POST/PATCH/PUT/DELETE` on `/v1/*` | `u:<user id>` | `RL_WRITE_PER_MIN` (60/min) |
| `/v1/admin/*` | `s:<staff id>` | `RL_ADMIN_PER_MIN` (120/min) |
| `/v1/internal/*` | `c:<azp>` (client id) | `RL_INTERNAL_PER_MIN` (1000/min) |
| no token | `ip:<client ip>` | `RL_ANON_PER_MIN` (30/min) |
| `@OrgCreateLimit()` (extra) | `u:<user id>` | `RL_ORG_CREATE_PER_HOUR` (5/hour) |
| `@BillingLimit()` (extra) | `o:<orgId>` from the `:orgId` route param | `RL_BILLING_PER_MIN` (10/min) |

The two decorators add a stricter counter **on top of** the normal one. Put them on `POST /v1/organisations` and the billing routes when those exist. `/health` is `@SkipThrottle()`; put the same decorator on the Stripe webhook controller when it is added.

Every response carries `RateLimit-Limit`, `RateLimit-Remaining` and `RateLimit-Reset` (seconds). A rejected request gets `429`, `Retry-After`, and
`{ "error": "too_many_requests", "message": "Too many requests. Try again in N seconds.", "requestId": "..." }`.
Each 429 is logged with the request id, key type (`u/s/c/ip/o`) and route, never tokens or emails.

| Env | Default | |
|---|---|---|
| `RATE_LIMIT_ENABLED` | `true` | `false` turns the limiter off |
| `RATE_LIMIT_STORE` | `memory` | `memory` or `redis` |
| `REDIS_URL` | | required only when the store is `redis` |
| `TRUST_PROXY` | `false` | `true` or a hop count, only behind a trusted proxy. Otherwise `X-Forwarded-For` is ignored and the socket IP is used |

**Memory store = single instance only; counters reset on every restart.** Fine for local development. Use `redis` for staging and production, where there are several instances.

Switching to Redis later: set `RATE_LIMIT_STORE=redis` and `REDIS_URL=redis://...` (locally `redis://localhost:6381`, the `api-redis` container). No code change. The rate limiter opens its own connection.

Tests: `pnpm --filter @docflow/api test` (memory store, no Keycloak, database or Redis needed).
