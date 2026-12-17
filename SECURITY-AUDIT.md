# DocFlow Core: Security audit

**Date:** 16 December 2026 · **Branch:** `auth-keycloak` · **Scope:** API (`apps/api`), admin app (`apps/admin`), Keycloak realms (`infra/keycloak`), database (22 migrations, all SQL), infra/dev config.

This was a read-only review: no code was changed. Every finding below was checked against the code; file paths are relative to the repo root.

## Summary

| Area | Critical | High | Medium | Low | Verdict |
|---|---|---|---|---|---|
| Admin login and Keycloak | 0 | **1** | 1 | 6 | Fix MFA before go-live |
| API endpoints (authorization, Stripe, uploads) | 0 | 0 | 2 | 8 | Solid |
| Database and SQL | 0 | 0 | 2 | 7 | Solid, no SQL injection |

**The short version:**
- **No Critical issues. No SQL injection.** Every query is parameterised; no sort column or direction comes from the user.
- **One High:** staff (admin) logins have **no MFA**, and a password reset by email is enough to take over a `platform_admin`.
- **Customer data isolation holds:** every customer route checks the caller owns the organisation; customer tokens cannot reach `/admin`, and admin tokens cannot reach customer routes.
- The main remaining work is **rate limiting**, **database timeouts**, **one missing membership row**, and **housekeeping** (cleanup jobs, log redaction, seed data).

---

## 1. Make the admin more secure (do these first)

| # | Severity | Finding | Fix |
|---|---|---|---|
| A1 | **High** | **No MFA for staff.** `infra/keycloak/realms/realm-docflow-admin.json:9` allows password reset by email; `:20-24` has `CONFIGURE_TOTP` with `defaultAction: false`; there is no custom browser flow, so OTP is only asked for if a user chose to set it up. Staff invites only require `UPDATE_PASSWORD` and `UPDATE_PROFILE` (`apps/api/src/modules/staff/keycloak-admin.service.ts:87`). **Attack:** a phished staff password, or access to a staff mailbox (reset email or the 7-day invite link), gives full `platform_admin`: products, plans, staff, and every customer's data. | Set `CONFIGURE_TOTP.defaultAction: true`; add `CONFIGURE_TOTP` to the invite's `requiredActions`; add a browser flow with OTP (or WebAuthn) **Required**; turn `resetPasswordAllowed` off for the admin realm (an admin resets staff instead); cut the invite lifetime from 7 days to 24–72 h. |
| A2 | Medium | **Requests with no token or a bad token are never rate-limited.** `apps/api/src/app.guards.ts:13-17` runs `JwtAuthGuard` before `RateLimitGuard`, so a 401 is returned before anything is counted. **Attack:** unlimited token-guessing or JWT-verify load against `/admin/*`. | Add a cheap per-IP limiter that runs **before** auth (middleware or first guard). |
| A3 | Low | **Removing staff deletes any admin-realm user.** `apps/api/src/modules/staff/staff.service.ts:122-133` only checks the user exists, which probably includes the `service-account-core-admin-api` user (deleting it would break staff management). The "last platform admin" check also races: two admins removing each other at the same time can leave none. | Only allow removing users who hold `platform_admin`/`support` or have an invitation row; wrap check-and-delete in an advisory lock. |
| A4 | Low | **Admin searches write customer emails into the logs.** `apps/api/src/common/interceptors/logging.interceptor.ts:19` logs `originalUrl` including `?q=…`. | Log `req.path` only, or redact `q`. |
| A5 | Low | **`@Roles()` only works under `/admin`.** `apps/api/src/common/guards/jwt-auth.guard.ts:11,38` picks the realm by path regex; an admin controller mounted elsewhere would silently accept customer tokens. All 10 admin controllers are correctly under `admin/` today. | Fail at startup if `@Roles` is used outside `/admin`, or use an explicit `@AdminRealm()` decorator. |
| A6 | Low | **JWT algorithm and type not pinned.** `apps/api/src/modules/auth/keycloak-jwt.service.ts:37` calls `jwtVerify` without `algorithms`. Not exploitable today (jose blocks `none` and key confusion); this is hardening. | Pass `algorithms: ["RS256"]` and require `payload.typ === "Bearer"`. |
| A7 | Low | **Wildcard redirect URIs** for the admin client (`realm-docflow-admin.json:51,59`: `${CORE_ADMIN_URL}/*`). Low risk with PKCE and one origin. | Use exact URIs. |
| A8 | Low (unverified) | **Offline tokens** may be requestable by the public `core-admin` client (the default `offline_access` role/scope is not removed). | Remove `offline_access` from the admin realm's default roles and scopes. |
| A9 | Info | `KEYCLOAK_URL`, `CORS_ORIGINS` and `KEYCLOAK_ADMIN_CLIENT_SECRET` fall back to localhost/empty defaults. They fail closed, but silently. CORS has `credentials: true` though the API uses bearer tokens, not cookies (`apps/api/src/main.ts:43`). | Fail startup in production when they are unset; drop `credentials: true`. |
| A10 | Info | **Support staff can read every customer's data** (users, organisations, subscriptions, transactions, audit log). Looks intentional. | Confirm this is wanted. |

