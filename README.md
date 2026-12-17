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

## Database tables (Core)

Source: `apps/api/src/database/migrations/*` (all 21 migrations applied, up to `1764231900000-SharedOrganisations`).

Conventions used by every table:
- `id uuid DEFAULT gen_random_uuid()`. Money is `numeric(12,2)`. Times are `timestamptz`.
- Tables with `version` + `updated_at` use the `trg_touch()` trigger: every UPDATE sets `updated_at = now()` and `version + 1`.
- The API's database role `docflow_app` has **no DELETE** on business tables. Rows are archived, cancelled or closed, never removed.
- Staff are not in `users` (they live in Keycloak, `docflow-admin` realm). Wherever Core stores a staff member, it stores the Keycloak `sub` as `text`, without a foreign key.

Legend: **PK** primary key · **FK** foreign key · **UQ** unique · ✔ = NOT NULL.

### Tables (13)

| Table | What it holds |
|---|---|
| `users` | Customer accounts (one per Keycloak user in the `docflow` realm) |
| `organisations` | Companies. Shared across products, owned by one user |
| `organisation_owner_history` | Ownership transfers |
| `products` | DocFlow products (kyb, suite, einvoice, workspace) |
| `plans` | Prices and features per product |
| `subscriptions` | One organisation's subscription to one product |
| `transactions` | Stripe invoices (the money side of a subscription) |
| `stripe_events` | Every Stripe webhook event, stored once |
| `outbox_events` | Events Core sends to products (subscription.activated …) |
| `email_outbox` | Emails waiting to be sent |
| `audit_log` | Append-only history of every change |
| `staff_invitations` | Who invited which staff member |
| `api_idempotency_keys` | Idempotency-Key replays (checkout, organisation creation) |

### `users`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| id | uuid | ✔ | gen_random_uuid() | PK |
| keycloak_sub | uuid | ✔ | | UQ. Keycloak user id |
| email | citext | ✔ | | UQ among users that are not deleted |
| email_verified | boolean | ✔ | false | |
| first_name | text | | | 1–80 chars |
| last_name | text | | | 1–80 chars |
| locale | text | ✔ | 'en' | en \| ar |
| timezone | text | ✔ | 'Asia/Dubai' | |
| status | text | ✔ | 'active' | active \| disabled \| deleted |
| last_login_at | timestamptz | | | |
| disabled_at | timestamptz | | | Set exactly when status = disabled |
| deleted_at | timestamptz | | | Set exactly when status = deleted |
| default_organisation_id | uuid | | | FK organisations, ON DELETE SET NULL. The org My Dashboard opens first |
| version | int | ✔ | 1 | |
| created_at | timestamptz | ✔ | now() | |
| updated_at | timestamptz | ✔ | now() | |

### `organisations`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| id | uuid | ✔ | gen_random_uuid() | PK |
| public_code | text | ✔ | gen_org_code() | UQ. ORG-7K3Q9P, used by support |
| slug | citext | | | UQ |
| name | text | ✔ | | 2–150 chars. UQ per owner (case-insensitive) while not closed |
| legal_name | text | | | 2–200 chars |
| industry | text | | | |
| company_size | text | | | 1-10 \| 11-50 \| 51-200 \| 201-1000 \| 1000+ |
| website | text | | | |
| logo_url | text | | | |
| country | char(2) | ✔ | 'AE' | |
| emirate | text | | | abu_dhabi \| dubai \| sharjah \| ajman \| umm_al_quwain \| ras_al_khaimah \| fujairah (country must be AE) |
| address_line1 | text | | | |
| address_line2 | text | | | |
| city | text | | | |
| po_box | text | | | |
| phone | text | | | E.164 (+9714…) |
| data_region | text | ✔ | 'uae' | |
| timezone | text | ✔ | 'Asia/Dubai' | |
| currency | char(3) | ✔ | 'AED' | |
| language | text | ✔ | 'en' | en \| ar |
| date_format | text | ✔ | 'DD/MM/YYYY' | |
| trn | text | | | 15 digits. Not unique (VAT groups share one TRN) |
| trn_verified | boolean | ✔ | false | Needs trn, trn_verified_at and trn_verified_by |
| trn_verified_at | timestamptz | | | |
| trn_verified_by | uuid | | | |
| trn_certificate_url | text | | | |
| owner_user_id | uuid | ✔ | | FK users |
| billing_email | citext | ✔ | | |
| stripe_customer_id | text | | | UQ. One Stripe customer per organisation |
| signup_source | text | ✔ | 'self' | self \| partner \| staff \| import |
| partner_org_id | uuid | | | FK organisations. Required when signup_source = partner |
| status | text | ✔ | 'active' | active \| suspended \| closed |
| suspended_reason | text | | | Set exactly when suspended |
| suspended_at | timestamptz | | | |
| suspended_by | uuid | | | |
| closed_at | timestamptz | | | Set exactly when closed |
| closed_by | uuid | | | |
| purge_after | timestamptz | | | Set exactly when closed |
| creation_idempotency_key | text | | | UQ per owner. POST /v1/organisations replay |
| version | int | ✔ | 1 | |
| created_at | timestamptz | ✔ | now() | |
| updated_at | timestamptz | ✔ | now() | |

