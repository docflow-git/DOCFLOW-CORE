# Customer dashboard: what it should have

The customer dashboard is the home of `apps/store` (`http://localhost:3003/`). It is where a paying customer sees what
they bought and manages it. This file says what exists today, what **MVP 2** must add, and what is needed for **production**.

## 1. Where we are today

Every page is **UI only**. It uses sample data, so nothing a customer does is saved.

| Page | Address | Has UI | Has backend |
|---|---|---|---|
| Dashboard (home) | `/` | yes | no |
| Payment Method | `/billing/payment-method` | yes | no |
| Billing Address & Other Info | `/billing/address` | yes | no |
| Manage Invoices | `/billing/invoices` | yes | no |
| Notification Recipients | `/billing/notifications` | yes | no |
| Credits Info | `/billing/credits` | yes | no |
| DocFlow Subscription Balance | `/billing/subscription-balance` | yes | no |
| Transactions | `/transaction-history` | yes | partly (Core stores transactions) |
| Refer and earn | `/refer-and-earn` | yes (old layout) | no |

Already in Core and usable: Stripe checkout, webhook, `subscriptions` and `transactions` tables, receipt email,
organisations per product, entitlements. What is missing is **customer-facing endpoints** to read and change them.

## 2. MVP 2: the minimum a paying customer needs

Goal: a customer can buy, see what they own, pay, get an invoice and cancel **without contacting support**.

### Dashboard home
- Real **subscriptions list**: product, plan, organisation, price, status, renewal date.
- **Next renewal** and **amount due**, from the subscriptions.
- **Open product** button on each subscription (link to KYB or Workspace for that organisation).
- **Recent payments** (last 5) with a link to Transactions.
- **Alerts** at the top: payment failed, card expiring, trial ending, subscription cancelled.
- Empty state for a new customer: "You have no subscriptions yet" with a button to the plans.
- Remove or hide numbers that cannot be real yet (credits, "spent this year") until their backend exists.

### Payment Method
- Show the saved card (brand, last 4, expiry) from Stripe.
- **Change card** and **delete card** through Stripe (Setup Intent or the Billing Portal).
- A subscription must always keep one valid card.
- Hide "Offline Profiles" until bank transfer is supported.

### Manage Invoices
- List of invoices with **PDF download**.
- Invoice shows the company name, address and **TRN** from Billing Address.
- Drop "Merge / Split invoices" from MVP 2: it needs billing rules Core does not have.

### Billing Address & Other Info
- Edit company name, address, country, phone, **TRN**, billing email. Save to Core (per organisation).
- Changes must be recorded in the audit log.

### Transactions
- Real list from `transactions`: date, product, type, amount, status, invoice link.
- Filters work on the server (type, date range), with paging.

### Subscription actions (on the home and Payment Method pages)
- **Cancel** (at period end) and **resume**.
- **Upgrade or downgrade** a plan.
- A second purchase of the same product today answers `ALREADY_SUBSCRIBED`: show "Change plan" instead of "Buy".

### Notification Recipients
- Choose which emails receive billing emails (renewal, invoice, failed payment). Save to Core.

### Layout and account
- Sidebar on every customer page (Refer and earn still uses the old layout).
- Working **sign out** and **My Account** link (already there).
- If the customer has several organisations, an **organisation switcher** in the top bar. Everything on the dashboard follows it.

### Backend needed for MVP 2

All under `/v1/me/...` or `/v1/organisations/:id/...`, customer token, owner only.

| Endpoint | Purpose |
|---|---|
| `GET subscriptions` | Home and Payment Method |
| `POST subscriptions/:id/cancel`, `/resume`, `/change-plan` | Subscription actions |
| `GET transactions` (paged, filters) | Transactions and recent payments |
| `GET invoices`, `GET invoices/:id/pdf` | Manage Invoices |
| `GET/PATCH billing-profile` | Billing Address and TRN |
| `POST payment-method/setup`, `DELETE payment-method` | Change or delete card |
| `GET/PATCH billing-notifications` | Notification Recipients |

Fastest route for card, invoices and cancel: **Stripe Customer Portal**, opened from a "Manage billing" button. Build our own
screens only where the portal does not fit (TRN, organisation names).

## 3. Needed before production

- **Failed payments:** email the customer, show a banner, retry rules, and decide how long access continues.
- **VAT and tax invoices:** UAE requirements (TRN, VAT amount, invoice numbering). Confirm with the accountant before launch.
- **Security:** only the organisation owner can see or change billing. Check this on the server for every endpoint, not only in the UI.
- **Idempotency and audit:** every change (cancel, change plan, new card, address) goes to the audit log.
- **Loading, empty and error states** on every page. No page may show sample data.
- **Mobile layout:** the sidebar becomes a slide-in menu (done), tables scroll sideways, forms fit small screens.
- **Accessibility:** keyboard use, focus rings, labels on every input, contrast checked.
- **Arabic and right-to-left** if customers need it (the dashboard is English only today).
- **Tests:** API tests for each endpoint above and a few end-to-end tests (sign in, buy, cancel).
- **Monitoring:** error tracking on the dashboard, alerts on failed webhooks.
- **Legal:** Terms, Privacy and Refund pages with real URLs (the Help menu links are guesses today).

## 4. After MVP 2 (nice to have)

- **Credits and referral rewards:** needs a credit ledger in Core, referral codes, rules for expiry. Until then keep Refer and earn as a simple share page or hide it.
- **Subscription balance (prepaid):** only if DocFlow sells prepaid balance.
- **Usage page:** how much of each product is used (checks, documents, seats), from the product's own API.
- **Seats:** add or remove users after buying.
- **Team and roles:** invite members to the organisation from the dashboard.
- **Notification centre:** the bell in the top bar, for billing and product news. The bell does nothing today.
- **Search:** the top bar search does nothing today. Either build it or remove it.
- **Coupons and promotions.**
- **Data export and account deletion.**
- **Help centre:** contact form or ticket link instead of a mail link.

## 5. Suggested order

1. Subscriptions and transactions endpoints, then connect the dashboard home and Transactions to them.
2. Stripe Customer Portal button for card, invoices and cancel.
3. Billing address and TRN (own screen and endpoint).
4. Alerts: failed payment, card expiring, trial ending.
5. Notification recipients, organisation switcher.
6. Production items (section 3).
7. Everything in section 4, by customer demand.

## 6. Keep in mind

- Core is one organisation per product, so the dashboard shows **one subscription list across all products**, grouped by product.
- Entitlements are checked by each product, not by this dashboard. The dashboard only shows and changes what the customer bought.
- Remove every `SAMPLE_*` constant in `apps/store/src/components` as its endpoint goes live. Search for `UI only` to find them.