**Already good in the admin:** separate Keycloak realm for staff; tokens checked for signature, issuer and audience per realm; every write needs `platform_admin`; nothing admin is `@Public`; admin app uses PKCE, keeps tokens in memory (not localStorage), has no `dangerouslySetInnerHTML`, and only opens `https:` Stripe links; brute-force protection (3 failures), 14-character password policy, 5-minute access tokens, 15-minute idle sessions; helmet, 1 MB body limit, explicit CORS list, no Swagger, no stack traces in responses.

---

## 2. API endpoints

| # | Severity | Finding | Fix |
|---|---|---|---|
| B1 | Medium | **Free trials can be farmed.** A trial is limited per organisation (`apps/api/src/modules/organisations/product-start.ts:38,87`), and a user may own 5 organisations (`organisations.service.ts:79`), so one account gets 5 free trials per product, and new sign-ups repeat it. | Limit trials per **owner user** (and ideally per verified email); require a verified email before a trial. |
| B2 | Medium | **Checkout has no billing rate limit.** `@BillingLimit()` exists (`apps/api/src/common/decorators/rate-limit.decorator.ts:10`) but is used nowhere; `POST /v1/checkout/sessions` only has the general 60/min write limit. Each call creates a Stripe Price and Subscription, so one user can create thousands of orphan objects and eat the shared Stripe API quota. | Add `@BillingLimit()` to the checkout route; reuse one Stripe Price per plan instead of creating one per checkout. |
| B3 | Low | **Rate limiting behind a proxy.** `apps/api/src/config/rate-limit.config.ts:38` defaults to `TRUST_PROXY=false` and in-memory counters; behind a load balancer every visitor shares one IP bucket (30/min for all public traffic), and each API instance counts separately. | In production set `TRUST_PROXY`, use `RATE_LIMIT_STORE=redis`, and refuse to start without them. |
| B4 | Low | **Disabled users can still create organisations** (and start trials via the legacy `product` field): `profileOf` in `organisations.service.ts:209` never checks `status`. | Throw 403 unless `profile.status === 'active'`. |
| B5 | Low | **Any customer token works on customer routes, including product service accounts** (`kyb-api`, `crm-api` client-credentials tokens all carry the `core-api` audience; `jwt-auth.guard.ts:36-52` does not check `azp`). An XSS in KYB/CRM would also yield tokens valid on Core billing routes. | Reject service-account tokens outside `/internal`; optionally allow-list the login clients by `azp`. |
| B6 | Low | **Internal endpoints don't tie `product` to the caller.** `entitlements.controller.ts:25-26` and `organisation-access.controller.ts:24-25` accept any `product`, so `crm-api` can read KYB entitlements. | Map `azp` → product (`products.api_client_id`) and reject other products, as `internal-users.controller.ts:70-72` already does. |
| B7 | Low | **Products not on sale can be started/bought.** `product-start.ts:56` only blocks `retired` (so `coming_soon` can be trialled); checkout (`checkout.service.ts:90`) only checks the plan, so a retired product's active plan can be bought. | Require `product.status = 'active'` in both; archive plans when a product is retired. |
| B8 | Low | **Currencies without cents are charged 100×.** `apps/api/src/modules/plans/plans.dto.ts:17` accepts any 3-letter code but amounts are always ×100 (JPY 100 → ¥10,000). Admin-only. | Whitelist currencies (AED, USD, EUR…). |
| B9 | Low | **Retrying checkout with the same key can fail forever.** Stripe idempotency keys reuse the client key, but the body includes a fresh random id (`checkout.service.ts:98,113,126,225`), so Stripe rejects the retry. | Store the generated id with the idempotency row, or add an attempt number to the Stripe key. |
| B10 | Low | **Refunds and disputes never end access.** `stripe-webhook.service.ts:151-184` ignores `charge.refunded` and `charge.dispute.*`. | Handle disputes and full refunds by flagging or cancelling the subscription. |
| B11 | Info | `billingEmail` is never verified but becomes the Stripe customer email; product-logo processing uses sharp's default pixel limit (decompression bomb, admin-only); admin lists cap `limit` but not `page`. | Verify or default the billing email; set `limitInputPixels: 25e6`; cap `page`. |