### `organisation_owner_history`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| id | bigserial | ✔ | | PK |
| org_id | uuid | ✔ | | FK organisations |
| from_user_id | uuid | | | FK users. NULL for the first owner |
| to_user_id | uuid | ✔ | | FK users. Different from from_user_id |
| changed_by | uuid | ✔ | | |
| reason | text | | | |
| changed_at | timestamptz | ✔ | now() | |

### `products`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| code | text | ✔ | | PK. kyb \| suite \| einvoice \| workspace. Can never change (trigger) |
| name | text | ✔ | | 2–80 chars |
| tagline | text | ✔ | | 2–160 chars |
| category | text | ✔ | | compliance \| finance \| sales \| operations |
| icon_url | text | | | |
| app_url | text | ✔ | | The "Open" button |
| internal_api_url | text | | | Private network only |
| keycloak_client_id | text | | | Product's web client |
| api_client_id | text | | | UQ. Product backend's service client (token azp on /v1/internal/*) |
| status | text | ✔ | 'coming_soon' | active \| coming_soon \| retired |
| sort_order | int | ✔ | 100 | |
| default_trial_days | int | ✔ | 0 | 0–90 |
| requires_verified_trn | boolean | ✔ | false | |
| feature_schema | jsonb | ✔ | '{}' | Features a plan of this product may set |
| version | int | ✔ | 1 | |
| created_at | timestamptz | ✔ | now() | |
| updated_at | timestamptz | ✔ | now() | |

### `plans`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| id | uuid | ✔ | gen_random_uuid() | PK. UQ (id, product_code) for the subscriptions FK |
| product_code | text | ✔ | | FK products. Frozen once published |
| code | text | ✔ | | UQ. kyb_pro_monthly. Frozen once published |
| name | text | ✔ | | 2–80 chars |
| description | text | | | |
| price_amount | numeric(12,2) | ✔ | | ≥ 0 (0 = free). Edits apply to new subscribers only |
| currency | char(3) | ✔ | 'AED' | |
| billing_interval | text | ✔ | | month \| year |
| interval_count | int | ✔ | 1 | 1–12 |
| vat_inclusive | boolean | ✔ | false | UAE B2B: prices exclude 5% VAT |
| trial_days | int | | | 0–90. NULL = products.default_trial_days |
| features | jsonb | ✔ | '{}' | |
| seats_included | int | | | ≥ 1. NULL = unlimited. "maxUsers" in the API |
| status | text | ✔ | 'draft' | draft \| active \| archived \| discarded. Archived and discarded are final |
| is_public | boolean | ✔ | true | false = custom plan, not listed in the store |
| sort_order | int | ✔ | 100 | |
| replaces_plan_id | uuid | | | FK plans |
| version | int | ✔ | 1 | |
| created_by | text | | | Staff Keycloak sub |
| created_at | timestamptz | ✔ | now() | |
| updated_at | timestamptz | ✔ | now() | |

