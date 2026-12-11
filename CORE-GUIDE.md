# DocFlow Core: how everything fits together

A guide to the whole repository: what each app does, how Keycloak fits in, how a customer moves through the system,
and how to run it. For smaller details see `apps/accounts/README.md`, `infra/keycloak/README.md` and `ROADMAP.md`.

## 1. What Core is

DocFlow sells several products (KYB, Workspace CRM, and more later). **Core** is the shared layer under all of them:

| Core handles | Products handle |
|---|---|
| Who the customer is (login, profile) | Their own features and data |
| Organisations (one per product) | Company members and product roles |
| Products, plans and prices | |
| Payment (Stripe), subscriptions, invoices | |
| Telling a product "this organisation may use you" | Asking Core for that answer |

Rule of thumb: **Keycloak says who you are. Core says what you bought. The product says what you can do inside it.**

## 2. The pieces

| Folder | What it is | Port |
|---|---|---|
| `apps/api` | Core API (NestJS + PostgreSQL + Redis) | 4100 |
| `apps/admin` | Staff dashboard (Vite + React) | 5180 |
| `apps/store` | Customer store and checkout (Next.js) | 3003 |
| `apps/website` | Public website, all-products page (Next.js) | 3010 |
| `apps/accounts` | Keycloak login theme and My Account pages (Vite + React) | 5182 (stand-alone) |
| `packages/ui` | Shared design tokens, fonts, components | |
| `packages/auth` | Shared Keycloak helpers for the web apps | |
| `packages/shared` | Shared types and schemas | |
| `infra/` | Docker Compose: Keycloak, PostgreSQL, Redis, pgAdmin, Mailpit, realm files, themes | see below |

Infrastructure ports (all from `infra/docker-compose.yml`):

| Service | URL |
|---|---|
| Keycloak | http://localhost:8080 (admin / admin) |
| Core database (PostgreSQL) | localhost:5433 |
| Redis | localhost:6381 |
| pgAdmin | http://localhost:5062 |
| Mailpit (test emails) | http://localhost:8026 (SMTP 1026) |

Other DocFlow products run separately: KYB web 5174, CRM web 5179.

## 3. Keycloak

Keycloak does one job: **login**. Passwords, sessions, email verification (a 6-digit code), reset links. It is configured as code
in `infra/keycloak/realms/` and applied by keycloak-config-cli each time Docker starts, so every environment gets the same setup.

### Two realms

| Realm | Who | Why separate |
|---|---|---|
| `docflow` | Customers, and the people using KYB / Workspace | One login across all products (SSO) |
| `docflow-admin` | DocFlow staff only | A customer can never receive a staff role; stricter passwords |

### Clients (apps allowed to sign in)

| Client | Realm | Used by |
|---|---|---|
| `core-website` | docflow | Website sign in / sign up |
| `core-store` | docflow | Store and checkout |
| `core-accounts` | docflow | Stand-alone account page (port 5182) |
| `core-api` | docflow | The audience Core API tokens must carry |
| `kyb-web`, `kyb-api` | docflow | KYB product (the `-api` clients are service accounts) |
| `crm-web`, `crm-api` | docflow | Workspace CRM product |
| `core-admin`, `core-admin-api` | docflow-admin | Staff dashboard and its API |

Every customer token gets an **audience mapper** for `core-api`. Without it the API answers 401, so a new web client must have it.

### Themes

- **Login theme `docflow`**: Sign in, Create account, reset password, email code. Built from `apps/accounts/src/login` with Keycloakify into a JAR. Keycloak reads the JAR when it starts.
- **Email code extension** (`infra/keycloak/extensions/email-otp`, Java): required action `VERIFY_EMAIL_OTP`, the registration step `docflow-invite-email`, the daily cleanup of never-verified accounts, and the `docflow-email` email theme. `pnpm build:keycloak` builds it and the login theme into `infra/keycloak/providers` (mounted into Keycloak).

