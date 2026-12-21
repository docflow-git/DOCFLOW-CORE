# Registration tracking: GTM and GA4 on account.docflow.ae and mydocflow.docflow.ae

**Goal:** see registrations in GA4 and Google Ads. Registration now happens on two of our own subdomains, and neither of them loads
Google Tag Manager yet:

| Subdomain | What it is in this repo | What the user does there |
|---|---|---|
| `account.docflow.ae` | Keycloak, with our login theme from `apps/accounts` (Keycloakify) | Creates the account (Create account form, then the 6-digit email code) |
| `mydocflow.docflow.ae` | `apps/store` (Next.js, "My DocFlow") | Registers the company (`/organisations/new`), then lands on the dashboard |

**What we must do:**

1. Load the **same GTM container as the website, `GTM-PKQLQ5BR`**, on both subdomains.
2. Send GA4 (`G-FEE9FNN92L`) **only through GTM**. No `gtag.js` in our code, so the GA4 tags are not duplicated.
3. Push two events to the `dataLayer`, the same way the website's Business application events work:
   - `docflow_registration_user`: the user account was created.
   - `docflow_registration_complete`: the company was registered, so registration is complete.
4. Push the events **only after a successful step**, and **respect consent** exactly as the website does.
5. Check everything in **GTM Preview** and **GA4 DebugView**, then tell marketing so they can check it.

> Three facts live outside this repo. Get them from whoever owns the website and the GTM container before you start:
> - **Consent:** which consent tool (CMP) the website uses, and its Consent Mode v2 defaults.
> - **The Business application events:** their exact names and parameters, so ours match.
> - **The GA4 setup in the container:** how the Google tag is set up (its trigger and any hostname filters).

---

## 1. How it works

```
docflow.ae (website, GTM already there)
   │  "Get started"
   ▼
account.docflow.ae  (Keycloak + our theme)            ← GTM added here
   Create account form ──► Keycloak creates the user ──► "Enter the code we emailed" page
                                                          └─ dataLayer.push({ event: "docflow_registration_user" })
   │  code accepted, Keycloak redirects back
   ▼
mydocflow.docflow.ae  (apps/store)                       ← GTM added here
   /organisations/new ──► POST organisation succeeds
                          └─ dataLayer.push({ event: "docflow_registration_complete" }) ──► dashboard "/"
```

- Our code only **pushes events to the `dataLayer`**. GTM decides which tags fire (GA4 event, Google Ads conversion) and checks consent.
- All three hosts are under `docflow.ae`. GA4's `_ga` cookie is set on `.docflow.ae` (cookie domain "auto"), so a visitor keeps the
  **same client ID** from the website through to the dashboard. No cross-domain linker is needed.
- **No personal data in the dataLayer:** no email, name, company name or IDs. Google's terms forbid sending these to GA4.

---

## 2. Settings for each environment

Load the container **only in production**, so local and staging traffic does not appear in GA4 and Ads.

| App | Setting | Production value | Elsewhere |
|---|---|---|---|
| `apps/accounts` (Keycloak theme) | Keycloak container env var `DOCFLOW_GTM_ID` | `GTM-PKQLQ5BR` | empty (GTM not loaded) |
| `apps/store` | `NEXT_PUBLIC_GTM_ID` | `GTM-PKQLQ5BR` | empty (GTM not loaded) |

- **accounts:** add `DOCFLOW_GTM_ID=GTM-PKQLQ5BR` to `infra/keycloak/env/production.env.example` and to the real production env.
- **store:** add `NEXT_PUBLIC_GTM_ID=` to `apps/store/.env.example`, and set it to `GTM-PKQLQ5BR` in the production build.
  `NEXT_PUBLIC_*` values are fixed **at build time**, so rebuild after you change it.

---

## 3. account.docflow.ae (Keycloak login theme, `apps/accounts`)

Keycloak serves the pages, so we cannot edit their HTML directly. Our theme is a React app, so we load GTM from React.

### 3.1 Make the ID available to the theme

In `apps/accounts/vite.config.ts`, add the variable to the `keycloakify({ environmentVariables: [...] })` list. Keycloak reads it
from its environment, and the theme gets it as `kcContext.properties.DOCFLOW_GTM_ID`:

```ts
// Google Tag Manager container (production only). Empty = GTM is not loaded.
{ name: "DOCFLOW_GTM_ID", default: "" }
```

### 3.2 A small analytics helper: `apps/accounts/src/login/analytics.ts`

```ts
declare global { interface Window { dataLayer?: Record<string, unknown>[] } }

const push = (data: Record<string, unknown>) => (window.dataLayer = window.dataLayer ?? []).push(data);

/** Loads GTM once. Consent defaults must be pushed first: copy them exactly from the website (see section 5). */
export function loadGtm(id: string | undefined) {
  if (!id || !/^GTM-[A-Z0-9]+$/.test(id) || document.getElementById("gtm-script")) return;
  // Consent Mode v2 defaults go here, the same values the website uses, for example:
  // window.dataLayer = window.dataLayer ?? [];
  // function gtag(){ window.dataLayer!.push(arguments as unknown as Record<string, unknown>); }
  // gtag("consent", "default", { ad_storage: "denied", analytics_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", wait_for_update: 500 });
  push({ "gtm.start": Date.now(), event: "gtm.js" });
  const s = document.createElement("script");
  s.id = "gtm-script";
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtm.js?id=${id}`;
  document.head.appendChild(s);
}

