# Stripe webhook on staging (Sandbox)

How to connect **Core API on staging** to a **Stripe Sandbox** (test mode) so payments from the Store update DocFlow
subscriptions, transactions and emails.

Related: Keycloak staging setup is in [infra/keycloak/STAGING.md](../../infra/keycloak/STAGING.md).

## How payments flow in DocFlow

```
Store (Next.js)                Core API                          Stripe Sandbox
───────────────                ────────                          ──────────────
Buy a plan  ──POST /api/v1/checkout/sessions──►  creates customer, price, subscription ──►
            ◄── client secret ──────────────
Card form (Stripe Elements, publishable key) ────────────────────────────────────────────►  payment
                                                                                              │
                               POST /api/v1/stripe/webhook  ◄──── signed event ──────────────┘
                               1. verify signature (STRIPE_WEBHOOK_SECRET)
                               2. save in stripe_events (once per evt_ id)
                               3. update subscriptions / transactions / emails
                               4. on failure: queue retry in Redis (BullMQ, 5 tries)
```

- Plans are **not** created in the Stripe dashboard. Core API creates the Stripe price and subscription at checkout from the plan
  in Core Admin (metadata: `subscriptionId`, `orgId`, `customerId`, `planId`, `productCode`). Nothing to set up in the Stripe product catalog.
- The webhook is the source of truth for the subscription status. A daily job (`RECONCILE_CRON`, default `0 3 * * *` Asia/Dubai)
  re-checks open subscriptions with Stripe in case a webhook was missed.

Code: `src/modules/stripe/stripe-webhook.controller.ts`, `stripe-webhook.service.ts`, `src/modules/checkout/checkout.service.ts`.

## What you need

| Item | Where it comes from |
|---|---|
| Stripe account with a **Sandbox** (or test mode) | Stripe dashboard, account owner |
| Core API deployed on staging with a **public https URL** (for example `https://api.staging.docflow.ae`) | Our deploy |
| Postgres with migrations run, and **Redis** (`REDIS_URL`) | Core API infra; Redis is needed for the retry queue and the daily reconcile job |
| Access to Key Vault / pipeline variables for API and Store | DevOps |

## 1. Get the API keys

1. Stripe dashboard → account picker (top left) → **Sandboxes** → create or open the DocFlow staging sandbox.
2. **Developers** → **API keys**:
   - **Secret key** `sk_test_...` → `STRIPE_SECRET_KEY` (API only, secret)
   - **Publishable key** `pk_test_...` → `STRIPE_PUBLISHABLE_KEY` (API) and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (Store)

Both keys must come from the **same** sandbox, and the webhook secret (step 2) too. Mixing sandboxes gives
"No such customer / price" errors or invalid signatures.

## 2. Create the webhook endpoint

Stripe dashboard (inside the sandbox) → **Developers** → **Webhooks** → **Add destination** (or **Add endpoint**):

| Setting | Value |
|---|---|
| Endpoint URL | `https://<staging-api-host>/api/v1/stripe/webhook` |
| Events from | Your account |
| API version | **`2025-08-27.basil`** (the version of our `stripe` SDK 18.5; the code reads fields that exist only in this version family, like `invoice.parent` and `confirmation_secret`) |
| Description | DocFlow Core API - staging |

Select **only** these events (the API ignores the rest, they would only fill `stripe_events`):

| Event | What Core API does |
|---|---|
| `customer.subscription.created` | Create / sync the subscription |
| `customer.subscription.updated` | Sync status, period, cancel at period end |
| `customer.subscription.deleted` | Mark subscription canceled |
| `invoice.paid` | Re-read subscription, record transaction with receipt link, queue "payment received" email |
| `invoice.payment_failed` | Re-read subscription, audit `subscription.payment_failed`, record failed transaction |
| `invoice.finalized` | Record transaction (open invoice) |
| `invoice.voided` | Record transaction (void invoice) |

After saving, open the endpoint → **Signing secret** → **Reveal** → copy `whsec_...` → `STRIPE_WEBHOOK_SECRET`.

The path has the global prefix `api` and URI version `v1` (`src/main.ts`). Without them Stripe gets 404.

## 3. Set the environment variables

**Core API (staging)** – Key Vault / pipeline, never in git:

```env
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...

# Needed for retries and the daily reconciliation
REDIS_URL=rediss://<staging-redis>:6380
REDIS_KEY_PREFIX=core:
# Optional (defaults shown)
RECONCILE_CRON=0 3 * * *
RECONCILE_TZ=Asia/Dubai
```

**Store (staging)**:

