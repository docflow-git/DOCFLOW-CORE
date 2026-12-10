# Keycloak

Two realms, configured as code with [keycloak-config-cli](https://github.com/adorsys/keycloak-config-cli).

| File | Realm | Purpose |
|---|---|---|
| `realms/realm-docflow.json` | `docflow` | Customers and the KYB product. One login, SSO across products. |
| `realms/realm-docflow-admin.json` | `docflow-admin` | DocFlow staff only (Core Admin). Separate so a customer can never get `platform_admin`; stricter password rules. Login is email + password only (no OTP/MFA). |

Keycloak = login only. Company roles (owner/admin/member) live in the Core database; product roles (maker, checker, …) live in each product. The `docflow` realm has no realm roles.

## Why keycloak-config-cli

- The same files are used in every environment.
- Changes are applied on each run (idempotent; no `down -v` needed).
- Supports `$(env:NAME)` and `$(env:NAME:-default)` variables, so URLs and secrets differ per environment without editing the files.

## Layout

- `realms/` – the template, applied in **every** environment.
- `dev-seed/` – dev users only, applied **only** locally (the compose file mounts it; staging/production never point at it).
- `env/` – `local.env` (dev values, committed), `staging.env.example`, `production.env.example`. Real `*.env` files are git-ignored.
- `extensions/email-otp/` – our Keycloak extension (Java 21, Maven): the email code, the invite email lock, the cleanup task, the `docflow-email` email theme.
- `providers/` – built jars mounted into Keycloak (`pnpm build:keycloak`; git-ignored).
- `scripts/` – `build-providers.mjs` (`pnpm build:keycloak`) and `e2e-email-otp.mjs` (`pnpm test:keycloak-e2e`).

## Run (local)

```bash
docker compose -f infra/docker-compose.yml up -d
```

- Admin console: http://localhost:8080 (admin / admin)
- Mailpit: http://localhost:8026
- Realms: http://localhost:8080/realms/docflow and /realms/docflow-admin

Before the first start, and after changing the login theme or the extension: stop Keycloak, `pnpm build:keycloak`, start it again.
After editing a realm file, re-apply with `pnpm keycloak:config` (`docker compose -f infra/docker-compose.yml run --rm keycloak-config`).

## Sign-up and the email code (docflow realm)

Checked against Keycloak 26.8.1.

| Setting (realm-docflow.json) | Value | Why |
|---|---|---|
| `verifyEmail` | `false` | With it on, 26.8 ignores the password typed on the register form and asks for it after the email link (`RegistrationPassword`). |
| required action `VERIFY_EMAIL` | disabled | The link-based check is replaced by the code. |
| required action `VERIFY_EMAIL_OTP` | enabled | Our extension. Added to every user whose email is not verified, so no token is issued before the code. |
| `registrationFlow` | `docflow registration` | Built-in steps + **terms enforced** + `docflow-invite-email` (locks the email to `login_hint`). |
| `emailTheme` | `docflow-email` | The code email (other emails come from the parent `keycloak` theme). |
| `userProfile` | `lastName` optional | One-word names. (`attributes.userProfileEnabled` must be set for keycloak-config-cli to import it.) |

Code rules: 6 digits; only a salted SHA-256 hash is kept, in the login session; 10 minutes; 5 wrong tries then a new code is needed;
a new code at most every 60 s; at most 20 wrong codes per user per 24 h (Keycloak's shared single-use store). "Use a different
email" (not on invites) changes the address up to 3 times per login and sends a code to the new one.

What 26.8.1 does natively (no extension needed): `prompt=create` opens Create account; `login_hint` prefills Sign in and is carried into
Create account; logout with `id_token_hint` + an allowed `post_logout_redirect_uri` redirects without a confirmation page (it is still shown
when the ID token belongs to another browser session); `email` / `email_verified` are in tokens through the default `email` scope.

### Never-verified accounts

A task in the extension runs daily (first run 10 min after start, `DOCFLOW_OTP_CLEANUP_INITIAL_DELAY_SECONDS`; interval
`DOCFLOW_OTP_CLEANUP_INTERVAL_MINUTES`, default 1440), cluster-aware (one node per run), in realms where `VERIFY_EMAIL_OTP` is enabled. It
deletes accounts still unverified **24 h** after creation, or **72 h** for accounts created by Core's deprecated CRM invite that have not
set a password yet (`UPDATE_PASSWORD` pending, no password). Verified users and service accounts are never touched. Core rows are not
removed (Core only creates a row once a user has a token, so normally there is none).

### Product clients and invites

Pattern for `kyb-web` (and the future workspace / e-invoicing clients): public client, PKCE S256, the `core-api` (+ product API)
audience mappers, and both `redirectUris` and `post.logout.redirect.uris` allowing `<APP_URL>/invite/accept*` (the `<APP_URL>/*`
entry already covers it; it is listed on its own so it is not lost if `/*` is narrowed). `<APP_URL>` comes from the environment, so
the same file covers local, staging and production.

Dev users (from `dev-seed/`, local only):

| Realm | Email | Password | Notes |
|---|---|---|---|
| docflow | owner@acme.test | Owner12345 | |
| docflow | member@acme.test | Member12345 | |
| docflow-admin | super@docflow.test | SuperAdmin123! | `platform_admin`; email + password only |

## Environment files

All files are in `env/` and list the same keys.

- `local.env` – dev only, **committed**. Used by every service in `infra/docker-compose.yml` (db, Keycloak, keycloak-config-cli, Mailpit). Contains dev passwords and secrets on purpose.
- `staging.env.example`, `production.env.example` – placeholders only (`<from-key-vault>`). Copy to `staging.env` / `production.env` (git-ignored) or inject the variables from the pipeline. Real secrets and passwords come from Azure Key Vault.
- `dev-seed/` (dev users) is local only: only `local.env` lists it in `IMPORT_FILES_LOCATIONS`; staging and production use `/config/realms/*.json`.

## Variables

| Name | Required | Dev value | Production source |
|---|---|---|---|
| `KC_SSL_REQUIRED` | no (default `external`) | `none` | `external` |
| `CORE_STORE_URL` | no | http://localhost:3003 | pipeline variable (https) |
| `CORE_ACCOUNTS_URL` | no | http://localhost:5182 | pipeline variable (https) |
| `CORE_WEBSITE_URL` | no | http://localhost:3010 | pipeline variable (https) |
| `KYB_WEB_URL` | no | http://localhost:5174 | pipeline variable (https) |
| `CRM_WEB_URL` | no | http://localhost:5179 | pipeline variable (https) |
| `CRM_WEB_DOCKER_URL` | no | http://localhost:8088 (CRM frontend in Docker) | pipeline variable (https) |
| `CORE_ADMIN_URL` | no | http://localhost:5180 | pipeline variable (https) |
| `CORE_API_SECRET` | **yes, no default** | dev-core-api-secret | Azure Key Vault |
| `CORE_ADMIN_API_SECRET` | **yes, no default** | dev-core-admin-api-secret | Azure Key Vault |
| `KYB_API_SECRET` | **yes, no default** | dev-kyb-api-secret | Azure Key Vault |
| `CRM_API_SECRET` | **yes, no default** | dev-crm-api-secret | Azure Key Vault |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_FROM` | no | mailpit / 1025 / no-reply@docflow.test | real mail provider / Key Vault |

A missing secret variable makes the import fail; it never falls back to a dev secret.

## Clients

| Realm | Client | Type | Used by |
|---|---|---|---|
| docflow | `core-store` | public, PKCE S256 | Core Store (3003) |
| docflow | `core-website` | public, PKCE S256 | Marketing website (3010): sign in / sign up |
| docflow | `core-accounts` | public, PKCE S256 | Core Accounts (5182) |
| docflow | `core-api` | confidential, service account | Core API (manages users) |
| docflow | `kyb-web` | public, PKCE S256 | KYB dashboard (5174) |
| docflow | `kyb-api` | confidential, service account only | KYB backend calling Core `/internal/*` |
| docflow | `crm-web` | public, PKCE S256 | CRM frontend (5179 dev, 8088 in Docker) |
| docflow | `crm-api` | confidential, service account only | CRM backend (3000) calling Core `/internal/*` |
| docflow-admin | `core-admin` | public, PKCE S256 | Core Admin (5180) |
| docflow-admin | `core-admin-api` | confidential, service account | Core API (invites and manages staff) |

## Audience rules

- Core API accepts tokens with `aud = core-api` (`/v1`, `/internal`).
- KYB API accepts tokens with `aud = kyb-api` (`kyb-web` tokens carry both `core-api` and `kyb-api`).
- CRM API accepts tokens with `aud = crm-api` (`crm-web` tokens carry both `core-api` and `crm-api`).
- `/admin` accepts only `docflow-admin` realm tokens (`platform_admin` or `support`).
- `/webhooks/stripe` is verified by the Stripe signature, not Keycloak.

## Staging

Step-by-step deploy with the DocFlow login and account UI: [STAGING.md](./STAGING.md).

## Production

- `KC_SSL_REQUIRED=external`, https URLs only.
- Secrets from Azure Key Vault, injected as env vars.
- Never point keycloak-config-cli at `dev-seed/`; create staff users separately.
- Run keycloak-config-cli as a pipeline step against the same `realms/*.json` files.
- Keycloak behind Azure Front Door; 2+ replicas.