### `subscriptions`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| id | uuid | ✔ | gen_random_uuid() | PK |
| org_id | uuid | ✔ | | FK organisations |
| product_code | text | ✔ | | FK products |
| plan_id | uuid | ✔ | | FK (plan_id, product_code) → plans: the plan must be of the same product |
| stripe_subscription_id | text | | | UQ. Required unless status is incomplete, incomplete_expired or trialing (Core trial) |
| stripe_price_id | text | | | Price actually billed |
| stripe_checkout_session_id | text | | | UQ. Not used by the current checkout |
| status | text | ✔ | 'incomplete' | incomplete \| incomplete_expired \| trialing \| active \| past_due \| unpaid \| paused \| canceled |
| quantity | int | ✔ | 1 | ≥ 1 |
| features | jsonb | ✔ | '{}' | Snapshot of the plan's features |
| price_amount | numeric(12,2) | ✔ | | Snapshot of the price it was bought at |
| currency | char(3) | ✔ | | |
| billing_interval | text | ✔ | | month \| year |
| interval_count | int | ✔ | | 1–12 |
| vat_inclusive | boolean | ✔ | | |
| trial_start | timestamptz | | | |
| trial_end | timestamptz | | | ≥ trial_start |
| current_period_start | timestamptz | | | |
| current_period_end | timestamptz | | | > current_period_start |
| cancel_at_period_end | boolean | ✔ | false | |
| canceled_at | timestamptz | | | |
| ended_at | timestamptz | | | Needed for canceled (unless cancel_at_period_end) |
| grace_until | timestamptz | | | After a failed payment |
| last_stripe_event_at | timestamptz | | | Older webhooks are ignored |
| created_by | uuid | | | FK users. Owner who started checkout |
| version | int | ✔ | 1 | |
| created_at | timestamptz | ✔ | now() | |
| updated_at | timestamptz | ✔ | now() | |

Unique: one live row per (org_id, product_code) among trialing / active / past_due / unpaid / paused (`uq_sub_org_product_live`), and one `incomplete` row per (org_id, product_code) (`uq_sub_org_product_incomplete`).

### `transactions`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| id | uuid | ✔ | gen_random_uuid() | PK |
| stripe_invoice_id | text | ✔ | | UQ. in_… |
| invoice_number | text | | | Stripe's number, set when the invoice is finalized |
| org_id | uuid | ✔ | | FK organisations |
| subscription_id | uuid | | | No FK on purpose (financial history) |
| stripe_subscription_id | text | | | |
| product_code | text | ✔ | | |
| plan_name | text | ✔ | | Snapshot |
| status | text | ✔ | | paid \| failed \| open \| void |
| billing_reason | text | | | subscription_create \| subscription_cycle \| … |
| currency | char(3) | ✔ | | |
| amount_due | numeric(12,2) | ✔ | | ≥ 0 |
| amount_paid | numeric(12,2) | ✔ | 0 | ≥ 0 |
| tax_amount | numeric(12,2) | ✔ | 0 | ≥ 0 |
| attempt_count | int | ✔ | 0 | |
| failure_reason | text | | | |
| period_start | timestamptz | | | |
| period_end | timestamptz | | | |
| issued_at | timestamptz | ✔ | | |
| paid_at | timestamptz | | | Set exactly when status = paid |
| hosted_invoice_url | text | | | |
| invoice_pdf_url | text | | | |
| receipt_url | text | | | Card receipt. Paid invoices only |
| last_event_at | timestamptz | ✔ | | Older events never overwrite newer ones |
| created_at | timestamptz | ✔ | now() | |
| updated_at | timestamptz | ✔ | now() | |

### `stripe_events`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| stripe_event_id | text | ✔ | | PK. evt_… (each event handled once) |
| type | text | ✔ | | invoice.paid, customer.subscription.updated … |
| api_version | text | | | |
| livemode | boolean | ✔ | | Production accepts only true |
| stripe_created_at | timestamptz | ✔ | | Used for ordering |
| stripe_customer_id | text | | | |
| stripe_subscription_id | text | | | |
| org_id | uuid | | | FK organisations |
| payload | jsonb | ✔ | | Full event |
| status | text | ✔ | 'received' | received \| processed \| ignored \| failed |
| attempts | int | ✔ | 0 | |
| error | text | | | Required when failed |
| received_at | timestamptz | ✔ | now() | |
| processed_at | timestamptz | | | Set exactly when processed or ignored |