```env
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

`NEXT_PUBLIC_*` values are baked in at **build time** in Next.js: set it in the build pipeline, then rebuild the Store.
If it is missing, the payment page shows "Payments are not set up".

Restart the API after changing its variables.

> **Important: `NODE_ENV` on staging.** When `NODE_ENV=production`, the API **rejects every test event**
> (`400 Test events are not accepted in production`, see `stripe-webhook.service.ts`). A Stripe Sandbox only sends test
> events, so staging must not run with `NODE_ENV=production`, or the webhook will never work. Use for example `NODE_ENV=staging`.

## 4. Check the endpoint

1. **Reachability** – without a signature the API must answer 400, not 404 / 401 / 503:
   ```bash
   curl -i -X POST https://<staging-api-host>/api/v1/stripe/webhook -H "Content-Type: application/json" -d '{}'
   # Expected: 400 "Missing body or Stripe-Signature"
   ```
   | Answer | Meaning |
   |---|---|
   | 400 Missing body or Stripe-Signature | Good: route works |
   | 404 | Wrong path (missing `/api/v1`) or old API build |
   | 401 / 403 | A proxy or gateway in front of the API blocks it (the route itself is public) |
   | 503 Webhook is not configured | `STRIPE_WEBHOOK_SECRET` not set |

2. **Signed test event** – with the [Stripe CLI](https://docs.stripe.com/stripe-cli) logged in to the sandbox:
   ```bash
   stripe login                      # choose the staging sandbox
   stripe trigger customer.subscription.created
   ```
   In the dashboard → Webhooks → our endpoint → **Event deliveries**: status **200**. A triggered event uses a random
   customer that is not linked to an organisation, so the response body may say `ignored` or a failure is logged: that is fine,
   it proves the signature check works.

3. **Full flow from the Store** (the real test):
   1. Sign in to the staging Store, pick a published plan, go to payment.
   2. Pay with test card `4242 4242 4242 4242`, any future date, any CVC.
   3. Within seconds:
      - Stripe → Event deliveries: all **200**
      - Core Admin → **Subscriptions**: status `active` (or `trialing` for a plan with trial)
      - Core Admin → **Transactions**: a paid invoice with receipt link
      - The "payment received" email is queued (Core Admin → **Email outbox**)

   Other test cards:
   | Card | Result |
   |---|---|
   | `4000 0025 0000 3155` | Asks for 3-D Secure |
   | `4000 0000 0000 0341` | Card saved, later payment fails → `invoice.payment_failed` |
   | `4000 0000 0000 9995` | Declined (insufficient funds) |

## Local development (for comparison)

Locally there is no public URL, so the Stripe CLI forwards events:

```bash
stripe listen --forward-to localhost:<api-port>/api/v1/stripe/webhook
# prints whsec_... -> put it in apps/api/.env as STRIPE_WEBHOOK_SECRET
```

That `whsec_` belongs to the CLI only. Staging uses the signing secret of the dashboard endpoint from step 2.

## Troubleshooting

| Symptom (Stripe "Event deliveries" or API log) | Cause / fix |
|---|---|
| 400 `Invalid Stripe signature` | Wrong `STRIPE_WEBHOOK_SECRET` (another endpoint, the CLI secret, or another sandbox), or a proxy changes the body. The API needs the raw body unchanged (`rawBody: true` in `main.ts`): no proxy may re-encode JSON. |
| 400 `Test events are not accepted in production` | `NODE_ENV=production` on staging (see step 3). |
| 503 `Webhook is not configured` | `STRIPE_WEBHOOK_SECRET` empty. |
| 503 `Payments are not configured` (checkout) | `STRIPE_SECRET_KEY` empty. |
| 500 | Processing failed **and** the retry could not be queued (Redis down). Stripe retries for up to 3 days. Check `REDIS_URL`. |
| 200 but subscription not updated | Look at the `stripe_events` table: `status` = `failed` with `error`, retried automatically 5 times (exponential backoff). `ignored` = event type we do not handle. |
| `No such customer` / `No such price` | Keys from different sandboxes, or the database still holds ids from another Stripe account. |
| Store: "Payments are not set up" | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` missing at Store build time. |
| Events arrive with a different shape / missing fields | Endpoint API version is not `2025-08-27.basil`. Create a new endpoint with that version and update the secret. |

Useful query:

```sql
SELECT stripe_event_id, type, status, attempts, error, received_at
FROM stripe_events ORDER BY received_at DESC LIMIT 20;
```

## Going to production later

- Create a **new** endpoint in the **live** account (not the sandbox) with the production API URL, same events and API version.
- Use live keys `sk_live_` / `pk_live_` and the new `whsec_`. Production runs with `NODE_ENV=production`, which only accepts live events.
- Never copy sandbox customer or subscription ids into the production database.