const PENDING = "df_registration_pending";
/** Create account form passed our checks and is being sent to Keycloak. */
export const markRegistrationSubmitted = () => sessionStorage.setItem(PENDING, "1");
/** On the email-code page: fires once, only right after a registration Keycloak accepted. */
export function trackRegistrationUser(viaInvite: boolean) {
  if (sessionStorage.getItem(PENDING) !== "1") return;
  sessionStorage.removeItem(PENDING);
  push({ event: "docflow_registration_user", registration_method: "email", registration_source: viaInvite ? "invite" : "direct" });
}
```

### 3.3 Where to call it

| Where | What | Why |
|---|---|---|
| `src/login/KcPage.tsx` (runs on every Keycloak page) | `useEffect(() => loadGtm(kcContext.properties.DOCFLOW_GTM_ID), [])` | GTM, the GA4 page view and consent on every sign-in and registration page |
| `src/login/pages/Register.tsx`, in `onSubmit`, **after** the "no errors" check (when the form really posts) | `markRegistrationSubmitted()` | Remembers that this tab just sent a registration |
| `src/login/pages/LoginEmailOtp.tsx`, on mount | `useEffect(() => trackRegistrationUser(kcContext.otpFromInvite === true), [])` | This page only appears **after Keycloak accepted the form and created the user**. If Keycloak refuses the form (email already used, password policy), it shows Create account again, so no event fires |

Why this counts as "only after success": the event fires on the page Keycloak shows **after** it created the user, not when
the button is clicked. The session flag makes sure a normal sign-in by an unverified user does not count as a registration.
The flag is per browser tab, and it is cleared once the event fires.

> If marketing wants "registered" to mean **email verified**, move the push to the dashboard instead: fire it once on the
> first page the user sees on `mydocflow.docflow.ae` after the code page. Agree the definition with marketing first.

Then rebuild and redeploy the theme (see `apps/accounts/README.md`, "Build and load it"): `pnpm build:keycloak`, then
restart Keycloak with `DOCFLOW_GTM_ID` set.

### 3.4 Keycloak security headers

By default, Keycloak sends `Content-Security-Policy: frame-src 'self'; frame-ancestors 'self'; object-src 'none';`.
- This **does not block** the GTM script or GA4 requests, so nothing is needed for them.
- It **does block iframes** from other sites. Some Google Ads tags (remarketing, `td.doubleclick.net`) use iframes. If GTM
  Preview shows those tags failing, add the domains to `frame-src` in the realm's `browserSecurityHeaders.contentSecurityPolicy`
  (`infra/keycloak/realms/realm-docflow.json`), then run `pnpm keycloak:config`. Do **not** loosen `frame-ancestors`.

---

## 4. mydocflow.docflow.ae (`apps/store`, Next.js)

### 4.1 Load GTM in the root layout: `apps/store/src/app/layout.tsx`

```tsx
import Script from "next/script";

const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID;

