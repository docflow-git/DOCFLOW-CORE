# DocFlow Core: roadmap

What Core has today, what is missing, and what to build next.
Based on a review of the code on 5 December 2026. Update it when something is finished.

## What Core has today

| Area | Built |
|---|---|
| Login | Keycloak (customer and staff realms), DocFlow login theme, account pages |
| Users | Profile saved on first `GET /v1/me`, admin list, invite from a product |
| Organisations | Create and list, one product per organisation, admin list |
| Products | Admin create and edit, logo upload, public catalogue |
| Plans | Draft, publish, archive |
| Payments | Stripe checkout, webhook, transactions, receipt email |
| Access for products | `GET /v1/internal/entitlements`, `GET /v1/internal/users/by-sub/:sub` |
| Staff tools | Staff invitations, audit log, email outbox with retry |
| Safety | Rate limiting, idempotency on checkout, API tests |

## Missing: do these first

These affect paying customers or the other products.

- [ ] **Send events to products.** Core writes rows to `outbox_events` when a subscription changes, but nothing reads or sends them. Products only find out by asking.
      Need: a worker that delivers them, with retries and a signed request.
- [ ] **Customer subscription management.** A customer can only buy.
      Need: view plan, cancel, resume, upgrade or downgrade, change card, download invoices. Today a second purchase answers `ALREADY_SUBSCRIBED`. Stripe's Billing Portal covers most of this quickly.
- [ ] **Failed payment handling.** Email the customer, show a warning, and decide how long access continues.
- [ ] **Organisation settings.** There is no way to edit or close an organisation after creating it (name, address, TRN, billing email).
- [ ] **Admin actions on organisations and users.** Admin can only read. Need: suspend, reactivate, close, disable a user.
- [ ] **TRN verification.** Admin shows "Pending" and products can require a verified TRN, but there is no screen or endpoint to verify one.
- [ ] **VAT and tax invoices.** Plans are saved with `vat_inclusive = false`, but I found no tax calculation in checkout, so VAT does not appear to be added. Confirm with your accountant, then check UAE tax invoice requirements (TRN, VAT amount, numbering).

## Missing: needed before production

- [ ] **Deployment.** No Dockerfiles and no CI pipeline. Need build, test and migration steps for each app.
- [ ] **Secrets.** Move to a vault. Rotate any key that was shared in chat or email (Azure storage key). Use separate Stripe, Keycloak and storage values per environment.
- [ ] **Stripe webhook for production.** Create the endpoint in the Stripe Dashboard and use its secret. The `stripe listen` secret is only for local work.
- [ ] **Monitoring.** Error tracking, logs, and alerts for failed webhooks, failed emails and stuck subscriptions.
- [ ] **Backups.** Scheduled backups for both databases (API and Keycloak), and a tested restore.
- [ ] **Rate limiting store.** Use `RATE_LIMIT_STORE=redis` when running more than one API instance.
- [ ] **Two-factor login**, at least for staff.
- [ ] **Remove seed users** outside local development.
- [ ] **Legal pages.** Real Terms, Privacy and Refund pages, and a way to delete or export a customer's data.
- [ ] **Tests for the web apps.** Only the API has tests.

## Features to add next

- [ ] **Organisation members and roles.** Core only knows the owner. Members live inside each product today. Decide if Core should manage them.
- [ ] **Transfer ownership.** The history table exists; there is no endpoint.
- [ ] **Customer home ("My apps").** One page: my organisations, my subscriptions, open each product.
- [ ] **Store home page** with all products and prices. Today it is a test page that prints the signed-in user; the real flow starts from a checkout link.
- [ ] **More emails:** welcome, trial ending, payment failed, cancellation, invitation reminders.
- [ ] **Coupons and discounts**, yearly plans in the store.
- [ ] **Per-seat billing:** add or remove seats after buying.
- [ ] **Arabic.** I found no Arabic text in the login theme, and website, store and admin are not translated (the website language switch only changes direction and label).
- [ ] **Admin dashboard numbers:** revenue per month, new customers, churn.
- [ ] **DocFlow One (bundle).** Not now. Organisations are per product on purpose.

## More ideas (depend on how DocFlow sells)

Not confirmed gaps in the code. Decide which ones the business needs.

**Selling**
- [ ] **Partners and resellers.** The database already has `signup_source` (self, partner, staff, import) and `partner_org_id`, but nothing uses them yet: no partner signup, commission or partner view.
- [ ] **Refunds and credit notes from admin.** Admin transactions are read-only today.
- [ ] **Usage-based billing** (for example per screening check or per document), if any product charges by use.
- [ ] **More currencies and payment methods**, such as bank transfer or invoice for large customers.
- [ ] **Free-trial rules per product** (trial without a card, trial extension by support).
- [ ] **Pricing page on the website** that reads the real plans.

**Customers**
- [ ] **Sign in with a company account (SSO)** for large customers, plus 2-factor login for everyone.
- [ ] **API keys and webhooks for customers**, if customers connect their own systems.
- [ ] **Notification centre** in the apps (billing, invitations, product news).
- [ ] **Data export and account deletion** for customers (UAE data protection law).
- [ ] **Help and support:** contact form, tickets, or a link to a help desk.

**Staff**
- [ ] **Finer staff roles.** There are only `platform_admin` and `support`. A finance role (refunds, invoices) and a read-only role are common.
- [ ] **"View as customer"** for support, with every use written to the audit log.
- [ ] **Internal notes** on organisations and users.
- [ ] **Saved filters and CSV export** in admin lists.

**Product platform**
- [ ] **Feature flags** to switch features on for chosen organisations.
- [ ] **A guide for new products:** how to register a product, create its Keycloak clients, set `api_client_id`, call Core, and receive events.
- [ ] **Status page** and a public changelog.
- [ ] **Analytics:** sign-up to paid conversion, which products customers add next.

## Cleanup and open decisions

- [ ] The limit of 5 organisations per user counts all products together. Should it be per product?
- [ ] `products.api_client_id` can only be set by migration. A new product with a backend needs one, so add it to the admin form.
- [ ] Linking `kyb-api` to KYB also allows KYB to invite users. Confirm that is wanted.
- [ ] Each product needs a "create your first organisation" screen. Check KYB and Workspace.
- [ ] `apps/accounts` has two account interfaces: the standalone page on port 5182 and the one Keycloak serves. Keep one.
- [ ] The built account bundle in `infra/keycloak/themes/` is generated. Commit it, or build it in CI.
- [ ] Website footer links and social links are placeholders (`#`).
- [ ] `README.md` should list current ports (store is 3003) and how to run everything.

## Suggested order

1. Customer subscription management and failed payments.
2. Event delivery to products.
3. Organisation settings, TRN verification, admin actions.
4. Deployment, monitoring, backups, secrets.
5. Everything in "Features to add next".
