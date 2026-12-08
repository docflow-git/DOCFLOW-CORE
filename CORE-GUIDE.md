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
| `apps/api` | Core API (NestJS + PostgreSQL + Redis) | 4101 |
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

Keycloak does one job: **login**. Passwords, sessions, email verification, reset links. It is configured as code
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

- **Login theme `docflow`**: Sign in, Create account, reset password, verify email. Built from `apps/accounts/src/login` with Keycloakify into a JAR in `apps/accounts/dist_keycloak`. Keycloak reads the JAR when it starts.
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
- **Admin** (`apps/admin`): staff dashboard for products, plans, organisations (with the product each was created from), users, subscriptions, transactions, staff and audit log.
- **Accounts** (`apps/accounts`): not a normal website. It is the look of Keycloak's own pages. See `apps/accounts/README.md`.

## 6. A customer's journey

1. **Visit** the website at `/all-products`; the product list comes from the public API.
2. **Sign up**: the website sends the browser to Keycloak (`docflow` login theme). The customer verifies their email (Mailpit locally).
3. **Back on the website**, the app calls `GET /v1/me`; Core saves the user.
4. **Create an organisation** in a product. Core records which product it was created from.
5. **Buy a plan** in the store: Core creates a Stripe Checkout session, the customer pays, Stripe calls `POST /v1/stripe/webhook`, Core stores the subscription and transaction and emails a receipt.
6. **Open the product**. The product asks Core `GET /v1/internal/entitlements` to see what the organisation bought.
7. **Manage the account**: My Account (name, password, sessions) is served by Keycloak using the `docflow-account` theme.

## 7. Run it locally

```bash
pnpm install

# 1. Infrastructure
pnpm --filter @docflow/accounts build-keycloak-theme   # needs JDK 17+ and Maven; once, and after theme changes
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
stripe listen --forward-to localhost:4101/api/v1/stripe/webhook
stripe listen --print-secret      # put this value in STRIPE_WEBHOOK_SECRET
```

Use the `stripe listen` secret locally. The Dashboard secret is for the deployed endpoint only. A mismatch gives `400`.

## 8. Common problems

| Symptom | Cause and fix |
|---|---|
| Login pages look old | The theme JAR is old. Stop Keycloak, rebuild the theme, start Keycloak |
| API returns 401 for a new web app | The Keycloak client has no `core-api` audience mapper |
| `ERR_CONNECTION_REFUSED` on port 4101 | The API is not running or was not restarted after a change |
| CORS error | App URL missing from `CORS_ORIGINS`; `.env.local` can override `.env` |
| Stripe webhook answers 400 | Wrong `STRIPE_WEBHOOK_SECRET` (see section 7) |
| New user not in the database | The app never called `GET /v1/me` after login |
| Organisation missing in admin | Admin lists organisations of every product; check the product filter |

## 9. What is not built yet

See `ROADMAP.md`. The main gaps: delivering events to products, customer subscription management (cancel, upgrade, invoices),
failed-payment handling, organisation settings, deployment files, and a real backend for the store's billing screens.