// inside <html>, before <body>:
{GTM_ID && (
  <>
    {/* 1. Consent defaults: copy exactly from the website. 2. Then GTM. */}
    <Script id="consent-default" strategy="beforeInteractive">{`/* same gtag('consent','default',{...}) as the website */`}</Script>
    <Script id="gtm" strategy="afterInteractive">{`
      (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});
      var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';
      j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
      })(window,document,'script','dataLayer','${GTM_ID}');`}</Script>
  </>
)}
```

The store is a single-page app. Turn on **"Page changes based on browser history events"** in GA4 Enhanced measurement (it
is usually on already), so page views are counted when people move between pages without a full reload.

### 4.2 The `docflow_registration_complete` event: `apps/store/src/components/create-organisation.tsx`

In `submit`, push the event **after `createOrganisation(...)` succeeds** and **before** `window.location.assign("/")`. The page
is about to change, so wait for GTM to say it has sent the event, with a short time limit in case GTM is blocked:

```ts
const org = await createOrganisation(trimmed, undefined, idempotencyKey.current);
created.current = org.id;
await fetchMe(true);
if (product) await startProduct(org.id, product.code);
await trackRegistrationComplete(product?.code);   // new
window.location.assign("/");
```

```ts
// apps/store/src/lib/analytics.ts
export function trackRegistrationComplete(productCode?: string): Promise<void> {
  const dl = ((window as unknown as { dataLayer?: unknown[] }).dataLayer ??= []);
  return new Promise((resolve) => {
    const done = () => resolve();
    dl.push({ event: "docflow_registration_complete", product: productCode ?? "none", eventCallback: done, eventTimeout: 2000 });
    setTimeout(done, 2000); // GTM not loaded (blocked or no consent tool): never keep the user waiting
  });
}
```

- If saving fails, the code jumps to `catch` and **no event is pushed**.
- `idempotencyKey` stops a second click from creating a second company, and the push sits after the success path, so the event
  fires **once per company**.

---

## 5. Consent (must match the website)

- Use the **same consent tool (CMP)** as the website on both subdomains, or one that reads the website's consent cookie. If
  the CMP saves its cookie on `.docflow.ae`, a visitor who already chose on the website is not asked again.
- Push the **Consent Mode v2 defaults before GTM loads**, with the same values as the website (`ad_storage`,
  `analytics_storage`, `ad_user_data`, `ad_personalization`). Then let the CMP send `gtag('consent','update',…)`.
- **Our code always pushes the events.** GTM's consent settings decide whether a tag may fire. Do **not** add consent checks of
  our own in React. They would disagree with GTM and lose conversions.
- In GTM, the GA4 and Ads tags keep their **built-in consent checks**, the same as on the website.

---

## 6. GTM container changes (`GTM-PKQLQ5BR`)

Do these in a **GTM workspace**, and use Preview before publishing.

1. **Google tag `G-FEE9FNN92L`:** use the **existing** tag. Do not create a second one. Check its trigger fires on our
   subdomains: if it is limited by a hostname filter, add `account.docflow.ae` and `mydocflow.docflow.ae`.
2. **Triggers:** add two **Custom Event** triggers, with the event names `docflow_registration_user` and `docflow_registration_complete`.
3. **GA4 Event tags:** add one for each trigger, with the **Measurement ID `G-FEE9FNN92L`** and the same event name. Pass
   `registration_method` and `registration_source` (user event) and `product` (complete event) as event parameters, using
   **Data Layer Variables**. Match the parameter names of the Business application events.
4. **Google Ads:** do it the **same way as the Business events**: either a Google Ads Conversion tag on the same triggers, or
   by importing the GA4 key events into Google Ads. Never both, or every conversion is counted twice.
5. **Consent:** set the same consent settings on these tags as on the website's tags.

### In GA4 (Admin)

- **Events → Key events:** mark `docflow_registration_user` and `docflow_registration_complete` as key events. They appear in
  the list after their first hit, or you can create them by name.
- **Custom definitions:** register `registration_source` and `product` as event-scoped dimensions, so reports can show them.
- **Data streams → Configure tag settings → Configure your domains:** add `docflow.ae`, `account.docflow.ae` and
  `mydocflow.docflow.ae`. Moving between our own sites is then not counted as a referral, so campaign and Ads attribution is kept.

---

## 7. Checking it (GTM Preview and GA4 DebugView)

1. In GTM, click **Preview** and enter `https://mydocflow.docflow.ae`. Tag Assistant follows the redirect to
   `account.docflow.ae` in the same tab.
2. Create a **new account** with a test email:
   - The Create account page has the **Container Loaded** event, and the Google tag fired.
   - On the email code page there is **`docflow_registration_user`**, and the GA4 event tag fired.
   - Submit the form with an error (for example a used email): **no event**.
3. Enter the code, then register a test company on `/organisations/new`:
   - **`docflow_registration_complete`** appears once, just before the dashboard opens.
4. In **GA4 → Admin → DebugView** (Preview turns on debug mode by itself), both events appear in order, with their
   parameters, and **no email or company name**.
5. **Consent:** repeat in a private window and **refuse** cookies. Tags must behave the same way they do on the website.
6. **One Google tag only:** in Tag Assistant, there is exactly **one** `G-FEE9FNN92L`, and no `gtag/js` request from our code.
7. Publish the GTM workspace, deploy both apps, then tell marketing it is ready for them to check.

### Checklist

- [ ] `DOCFLOW_GTM_ID` set on production Keycloak; theme rebuilt and deployed
- [ ] `NEXT_PUBLIC_GTM_ID` set for the production store build; store redeployed
- [ ] Consent defaults and CMP the same as the website on both subdomains
- [ ] GTM: 2 triggers, 2 GA4 event tags, Ads conversions set up like the Business events; container published
- [ ] GA4: key events marked, custom dimensions registered, domains listed
- [ ] Tested in Preview and DebugView, including the error case and refused consent
- [ ] Marketing told it is ready

---

## Files touched

| File | Change |
|---|---|
| `apps/accounts/vite.config.ts` | `DOCFLOW_GTM_ID` environment variable |
| `apps/accounts/src/login/analytics.ts` | new: `loadGtm`, `markRegistrationSubmitted`, `trackRegistrationUser` |
| `apps/accounts/src/login/KcPage.tsx` | load GTM |
| `apps/accounts/src/login/pages/Register.tsx` | mark the form as sent when it really posts |
| `apps/accounts/src/login/pages/LoginEmailOtp.tsx` | push `docflow_registration_user` |
| `infra/keycloak/env/production.env.example` | `DOCFLOW_GTM_ID=GTM-PKQLQ5BR` |
| `apps/store/src/app/layout.tsx` | consent defaults + GTM |
| `apps/store/src/lib/analytics.ts` | new: `trackRegistrationComplete` |
| `apps/store/src/components/create-organisation.tsx` | push `docflow_registration_complete` after the company is saved |
| `apps/store/.env.example` | `NEXT_PUBLIC_GTM_ID=` |