**Already good:** no broken object-level authorization found: `OwnerGuard` returns the same 403 for unknown/other people's organisations, and ownership is re-checked under `FOR UPDATE`. Zod DTOs drop unknown keys, so no mass assignment (`role`, `status`, `price`, `stripeCustomerId`…). Stripe webhook verifies the signature on the raw body, de-duplicates events, ignores stale and test-mode events, and never trusts metadata; prices always come from the `plans` table. Uploads are checked by file bytes (PNG/JPG/WebP, no SVG), stored under server-generated names, private bucket. Emails escape every value; invite tokens are single-use Keycloak action tokens and stored only as hashes.

---

## 3. Database and SQL

### SQL injection sweep: clean
Every `.query(`, `createQueryBuilder`, `ORDER BY`, `LIKE`/`ILIKE` and interpolated SQL in `apps/api/src` was checked. User values always go through `$n` parameters; the only interpolated pieces are code constants; LIKE wildcards are escaped; search strings are capped at 100 characters; pagination is bounded.

### Findings

| # | Severity | Finding | Fix |
|---|---|---|---|
| C1 | Medium | **New organisations get no owner row in `organisation_members`.** The migration `1764232000000-OrganisationMembers.ts` backfills existing organisations, but nothing in the app writes to `organisation_members` (`organisations.service.ts:88` and the seed only insert into `organisations`). Any access logic built on membership will treat the real owner of a new organisation as a non-member. | Add a trigger that keeps the owner row in step with `organisations.owner_user_id` (SQL below), or insert it in the create transaction, plus a test. |
| C2 | Medium | **No database timeouts, while webhook transactions call Stripe holding row locks.** `apps/api/src/database/database.module.ts:9-17` sets only `max: 10`; `stripe-webhook.service.ts:133-147,161,172` calls Stripe inside a transaction with `FOR UPDATE` locks. A slow Stripe plus a burst of events can exhaust the pool and stall the whole API. | Call Stripe before opening the transaction; set `connectionTimeoutMillis`, `statement_timeout`, `idle_in_transaction_session_timeout` and `lock_timeout` (SQL below). |
| C3 | Low | **Idempotency keys are never cleaned up, and they keep Stripe client secrets.** The migration mentions an hourly cleanup job that does not exist; `response_body` stores the checkout `clientSecret` (`checkout.service.ts:63,167`). | Add a scheduled `DELETE FROM api_idempotency_keys WHERE expires_at < now()`; or don't store `clientSecret`. |
| C4 | Low | **Race on an expired idempotency key.** `apps/api/src/modules/checkout/idempotency.service.ts:48` deletes without checking it is still expired, so request B can delete request A's fresh row. Stripe keys and a unique index limit the damage. | `DELETE … WHERE scope=$1 AND key=$2 AND expires_at < now()`; also compare the stored `method`/`path`. |
| C5 | Low | **Email worker may send twice.** `apps/api/src/modules/mail/email-dispatcher.service.ts:61-83`: the claim lasts 2 minutes and the final update does not check the claim is still held. | Claim with a `locked_by` token and require it on completion; time out the PDF fetch. |
| C6 | Low | **No format check on some email columns:** `organisations.billing_email`, `staff_invitations.email`, `email_outbox.to_email` (unlike `users.email`). | Add the same CHECK, `NOT VALID` then `VALIDATE`. |
| C7 | Low | **A Core trial with no end date would never expire.** The schema allows a `trialing` row with no Stripe id and `trial_end IS NULL`. Today's code always sets it. | `CHECK (status <> 'trialing' OR stripe_subscription_id IS NOT NULL OR trial_end IS NOT NULL)`. |
| C8 | Low | **Scripts and seed data.** `apps/api/src/scripts/backfill-transactions.ts:20` ignores `DB_SSL`; the seed (`apps/api/src/database/seed/seed-users-organisations.ts:84`) only checks `NODE_ENV` and connects as the DB owner; `apps/api/src/database/seed/users-organisations.json` contains **real personal data** (a personal email address and a real company name) exported from a local database. | Reuse the SSL option; require `SEED_ALLOW=1` and a localhost host; replace seed data with `@example.com` data. |
| C9 | Low | **Logs can leak PII and secrets.** `DB_LOGGING=true` (`apps/api/src/config/database.config.ts:7`) logs every query with its parameters (emails, Stripe payloads, client secrets); `email-dispatcher.service.ts:76,87` logs recipient addresses. | In production use `logging: ["error", "warn"]` only; mask emails. |
| C10 | Info | New tables get DELETE by default for the app role (`infra/postgres/init/01-roles.sql` default privileges), so each migration must remember to revoke it (all current ones do). Production role setup is not in the repo. `stripe_events.payload` and `audit_log` (IP, user agent) have no retention plan. Two migrations share the timestamp `1764231500000`. `transactions.updated_at` has no touch trigger. | Drop DELETE from default privileges; document prod roles; set retention; renumber one migration. |
| C11 | Info | Dev-only infra: Postgres `postgres/postgres` and pgAdmin are bound to 127.0.0.1 (fine); **Keycloak 8080 and Mailpit are bound to all interfaces** with `admin/admin` in `start-dev`. The dev Keycloak seed has a `platform_admin` with a known password; production imports exclude `dev-seed` (keep it that way). Only `.env.example` files and dev placeholders are tracked in git. | Bind Keycloak and Mailpit to 127.0.0.1 in `infra/docker-compose.yml`. |