### `outbox_events`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| id | uuid | ✔ | gen_random_uuid() | PK. Sent as X-Event-Id |
| seq | bigint | ✔ | identity | Global order |
| event_type | text | ✔ | | subscription.activated … |
| aggregate_type | text | ✔ | | subscription \| organisation \| user |
| aggregate_id | uuid | ✔ | | |
| aggregate_version | int | ✔ | | Products ignore older versions |
| org_id | uuid | | | FK organisations |
| destination | text | ✔ | | Product code |
| payload | jsonb | ✔ | | |
| occurred_at | timestamptz | ✔ | now() | |
| status | text | ✔ | 'pending' | pending \| sent \| dead |
| attempts | int | ✔ | 0 | |
| max_attempts | int | ✔ | 10 | |
| next_attempt_at | timestamptz | ✔ | now() | |
| locked_until | timestamptz | | | |
| last_error | text | | | Required when dead |
| last_http_status | int | | | |
| sent_at | timestamptz | | | Set exactly when sent |

### `email_outbox`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| id | uuid | ✔ | gen_random_uuid() | PK |
| seq | bigint | ✔ | identity | |
| dedupe_key | text | ✔ | | UQ. payment_success:in_123 |
| kind | text | ✔ | | payment_success |
| to_email | citext | ✔ | | |
| org_id | uuid | | | No FK |
| subscription_id | uuid | | | No FK |
| payload | jsonb | ✔ | | Template data, no secrets |
| status | text | ✔ | 'pending' | pending \| sent \| dead |
| attempts | int | ✔ | 0 | |
| max_attempts | int | ✔ | 8 | |
| next_attempt_at | timestamptz | ✔ | now() | |
| locked_until | timestamptz | | | |
| last_error | text | | | Required when dead |
| message_id | text | | | |
| sent_at | timestamptz | | | Set exactly when sent |
| created_at | timestamptz | ✔ | now() | |

### `audit_log` (append-only: UPDATE, DELETE and TRUNCATE are blocked by triggers)

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| id | uuid | ✔ | gen_random_uuid() | PK |
| seq | bigint | ✔ | identity | |
| occurred_at | timestamptz | ✔ | now() | |
| actor_type | text | ✔ | | user \| staff \| stripe \| service \| system |
| actor_id | text | ✔ | | |
| actor_email | citext | | | Snapshot |
| actor_ip | inet | | | |
| user_agent | text | | | |
| request_id | text | | | |
| action | text | ✔ | | subscription.canceled, plan.published … |
| org_id | uuid | | | FK organisations |
| target_type | text | ✔ | | organisation \| subscription \| plan \| product \| user \| email |
| target_id | text | ✔ | | |
| reason | text | | | 3–500 chars |
| changes | jsonb | ✔ | '{}' | {"status": ["active","canceled"]} |
| metadata | jsonb | ✔ | '{}' | |

### `staff_invitations`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| id | uuid | ✔ | gen_random_uuid() | PK |
| email | citext | ✔ | | UQ while pending |
| role | text | ✔ | | platform_admin \| support |
| status | text | ✔ | 'pending' | pending \| accepted \| revoked |
| keycloak_user_id | uuid | ✔ | | |
| invited_by_id | uuid | ✔ | | Staff Keycloak sub |
| invited_by_email | citext | | | |
| invited_by_name | text | | | |
| invited_at | timestamptz | ✔ | now() | |
| last_sent_at | timestamptz | ✔ | now() | |
| send_count | int | ✔ | 1 | |
| accepted_at | timestamptz | | | |
| revoked_at | timestamptz | | | |
| version | int | ✔ | 1 | |
| updated_at | timestamptz | ✔ | now() | |

### `api_idempotency_keys`

| Column | Type | ✔ | Default | Notes |
|---|---|---|---|---|
| key | text | ✔ | | PK with scope. 16–128 chars [A-Za-z0-9_-] |
| scope | text | ✔ | | "u:&lt;userId&gt;" |
| method | text | ✔ | | |
| path | text | ✔ | | |
| request_hash | text | ✔ | | sha256 of the body |
| status | text | ✔ | 'in_progress' | in_progress \| completed |
| response_status | int | | | |
| response_body | jsonb | | | |
| created_at | timestamptz | ✔ | now() | |
| completed_at | timestamptz | | | |
| expires_at | timestamptz | ✔ | now() + 24 h | Hourly cleanup |
