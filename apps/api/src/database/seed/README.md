# Seed: users and organisations

Loads customer **users** and their **organisations** into an environment (local or staging), so staging has the same test
data as local. Each organisation's `product` is started (a trial or pending subscription on the product's default plan).
Nothing else is seeded: no products, plans, paid subscriptions, transactions or Stripe data.

| File | What |
|---|---|
| `users-organisations.json` | The data (exported from the local database) |
| `seed-users-organisations.ts` | The script |

## What the script does

For each **user** in the JSON:
1. Looks the email up in Keycloak (customer realm `docflow`). If missing, creates it with the password in `SEED_USER_PASSWORD`.
2. Looks up the Core `users` row by `keycloak_sub`. If missing, inserts it. An existing row is never changed.

For each **organisation** (organisations are shared across products: they belong to the owner, not to a product):
3. Looks it up by owner + name. If missing, inserts it (with no product) plus its first `organisation_owner_history` row.
4. If it has a `product`, starts it with the same logic as `POST /v1/organisations/:id/products/:product/start`: a trial when
   the default plan (active, public, lowest sort order) has trial days, otherwise a pending subscription. An existing one is kept.
   A product that does not exist yet, or has no active public plan, is **skipped** with a warning (fix it in Core Admin, run again).

It is safe to run again: nothing is duplicated. It refuses to run with `NODE_ENV=production`.

Not copied on purpose:
- **ids, `keycloak_sub`, `public_code`**: generated fresh in each environment (Keycloak gives each user a new id).
- **`stripe_customer_id`**: belongs to one Stripe account; a new customer is created at the first checkout.

## Run

### Local

Needs `api-db` and `keycloak` running (`docker compose -f infra/docker-compose.yml up -d`) and `apps/api/.env`.

```bash
pnpm --filter @docflow/api seed:users-orgs
```

The local users already exist, so this only fills in what is missing.

### Staging

Run from a machine or pipeline step that can reach the staging database and Keycloak. Environment variables win over `.env`:

```bash
NODE_ENV=staging \
MIGRATION_DATABASE_URL="postgresql://<owner-user>:<password>@<server>.postgres.database.azure.com:5432/docflow?sslmode=require" \
DB_SSL=true \
KEYCLOAK_URL=https://auth.staging.docflow.ae \
KEYCLOAK_CUSTOMER_REALM=docflow \
KEYCLOAK_CUSTOMER_CLIENT_ID=core-api \
KEYCLOAK_CUSTOMER_CLIENT_SECRET=<CORE_API_SECRET from Key Vault> \
SEED_USER_PASSWORD='<a test password>' \
pnpm --filter @docflow/api seed:users-orgs
```

Before running on staging:
- Migrations are applied (`pnpm --filter @docflow/api migration:run`).
- The products used in the JSON (`kyb`, `workspace`) exist, created by the first staff admin in Core Admin.
  Otherwise those organisations are skipped.
- The Keycloak realm import has run (the `core-api` client and its secret exist).

| Variable | Required | Meaning |
|---|---|---|
| `MIGRATION_DATABASE_URL` (or `DATABASE_URL`) | yes | Core database. The owner role is preferred, like migrations. |
| `DB_SSL` | staging: `true` | TLS to Azure PostgreSQL |
| `KEYCLOAK_URL` | yes | Keycloak base URL |
| `KEYCLOAK_CUSTOMER_REALM` / `KEYCLOAK_CUSTOMER_CLIENT_ID` | no (`docflow` / `core-api`) | Realm and service client (needs `manage-users`, which the realm file gives it) |
| `KEYCLOAK_CUSTOMER_CLIENT_SECRET` | yes | `CORE_API_SECRET` |
| `SEED_USER_PASSWORD` | only when a user is new in Keycloak | Password for **every** created user. The realm rule is 10+ characters with upper case, lower case and a number. Share it only with testers. |
| `SEED_FILE` | no | Use another JSON file instead of `users-organisations.json` |

## Update the data

Edit `users-organisations.json` by hand, or export again from the local database:

```bash
docker compose -f infra/docker-compose.yml exec -T api-db psql -U postgres -d docflow -c \
  "SELECT u.email, u.first_name, u.last_name, u.email_verified FROM users u WHERE u.status = 'active'" -c \
  "SELECT o.name, u.email AS owner, o.billing_email,
          (SELECT s.product_code FROM subscriptions s WHERE s.org_id = o.id ORDER BY s.created_at LIMIT 1) AS product,
          o.signup_source, o.country
     FROM organisations o JOIN users u ON u.id = o.owner_user_id WHERE o.status <> 'closed'"
```

Format:

```json
{
  "users": [
    { "email": "owner@acme.test", "firstName": "Ahmed", "lastName": "Owner", "emailVerified": true, "locale": "en", "timezone": "Asia/Dubai" }
  ],
  "organisations": [
    { "name": "Acme LLC", "ownerEmail": "owner@acme.test", "billingEmail": "owner@acme.test", "product": "kyb", "signupSource": "self", "country": "AE" }
  ]
}
```

`ownerEmail` must be one of the `users`. `signupSource` is `self`, `staff` or `import`.

## Errors

| Message | Fix |
|---|---|
| `<email> is not in Keycloak: set SEED_USER_PASSWORD` | Set the variable, or create the user in Keycloak first |
| `users row for <email> points to keycloak_sub X, but Keycloak has Y` | The database and Keycloak do not belong together (for example a copied database). Fix that row by hand; the script never relinks accounts on its own. |
| `"<org>": product "<code>" does not exist yet` | Create the product in Core Admin and run again |
| `"<org>": product "<code>" has no active public plan yet` | Publish a plan for it in Core Admin and run again |
| `Keycloak token request failed: 401` | Wrong `KEYCLOAK_CUSTOMER_CLIENT_SECRET`, or the realm import has not run |
| `Refusing to seed with NODE_ENV=production` | By design: never seed test data into production |