### Sign-up and email verification

- The customer registers themselves (Full name, Email, Password, Confirm password, Terms). The form posts straight to Keycloak; the password never goes through Core.
- Keycloak then emails a **6-digit code** (10 minutes, 5 tries per code, a new code at most once a minute, at most 20 wrong codes per user per day). The code is entered on the next page; then the email is verified and the user goes back to the app's `redirect_uri`. No token is issued before that.
- The realm's built-in link-based "Verify email" is **off** (with it on, Keycloak 26.8 discards the password typed on the form).
- Accounts still unverified 24 hours after creation are deleted daily by Keycloak (72 hours for accounts created by the CRM invite below that have not set a password yet).

### Invites (token-link flow)

Products keep their own invitations. The product emails its own link; when the person opens it the product sends them to Keycloak with
`login_hint=<invited email>` and `redirect_uri=https://<product>/invite/accept?token=…` (add `prompt=create` to open Create account directly).

- Existing account: the sign-in page has the email filled in.
- New account: Create account keeps the invited email (read-only) and the code page hides "Use a different email". After the code, the person lands on `redirect_uri`.
- The product must still check on its server that the signed-in email (`email`, `email_verified` in the token) matches the invitation.
- Wrong account signed in: the product sends the browser to the end-session endpoint with `id_token_hint` and `post_logout_redirect_uri=<the invite page>`. No confirmation page is shown when the ID token belongs to the current browser session.
- Each product client allows `<app>/invite/accept*` as a redirect and post-logout URI (see `kyb-web` in `realm-docflow.json`).

**`POST /v1/internal/users/invite` is deprecated.** It creates the Keycloak account for the product and emails a set-password link. Only the
CRM still uses it (the contract is unchanged; it now asks only for `UPDATE_PASSWORD`, and the email code is asked on the first sign-in).
**The CRM must move to the token-link flow above.** KYB and new products must not use it.
- **Account theme `docflow-account`**: the My Account area (Profile, Security, Sessions). Lives in `infra/keycloak/themes/docflow-account`, built from `apps/accounts/src/account-app`. No restart needed after a rebuild.

### Dev users (local only, from `dev-seed/`)

| Realm | Email | Password |
|---|---|---|
| docflow | owner@acme.test | Owner12345 |
| docflow | member@acme.test | Member12345 |
| docflow-admin | super@docflow.test | SuperAdmin123! |

## 4. The Core API (`apps/api`)

All routes start with `/api/v1`. Every route needs a valid Keycloak token unless marked public. Responses look like `{ "data": ..., "meta": ... }`.

| Module | What it does |
|---|---|
| `users` | Saves the customer on the first `GET /v1/me` after login. Admin user list. |
| `organisations` | Create and list organisations. **One product per organisation**: the same company name can exist once for KYB and once for Workspace. The product comes from the calling app (website, store, `kyb-api`, `crm-api`). |
| `products` | Admin creates and edits products, uploads a logo (Azure Blob or local disk). `GET /v1/products` is public and feeds the website's all-products page. |
| `plans` | Draft, publish and archive prices per product. |
| `checkout`, `stripe` | Creates a Stripe Checkout session; the webhook confirms payment. |
| `subscriptions`, `transactions` | What each organisation bought and every payment. |
| `entitlements` | `GET /v1/internal/entitlements`: lets a product ask what an organisation may use. Service tokens only. |
| `internal/users` | `GET /v1/internal/users/by-sub/:sub`: a product looks up a user and their organisations (only for its own product). |
| `staff` | Staff invitations. |
| `audit-log` | Records who changed what. |
| `email-outbox`, `mail` | Emails are queued, sent through SMTP, retried on failure. |
| `outbox` | Subscription change events are written here. **Nothing sends them yet** (see `ROADMAP.md`). |
| `storage` | File storage (Azure Blob or local). |

