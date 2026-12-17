# DocFlow Core: how everything fits together

A guide to the whole repository: what each app does, how Keycloak fits in, how a customer moves through the system,
and how to run it. For smaller details see `apps/accounts/README.md`, `infra/keycloak/README.md` and `ROADMAP.md`.

## 1. What Core is

DocFlow sells several products (KYB, Workspace CRM, and more later). **Core** is the shared layer under all of them:

| Core handles | Products handle |
|---|---|
| Who the customer is (login, profile) | Their own features and data |
| Organisations (shared across products) and their **members**: who belongs, role (owner, admin, member), which products | Roles and permissions inside the product |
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

Members of an organisation are invited by **Core** (`POST /v1/organisations/:id/invitations`, see [Members](#members)); the link goes to
My DocFlow (`/invite/accept#token=…`), which signs the person in with the flow below. A product that still has its own invitations
uses the same flow: the product emails its own link; when the person opens it the product sends them to Keycloak with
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
| `organisations` | Create and list organisations. Organisations are shared across products; each one has exactly one owner member row. `GET /v1/me/organisations?role=owner,admin` also lists the ones the caller is admin of. |
| `members` | Members, invitations and seats of an organisation (owner and admins). `GET /v1/internal/organisations/:id/members` for the products' daily sync. See [Members](#members). |
| `products` | Admin creates and edits products, uploads a logo (Azure Blob or local disk). `GET /v1/products` is public and feeds the website's all-products page. |
| `plans` | Draft, publish and archive prices per product. |
| `checkout`, `stripe` | Creates a Stripe Checkout session; the webhook confirms payment. |
| `subscriptions`, `transactions` | What each organisation bought and every payment. |
| `entitlements` | `GET /v1/internal/entitlements`: lets a product ask what an organisation may use. Service tokens only. |
| `internal/users` | `GET /v1/internal/users/by-sub/:sub`: a product looks up a user and their organisations (only for its own product): the ones they own, and those where they are an active member with that product. |
| `staff` | Staff invitations. |
| `audit-log` | Records who changed what. |
| `email-outbox`, `mail` | Emails are queued, sent through SMTP, retried on failure. |
| `outbox` | Subscription and member (`member.added/updated/removed`) events are written here. **Nothing sends them yet.** |
| `storage` | File storage (Azure Blob or local). |

Database changes are migrations in `apps/api/src/database/migrations`. The API uses two database users:
`docflow_app` (runtime, limited) and `docflow_owner` (migrations).

<a id="members"></a>
### Members

Core is the single source of truth for **who belongs to which organisation**. Products keep their own roles and permissions inside the
product, and a copy of the members they are told about.

**Tables.** `organisation_members` (one row per organisation and person: `role` owner | admin | member, `status` active | deactivated |
removed, `products[]`, `version`) and `organisation_invitations` (by email; only the SHA-256 of the token is stored). Rows are never
deleted: removing someone sets `removed`, and inviting them again brings the same row back. Every organisation has exactly one owner row
(= `organisations.owner_user_id`, always active); ownership transfer is not built yet.

**Invitations come from the products.** A product's team page (KYB) invites through Core's internal API; Core owns the invitation, the
seat check, the email and the accept page (My DocFlow `/invite/accept`), and after accepting sends the person to that product's `app_url`.

| Route (service token; the product is the token's `azp`) | What it does |
|---|---|
| `POST /v1/internal/organisations/:id/invitations` `{ email, invitedByUserId, product, productRoles[] }` | `product` must be the caller's (403 `PRODUCT_MISMATCH`); `invitedByUserId` must be an active member with that product (403 `INVITER_NOT_MEMBER`). Seat check as always (409 `SEAT_LIMIT` / `PRODUCT_NOT_ACTIVE`). Answers `{ outcome: "invited", invitation }` (email sent, nothing emitted until accepted), `{ outcome: "added", member }` (already an active member: the product is added at once, no email) or `{ outcome: "already_member" }`. A deactivated member is 409 `MEMBER_DEACTIVATED`. |
| `GET /v1/internal/organisations/:id/invitations` | The calling product's pending invitations (expired ones included). |
| `POST /v1/internal/organisations/:id/invitations/:invId/resend` `{ byUserId }` | New token, expiry and email. Only invitations for the calling product. |
| `POST /v1/internal/organisations/:id/invitations/:invId/revoke` `{ byUserId }` | Revokes (`revoked_by` = that person). |
| `DELETE /v1/internal/organisations/:id/members/:userId/products/:product` | The person loses that product (seat freed) and stays a member. Own product only (403 `PRODUCT_MISMATCH`); never the owner (409 `OWNER_IMMUTABLE`); 404 `PRODUCT_NOT_ASSIGNED`. |
| `GET /v1/internal/organisations/:id/seats?product=` | `{ product, live, limit, used }` for "4 of 5 seats used". Own product only. |

On these product routes "no seat left" is **422** `SEAT_LIMIT { product, limit, used }` (the same code and body as the 409 elsewhere).

`productRoles` are the role codes chosen in the product. Core does not check them against any list: it stores them on the invitation
(`product_roles`) and forwards them on the events for that product. It never changes them afterwards: roles live in the product.

**API for the organisation itself** (customer realm; the caller must be an active member of the organisation, otherwise 404
`ORG_NOT_FOUND`; a plain member may only read the member list, everything else is 403 `NOT_ORG_ADMIN`). My DocFlow's Members page is
read-only and only uses `GET …/members` and "Remove from organisation". The customer invitation routes (create, list, resend, revoke under
`/v1/organisations/:id/invitations`) were removed: products invite through the internal API above.

| Route | What it does |
|---|---|
| `GET /v1/organisations/:id/members?status=` | Members (removed ones with `?status=removed`) and `seats: [{ product, live, limit, used }]`; for the owner and admins also `invitations` (pending and expired, read-only). Invitations last 7 days (`MEMBER_INVITE_TTL_DAYS`). |
| `PATCH /v1/organisations/:id/members/:userId` `{ version, status?, products? }` | No role change (400 if `role` is sent). 409 `VERSION_CONFLICT` for a stale version. |
| `DELETE /v1/organisations/:id/members/:userId` | "Remove from organisation": status `removed`. Owner only. |
| `POST /v1/invitations/lookup` `{ token }` | Public, rate-limited per IP: what the invitation page shows. While the invitation can still be accepted (pending, not expired) it also returns `productRoles` and `accountState`: `none` (no Keycloak account for the email: register), `active` (has a password: sign in), `no_password` (account exists, password never set), or `null` when Keycloak could not be asked. Never for unknown, expired, revoked or used tokens. |
| `POST /v1/invitations/set-password` `{ token }` | Public, rate-limited per IP. For `no_password`: Keycloak emails a set-password link (UPDATE_PASSWORD, 72 h, client `MY_DOCFLOW_CLIENT_ID`) back to `/invite/accept`. 409 `ACCOUNT_NOT_FOUND` / `ACCOUNT_HAS_PASSWORD` otherwise. |
| `POST /v1/invitations/accept` `{ token }` | Signed in; the verified email must be the invitation's (403 `EMAIL_NOT_VERIFIED`, `INVITATION_EMAIL_MISMATCH`); used, revoked, expired: 410. |

The token is always in the request body or the link's `#fragment`, never in a URL path or query string (those end up in logs).

**Rules (MVP: the organisation roles in use are owner and member).** "Remove from organisation" is the **owner's** alone (403
`OWNER_ONLY` for anyone else). The customer PATCH changes status and products only: it has no role field (a request with `role` is
400), so no API makes an admin or changes a role; ownership transfer is not built yet. Nobody changes their own status or removes
themselves (403 `CANNOT_CHANGE_SELF`). The owner is never deactivated or removed (409 `OWNER_IMMUTABLE`, also a database CHECK).
The `admin` role is still allowed in the database (no migration); such a row reads as "Member" in My DocFlow and can only change
status and products of plain members.

**Seats.** For each product, active members with it + pending, unexpired invitations for it must stay within `plans.seats_included` of the
organisation's live subscription (`NULL` = unlimited; the owner counts). "Live" = `isLiveAccess(accessStatus())`: a trial not over,
active, or past_due (Stripe's grace). No live subscription: 409 `PRODUCT_NOT_ACTIVE`; full: 409 `SEAT_LIMIT { product, limit, used }`.
Checked under an advisory lock per (organisation, product) on invite, resend, accept, reactivation and adding a product, so two requests
for the last seat cannot both get it. A deactivated member takes no seat until reactivated.

**Owner products.** When a subscription becomes live (a trial starts, or Stripe activates a payment), the owner gets that product
(`member.added`). A cancellation changes no membership: access is controlled by entitlements.

**Member events: the contract for products** (`outbox_events`, `aggregate_type = 'member'`, `destination` = the product).

Every change to a membership is judged **per product**, comparing what that product could see before and after. A person counts for
product P while their membership is `active` or `deactivated` and P is in their `products`. One event per product over old ∪ new:

| For product P | Event P receives | What P does |
|---|---|---|
| The person was not there and now is (joined with P, P added to an existing member, a removed member came back) | `member.added` | Create (or re-activate) its copy, with `productRoles` |
| The person was there and still is, and status, role or products changed (including deactivated, or another product added/removed) | `member.updated` | Update its copy; block access while `status` is not `active` |
| The person was there and is not any more (P removed from them, or removed from the organisation) | `member.removed` | Mark its copy removed (never delete it) |

Examples: a member with [kyb, crm] changed to [kyb, ws] → kyb `member.updated`, crm `member.removed`, ws `member.added`. KYB adds itself
to an existing Workspace member → kyb `member.added` (with KYB's roles), workspace `member.updated`.

Payload (all three): `{ org_id, user_id, email, status, role, products, version, productRoles }`.
- `role` is the **organisation** role (owner | admin | member); roles inside a product are the product's.
- `productRoles` is set on `member.added` / `member.updated` **when the change came from that product's invitation** (an accepted
  invitation, or the product adding itself to an existing member): the role codes the product sent, unchanged (Core does not check them).
  Otherwise `null`: Core has nothing to say about roles and the product keeps the roles it has. Always `null` on `member.removed`.
  Core never changes product roles afterwards.
- `version` is the membership row's version: a product ignores an event whose version is not newer than the one it holds (events can
  arrive late or twice).
- The owner's row gets `member.added` per product when that product's subscription goes live. A cancelled subscription changes no
  membership (access is controlled by entitlements). Changes made directly in the database (backfill, a user disabled) emit nothing; the
  daily sync below brings products up to date.

**Daily full sync.** `GET /v1/internal/organisations/:id/members?page=&limit=` (service tokens; the product is the token's `azp`) lists the
active and deactivated members that have the calling product, with their version. **A member missing from the list must be marked
removed in the product's copy, never deleted** (products keep history that refers to the person). A product blocks a person whose copy
is not active or lacks the product, on every request (Core does not end Keycloak sessions on removal).

**Core Admin (staff).** `GET /v1/admin/organisations/:id/members` and `…/invitations?status=` (support and platform_admin);
`POST …/invitations/:invId/resend`, `DELETE …/invitations/:invId` and `DELETE …/members/:userId { reason }` (platform_admin; the reason,
10–500 characters, goes into `audit_log.reason`). Staff never change roles or products and never touch the owner (409
`OWNER_IMMUTABLE`). The same service does the work, so seats, events and audit are as for the owner's actions, with
`actor_type = 'staff'`; a staff revoke is recorded in `revoked_by_staff` (staff are not Core users). `GET /v1/admin/users/:id`
lists every organisation a customer belongs to, with their role. In the admin app: the organisation panel's **Members** tab and the
user panel (click a user).

**Users.** When a Core user becomes disabled or deleted, all their memberships except owner rows become `removed` (database trigger; the
products see it in the daily sync). Deleting a user who owns an organisation that is not closed is refused.

**Core is the only source of members.** `GET /v1/internal/users/by-sub/:sub` returns the organisations the person owns (`isOwner: true`,
`role: "owner"`) and those where they are an active admin or member with the calling product (`isOwner: false`, `role`). (The old
`MEMBERS_SOURCE` switch is gone.)

**Invitation email:** `email_outbox` kind `member_invitation`, link `MY_DOCFLOW_URL/invite/accept#token=…`. The link (with the token) is
removed from the stored payload once the email is sent; the admin email view never shows links.

**Database tests.** The members tests run against a real Postgres (locks, triggers, constraints): a separate `docflow_test` database
(`infra/postgres/init/02-test-db.sql`; for an existing api-db run it by hand, then apply the migrations to it). Set
`TEST_DATABASE_URL=postgresql://docflow_app:docflow_app@localhost:5433/docflow_test`; without it those tests are skipped.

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

The main gaps: delivering events to products (member and subscription events are written to the outbox, nothing sends them yet),
the members UI in My DocFlow (step 1c),
ownership transfer, PostgreSQL row-level security, customer subscription management (cancel, upgrade, invoices),
failed-payment handling, organisation settings, deployment files, and a real backend for the store's billing screens.