### SQL for C1 and C2

```sql
-- C1: keep the owner row in organisation_members in step with organisations.owner_user_id
CREATE FUNCTION trg_org_owner_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.owner_user_id IS NOT DISTINCT FROM OLD.owner_user_id THEN RETURN NEW; END IF;
  UPDATE organisation_members SET role = 'admin'
   WHERE org_id = NEW.id AND role = 'owner' AND user_id <> NEW.owner_user_id;
  INSERT INTO organisation_members (org_id, user_id, role, status)
  VALUES (NEW.id, NEW.owner_user_id, 'owner', 'active')
  ON CONFLICT (org_id, user_id) DO UPDATE
    SET role = 'owner', status = 'active', deactivated_at = NULL, removed_at = NULL;
  RETURN NEW;
END $$;
CREATE TRIGGER organisations_owner_member
  AFTER INSERT OR UPDATE OF owner_user_id ON organisations
  FOR EACH ROW EXECUTE FUNCTION trg_org_owner_member();

-- C2: timeouts for the application role
ALTER ROLE docflow_app SET statement_timeout = '15s';
ALTER ROLE docflow_app SET idle_in_transaction_session_timeout = '30s';
ALTER ROLE docflow_app SET lock_timeout = '5s';
```

### Table inventory

| Table | Purpose | Protections |
|---|---|---|
| `users` | Customer profiles | `keycloak_sub` unique; citext email with CHECK; status CHECK; no DELETE for the app |
| `organisations` | Customer tenants | unique `public_code`, `stripe_customer_id`, owner+name, owner+idempotency key; many CHECKs; no DELETE |
| `organisation_owner_history` | Ownership changes | SELECT/INSERT only |
| `organisation_members` | Membership | unique (org, user); one owner per org; product list checked by trigger (**see C1**) |
| `organisation_invitations` | Member invites | token stored as **sha256 hash**, unique; one pending invite per org + email |
| `products` | Catalogue | `code` immutable (trigger); unique `api_client_id`; no DELETE |
| `plans` | Prices | `numeric(12,2)` ≥ 0; product and code locked after publish (trigger) |
| `subscriptions` | Org × product | unique Stripe ids; one live + one incomplete per org/product; price snapshot numeric |
| `transactions` | Stripe invoices | unique `stripe_invoice_id`; numeric amounts ≥ 0 |
| `api_idempotency_keys` | Idempotency-Key | PK (scope, key); expiry; only table the app may DELETE from (**see C3, C4**) |
| `stripe_events` | Webhook inbox | `evt_` PK de-duplicates; full payload kept (**see C10**) |
| `outbox_events` | Events to products | partial index on due rows; no DELETE |
| `email_outbox` | Payment emails | unique `dedupe_key`; claimed with `FOR UPDATE SKIP LOCKED` (**see C5**) |
| `audit_log` | Audit trail | **append-only**: trigger blocks UPDATE/DELETE/TRUNCATE and grants are revoked |
| `staff_invitations` | Staff invites | one pending invite per email; no token stored (Keycloak sends it) |

