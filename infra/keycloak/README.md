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

## Run (local)

```bash
docker compose -f infra/docker-compose.yml up -d
```

- Admin console: http://localhost:8080 (admin / admin)
- Mailpit: http://localhost:8026
- Realms: http://localhost:8080/realms/docflow and /realms/docflow-admin

After editing a realm file, re-apply with `docker compose -f infra/docker-compose.yml run --rm keycloak-config`.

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
