# Deploy Keycloak to staging (with the DocFlow UI)

How to run Keycloak on **https://auth.staging.docflow.ae** with the DocFlow login pages and account area.

Local setup is in [README.md](./README.md). The UI code is explained in [apps/accounts/README.md](../../apps/accounts/README.md).

## What gets deployed

| Part | Source | How it reaches Keycloak in staging |
|---|---|---|
| Keycloak server | `quay.io/keycloak/keycloak:26.8.2` | Custom image (step 2) |
| keycloak-config-cli | `adorsys/keycloak-config-cli:6.6.0-26.8.1` | No build for 26.8.2 exists; the admin REST API is the same within 26.8.x and this tag was tested against the 26.8.2 server |
| **Login theme** `docflow` (sign in, register, reset password, …) | `apps/accounts/src/login` → `docflow-theme.jar` | Copied into `/opt/keycloak/providers` in the image |
| **Email code extension** (required action `VERIFY_EMAIL_OTP`, invite email lock, cleanup, `docflow-email` theme) | `infra/keycloak/extensions/email-otp` → `docflow-email-otp.jar` | Copied into `/opt/keycloak/providers` in the image. **Required**: the realm file enables `VERIFY_EMAIL_OTP` and uses its flow step |
| **Account area** `docflow-account` (profile, security, sessions) | `apps/accounts/src/account-app` → `infra/keycloak/themes/docflow-account` | Copied into `/opt/keycloak/themes` in the image |
| Realms, clients, themes per realm | `infra/keycloak/realms/*.json` | Applied by keycloak-config-cli (step 5) |
| Database | Azure Database for PostgreSQL | `KC_DB_URL` |
| Secrets | Azure Key Vault | Env vars |

**Upgrading an existing Keycloak to 26.8.2:** deploy the new image first, then run keycloak-config-cli at once (the realm files use the `kc-admin-api` scope that 26.8.2 creates). See README, "Admin REST API audience".