Database changes are migrations in `apps/api/src/database/migrations`. The API uses two database users:
`docflow_app` (runtime, limited) and `docflow_owner` (migrations).

## 5. The web apps

- **Website** (`apps/website`): public all-products page with sign in / sign up, footer and partner logos. After login it calls `/v1/me` so the user is saved in the Core database. The user menu links to My Account.
- **Store** (`apps/store`): the product checkout and the customer's store area. Billing details, transaction history and refer-and-earn pages exist as **screens only**, with sample data and no backend yet.
- **Admin** (`apps/admin`): staff dashboard for products, plans, organisations (with their first product and every product they subscribe to), users, subscriptions, transactions, staff and audit log.
- **Accounts** (`apps/accounts`): not a normal website. It is the look of Keycloak's own pages. See `apps/accounts/README.md`.

## 6. A customer's journey

1. **Visit** the website at `/all-products`; the product list comes from the public API.
2. **Sign up**: the website sends the browser to Keycloak (`docflow` login theme). The customer types the 6-digit code emailed to them (Mailpit locally).
3. **Back on the website**, the app calls `GET /v1/me`; Core saves the user.
4. **Create an organisation** (`/organisations/new?return=<product>` in My Dashboard). Organisations are shared across products; the product is started with `POST /v1/organisations/:id/products/:product/start` (a trial, or pending until checkout).
5. **Buy a plan** in the store: Core creates a Stripe Checkout session, the customer pays, Stripe calls `POST /v1/stripe/webhook`, Core stores the subscription and transaction and emails a receipt.
6. **Open the product**. The product asks Core `GET /v1/organisations/:id/access?product=` (or `GET /v1/internal/entitlements`, same query) to see what the organisation has.
7. **Manage the account**: My Account (name, password, sessions) is served by Keycloak using the `docflow-account` theme.

## 7. Run it locally

```bash
pnpm install

# 1. Infrastructure
pnpm build:keycloak                                    # login theme + email code extension; needs JDK 21 and Maven; once, and after changes
pnpm keycloak:up                                       # Keycloak, database, Redis, Mailpit

# 2. API
cp apps/api/.env.example apps/api/.env                 # fill in Stripe and storage values
pnpm --filter @docflow/api migration:run
pnpm dev:api

# 3. Apps (each in its own terminal, or `pnpm dev` for all)
pnpm dev:admin      # 5180
pnpm dev:store      # 3003
pnpm dev:website    # 3010
pnpm dev:accounts   # 5182 (optional)
```

Copy each app's `.env.example` to `.env` (or `.env.local`) first. If the browser shows a CORS error, add the app's URL to
`CORS_ORIGINS` in `apps/api/.env` and restart the API.

### Stripe, locally

```bash
stripe listen --forward-to localhost:4100/api/v1/stripe/webhook
stripe listen --print-secret      # put this value in STRIPE_WEBHOOK_SECRET
```

Use the `stripe listen` secret locally. The Dashboard secret is for the deployed endpoint only. A mismatch gives `400`.

## 8. Common problems

| Symptom | Cause and fix |
|---|---|
| Login pages look old | The jars are old. Stop Keycloak, `pnpm build:keycloak`, start Keycloak |
| API returns 401 for a new web app | The Keycloak client has no `core-api` audience mapper |
| `ERR_CONNECTION_REFUSED` on port 4100 | The API is not running or was not restarted after a change |
| CORS error | App URL missing from `CORS_ORIGINS`; `.env.local` can override `.env` |
| Stripe webhook answers 400 | Wrong `STRIPE_WEBHOOK_SECRET` (see section 7) |
| New user not in the database | The app never called `GET /v1/me` after login |
| Organisation missing in admin | Admin lists organisations of every product; check the product filter |

## 9. What is not built yet

See `ROADMAP.md`. The main gaps: delivering events to products, customer subscription management (cancel, upgrade, invoices),
failed-payment handling, organisation settings, deployment files, and a real backend for the store's billing screens.