**Already good:** least-privilege roles (`docflow_app` has no DDL and no DELETE on business tables; migrations run as `docflow_owner`); `synchronize: false`; TLS with `rejectUnauthorized: true`; all money is `numeric(12,2)`, never float; no cascading deletes; advisory locks for organisation creation and product start; `FOR UPDATE` and out-of-order guards in the webhook; audit and outbox rows written in the same transaction as the change.

---

## 4. Fix plan

**Before go-live (admin security)**
1. A1: turn on required MFA for staff, disable self-service reset, shorten invites.
2. A2 + B3: per-IP pre-auth rate limit; `TRUST_PROXY` and Redis store enforced in production.
3. C2: database timeouts; move Stripe calls out of webhook transactions.
4. C1: owner row in `organisation_members` (trigger + test).
5. C8 + C9: replace the real data in the seed file; production DB logging to errors only.

**Next sprint**
6. B2: `@BillingLimit()` on checkout. B1: trials per owner. B7: block non-active products.
7. A3: restrict staff removal + lock. A4: stop logging query strings.
8. C3/C4: idempotency cleanup job and conditional delete.
9. B5/B6: reject service-account tokens outside `/internal`; tie internal `product` to the caller.

**Hardening backlog**
A5–A9, B8–B11, C5–C7, C10–C11.

---

*Method: three independent read-only reviews (auth and admin; API business logic; database and SQL), each finding then re-checked against the code. Items marked "unverified" could not be confirmed from the code alone (they depend on Keycloak runtime behaviour).*