Locally the themes are **mounted** as volumes and caching is off. In staging they are **built into the image** and
caching stays on. A UI change therefore means a new image (see [Update the UI](#update-the-ui)).

## What must be provided (not in the old env files)

The person deploying cannot finish without these. Send them through Key Vault or a secure channel, never in chat or git.

| # | What | Who creates it | Where it goes | Without it |
|---|---|---|---|---|
| 1 | **Email of the first staff admin** | Product owner decides | User in the `docflow-admin` realm with role `platform_admin` (see [First staff admin](#first-staff-admin)) | Nobody can sign in to Core Admin, so the `kyb` and `workspace` products cannot be created and the KYB and CRM `/me` endpoints keep returning 503 |
| 2 | **Azure SMTP username + password** | Azure admin, in the Azure portal (see [Azure SMTP for Keycloak](#azure-smtp-for-keycloak)) | `SMTP_USER`, `SMTP_PASSWORD` in `staging.env` / Key Vault | No sign-up verification and no password-reset emails |
| 3 | **Stripe keys** (test mode for staging) | Stripe account owner, in the Stripe dashboard | `apps/api` env: `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | Payments and the Stripe webhook answer 503 ("Payments are not configured" / "Webhook is not configured") |

### First staff admin

Staging never loads `dev-seed/`, so there is no `super@docflow.test`. Create the first admin once, by hand:

1. Open https://auth.staging.docflow.ae/admin and sign in with the master-realm admin.
2. Switch to the realm **docflow-admin** → **Users** → **Create user**: set the email (provided in item 1), first and last name, turn **Email verified** on.
3. **Role mapping** → **Assign role** → realm role **`platform_admin`**.
4. **Credentials** → set a temporary password (or **Send email** → *Update Password* once SMTP works).
5. That person signs in to Core Admin (`CORE_ADMIN_URL`) and creates the products **`kyb`** and **`workspace`**. Further staff are invited from Core Admin.

### Azure SMTP for Keycloak

The Azure Communication Services **connection string** in the old env files only works for the API's email SDK.
Keycloak sends mail over plain SMTP, which needs a separate SMTP username and password:

1. **Entra ID** → **App registrations** → **New registration** (for example `docflow-keycloak-smtp-staging`). Create a **client secret** under *Certificates & secrets*: this is the **SMTP password**. Note its expiry date.
2. On the **Communication Services** resource → **Access control (IAM)** → give the app the role **Communication and Email Service Owner** (or a custom role with send permission).
3. Same resource → **SMTP Usernames** → **Add SMTP Username** → pick the app and enter a username (for example `keycloak-staging@staging.docflow.ae`): this is the **SMTP username**.
4. Make sure the sender domain is a **verified domain connected** to the resource, and `SMTP_FROM` is one of its MailFrom addresses (not `no-reply@kyb.local`).

Values for `staging.env`:

```env
SMTP_HOST=smtp.azurecomm.net
SMTP_PORT=587
SMTP_AUTH=true
SMTP_STARTTLS=true
SMTP_USER=<SMTP username from step 3>
SMTP_PASSWORD=<client secret from step 1>
SMTP_FROM=no-reply@staging.docflow.ae
```

Then re-run the realm import (step 5): the SMTP settings are stored in the realms. Test from the admin console:
**Realm settings** → **Email** → **Test connection**.

### Stripe keys

From the Stripe dashboard in **test mode**: **Developers** → **API keys** gives `sk_test_...` and `pk_test_...`.
**Developers** → **Webhooks** → add the endpoint `https://<staging-api-host>/api/v1/stripe/webhook`; its signing secret
(`whsec_...`) is `STRIPE_WEBHOOK_SECRET`. These go in the API's environment, not in Keycloak.

## Prerequisites

- Node + pnpm (repo root `pnpm install`)
- **JDK 17+** and **Apache Maven** on the PATH (needed by Keycloakify to build the JAR)
- Docker, and push access to the container registry (for example Azure Container Registry)
- A PostgreSQL database `keycloak` and a user for it
- DNS `auth.staging.docflow.ae` pointing to the proxy / Front Door, with a TLS certificate
- The staging secrets in Key Vault (list in step 3)

## 1. Build the UI

From the repo root:

```bash
pnpm install

# Login theme + email code extension -> infra/keycloak/providers/{docflow-theme.jar,docflow-email-otp.jar}
# (needs JDK 21 and Maven; runs the extension's unit tests)
pnpm build:keycloak

# Account area -> infra/keycloak/themes/docflow-account/account/resources/app/{app.js,app.css}
pnpm --filter @docflow/accounts build:account
```

Check both outputs exist:

```bash
ls infra/keycloak/providers/docflow-theme.jar infra/keycloak/providers/docflow-email-otp.jar
ls infra/keycloak/themes/docflow-account/account/resources/app/
```

## 2. Build the Keycloak image

Save this as `infra/keycloak/Dockerfile`:

```dockerfile
# Build stage: add the DocFlow themes and pre-build Keycloak (faster start, no build at boot)
FROM quay.io/keycloak/keycloak:26.8.2 AS builder

ENV KC_DB=postgres
ENV KC_HEALTH_ENABLED=true
ENV KC_METRICS_ENABLED=true

# Login theme (Keycloakify JAR) + email code extension
COPY infra/keycloak/providers/docflow-theme.jar infra/keycloak/providers/docflow-email-otp.jar /opt/keycloak/providers/
# Account area theme (FreeMarker template + built React bundle)
COPY infra/keycloak/themes/docflow-account /opt/keycloak/themes/docflow-account

RUN /opt/keycloak/bin/kc.sh build

# Runtime stage
FROM quay.io/keycloak/keycloak:26.8.2
COPY --from=builder /opt/keycloak/ /opt/keycloak/
ENTRYPOINT ["/opt/keycloak/bin/kc.sh"]
CMD ["start", "--optimized"]
```

Build from the **repo root** (the Dockerfile copies from `apps/` and `infra/`) and push:

```bash
TAG=$(git rev-parse --short HEAD)
REGISTRY=<registry>.azurecr.io

docker build -f infra/keycloak/Dockerfile -t $REGISTRY/docflow-keycloak:$TAG .
az acr login --name <registry>
docker push $REGISTRY/docflow-keycloak:$TAG
```

Notes:
- `start` (not `start-dev`): production mode, theme caching **on**. Do not copy the `KC_SPI_THEME_CACHE_*` lines from `local.env`.
- `KC_DB`, `KC_HEALTH_ENABLED`, `KC_METRICS_ENABLED` are build options: changing them needs a new image.

## 3. Prepare the environment

```bash
cp infra/keycloak/env/staging.env.example infra/keycloak/env/staging.env   # git-ignored
```

Replace every `<from-key-vault>` and `<server>` with the real value, or inject the variables from the pipeline / Key Vault
references instead of using a file.

| Group | Variables |
|---|---|
| Database | `KC_DB_URL`, `KC_DB_USERNAME`, `KC_DB_PASSWORD` |
| First admin | `KC_BOOTSTRAP_ADMIN_USERNAME`, `KC_BOOTSTRAP_ADMIN_PASSWORD` |
| Hostname / proxy | `KC_HOSTNAME=https://auth.staging.docflow.ae`, `KC_PROXY_HEADERS=xforwarded`, `KC_HTTP_ENABLED=true` |
| Config CLI | `KEYCLOAK_URL`, `KEYCLOAK_USER`, `KEYCLOAK_PASSWORD`, `IMPORT_FILES_LOCATIONS=/config/realms/*.json` |
| Client secrets (**required, no default**) | `CORE_API_SECRET`, `CORE_ADMIN_API_SECRET`, `KYB_API_SECRET`, `CRM_API_SECRET` |
| App URLs (redirect URIs) | `CORE_STORE_URL`, `CORE_ACCOUNTS_URL`, `CORE_WEBSITE_URL`, `CORE_ADMIN_URL`, `KYB_WEB_URL`, `CRM_WEB_URL`, `CRM_WEB_DOCKER_URL` |
| Email | `SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`, `SMTP_AUTH`, `SMTP_STARTTLS`, `SMTP_USER`, `SMTP_PASSWORD` |
| Login footer links | `DOCFLOW_PRIVACY_URL`, `DOCFLOW_TERMS_URL` |

> **Add the CRM values.** `staging.env.example` does not list `CRM_API_SECRET`, `CRM_WEB_URL` or `CRM_WEB_DOCKER_URL`, but
> `realm-docflow.json` uses them. Without `CRM_API_SECRET` the realm import **fails**; without the URLs the `crm-web` client
> falls back to `http://localhost:*` redirect URIs.

`IMPORT_FILES_LOCATIONS` must be `/config/realms/*.json` only. Never include `dev-seed/` in staging.

## 4. Run Keycloak

The container listens on **8080** (HTTP, TLS ends at the proxy) and **9000** (health and metrics, keep it private).

### Option A: a VM with Docker Compose

`infra/docker-compose.staging.yml`:

```yaml
name: docflow-keycloak-staging

services:
  keycloak:
    image: <registry>.azurecr.io/docflow-keycloak:<tag>
    env_file:
      - ./keycloak/env/staging.env
    ports:
      - "127.0.0.1:8080:8080"   # the reverse proxy (nginx / Front Door origin) forwards to this
    restart: unless-stopped
    healthcheck:
      test:
        - CMD-SHELL
        - |
          exec 3<>/dev/tcp/127.0.0.1/9000
          echo -e 'GET /health/ready HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n' >&3
          grep -q '"status": "UP"' <&3
      interval: 10s
      timeout: 5s
      retries: 30
      start_period: 60s

  keycloak-config:
    image: adorsys/keycloak-config-cli:6.6.0-26.8.1
    env_file:
      - ./keycloak/env/staging.env
    volumes:
      - ./keycloak:/config:ro
    depends_on:
      keycloak:
        condition: service_healthy
    restart: "no"
```

```bash
docker compose -f infra/docker-compose.staging.yml up -d keycloak
docker compose -f infra/docker-compose.staging.yml logs -f keycloak   # wait for "started in ...s"
```

The reverse proxy must send `X-Forwarded-For`, `X-Forwarded-Proto` and `X-Forwarded-Host`, and only it may reach port 8080.

### Option B: Azure Container Apps

```bash
az containerapp create \
  --name docflow-keycloak-staging \
  --resource-group <rg> \
  --environment <containerapps-env> \
  --image <registry>.azurecr.io/docflow-keycloak:<tag> \
  --registry-server <registry>.azurecr.io \
  --target-port 8080 --ingress external \
  --min-replicas 1 --max-replicas 2 \
  --cpu 1 --memory 2Gi \
  --secrets kc-db-password=keyvaultref:<kv-secret-uri>,identityref:<identity> \
  --env-vars KC_DB_PASSWORD=secretref:kc-db-password KC_HOSTNAME=https://auth.staging.docflow.ae KC_PROXY_HEADERS=xforwarded ...
```

Add every variable from step 3 the same way (secrets as `secretref:`). With more than one replica, Keycloak needs
clustering (default `jdbc-ping` in 26 uses the shared database); keep 1 replica in staging if that is not set up.

## 5. Apply the realms

keycloak-config-cli creates or updates the `docflow` and `docflow-admin` realms, their clients, and sets
`loginTheme: docflow` and `accountTheme: docflow-account`. It is idempotent: run it on every deploy.

```bash
# Option A (compose)
docker compose -f infra/docker-compose.staging.yml run --rm keycloak-config

# Or from any machine / pipeline that can reach https://auth.staging.docflow.ae
docker run --rm \
  --env-file infra/keycloak/env/staging.env \
  -v "$PWD/infra/keycloak:/config:ro" \
  adorsys/keycloak-config-cli:6.6.0-26.8.1
```

It should end with `keycloak-config-cli ran in ...`. An error like `Environment variable 'CRM_API_SECRET' not found` means a
secret is missing (step 3).

The bootstrap admin from `KC_BOOTSTRAP_ADMIN_*` is meant to be temporary. After the first deploy, create a permanent admin in
the `master` realm (or a service account for keycloak-config-cli), update `KEYCLOAK_USER` / `KEYCLOAK_PASSWORD`, and delete
the bootstrap user.

## 6. Check it works

| Check | URL / action | Expected |
|---|---|---|
| Ready | `curl http://<host>:9000/health/ready` (inside the network) | `"status": "UP"` |
| Realm | https://auth.staging.docflow.ae/realms/docflow/.well-known/openid-configuration | JSON, `issuer` is the https URL |
| Login UI | https://auth.staging.docflow.ae/realms/docflow/account | Redirects to the **DocFlow** sign-in page (not the grey Keycloak one) |
| Admin login UI | https://auth.staging.docflow.ae/realms/docflow-admin/account | DocFlow sign-in page |
| Register + email | Create an account | Verification email arrives from `SMTP_FROM` |
| Account area | Click the email link | DocFlow account area (Profile, Security, Sessions) |
| Footer links | Sign-in page footer | Go to `DOCFLOW_PRIVACY_URL` / `DOCFLOW_TERMS_URL` |
| Apps | Sign in from store, website, admin on staging | Redirect back works, no `Invalid redirect_uri` |

Then point the apps at staging Keycloak:

| App | Variables |
|---|---|
| `apps/api` | `KEYCLOAK_URL=https://auth.staging.docflow.ae`, `KEYCLOAK_*_CLIENT_SECRET` = the same secrets as step 3 |
| `apps/admin` | `VITE_KEYCLOAK_URL=https://auth.staging.docflow.ae` (build time) |
| `apps/accounts`, store, website | Their `*_KEYCLOAK_URL` set to the staging URL |

## Update the UI

1. Change code in `apps/accounts`.
2. Rebuild both parts (step 1). Commit the regenerated `infra/keycloak/themes/docflow-account/account/resources/app/` files.
3. Build and push a new image with a new tag (step 2).
4. Deploy the new tag (step 4). Run keycloak-config-cli again only if realm files changed.

Keycloak caches themes in production mode, so a restart with the new image is what makes changes visible. Browsers may
cache the old CSS/JS for a short time: test in a private window.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Default Keycloak login page instead of DocFlow | JAR missing from the image (`docker run --rm --entrypoint ls <image> /opt/keycloak/providers`), or realm import not run (`loginTheme` not set). In the admin console: Realm settings → Themes. |
| Account page is blank | `resources/app/app.js` missing in the image: run `build:account` before `docker build`. Check the browser console. |
| `Invalid parameter: redirect_uri` | The app URL in step 3 does not match the app's real URL (scheme, host, port). Fix the variable and re-run step 5. |
| Redirect loops / `http://` links / mixed content | `KC_HOSTNAME` not the https URL, or the proxy does not send `X-Forwarded-*` headers (`KC_PROXY_HEADERS=xforwarded`). |
| `HTTPS required` | Expected over plain HTTP with `KC_SSL_REQUIRED=external` from outside: use the https URL. |
| Realm import fails on a missing variable | A secret without a default is not set (`CORE_API_SECRET`, `CORE_ADMIN_API_SECRET`, `KYB_API_SECRET`, `CRM_API_SECRET`). |
| No emails | Check `SMTP_*` values; re-run step 5 after changing them (they are stored in the realm). |
| Old UI after deploy | The container still runs the old tag, or the browser cached it. |
| Keycloakify or extension build fails | JDK 21 or Maven not on the PATH. On Windows, stop any local Keycloak that locks the jars in `infra/keycloak/providers`. |
| Sign-up shows an error / no code email | `docflow-email-otp.jar` missing from the image (realm import also fails on the unknown `docflow-invite-email` step), or SMTP not set. |
