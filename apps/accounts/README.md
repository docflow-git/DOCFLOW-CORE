# @docflow/accounts: everything a customer sees from Keycloak

This app builds **two things** that Keycloak shows to customers. Both are React + Vite + Tailwind and use the design
tokens, fonts (Poppins, Cairo for Arabic) and components from `packages/ui`.

| | What it is | Where customers see it | Built with |
|---|---|---|---|
| **1. Login theme** `docflow` | Sign in, Create account, reset password, verify email, OTP, errors | `http://localhost:8080/realms/docflow/protocol/openid-connect/auth` (and the admin realm) | [Keycloakify](https://keycloakify.dev) 11 -> a theme JAR |
| **2. Account area** | Profile, Security, Sessions | `http://localhost:8080/realms/docflow/account` | `vite.account.config.ts` -> a script + stylesheet in the `docflow-account` theme |

Keycloak does the real work (passwords, sessions, email links). This app only changes how it looks and which
pages are offered.

## 1. Login theme (`src/login`)

Theme name **`docflow`**, set as `loginTheme` in both realm files (`infra/keycloak/realms`).

| Keycloak page | File |
|---|---|
| `login.ftl` Sign in | `src/login/pages/Login.tsx` |
| `register.ftl` Create account | `src/login/pages/Register.tsx` |
| `login-reset-password.ftl` | `src/login/pages/LoginResetPassword.tsx` |
| `login-update-password.ftl` | `src/login/pages/LoginUpdatePassword.tsx` |
| `login-verify-email.ftl` | `src/login/pages/LoginVerifyEmail.tsx` |
| `login-otp.ftl`, `login-config-totp.ftl` | `LoginOtp.tsx`, `LoginConfigTotp.tsx` |
| `login-page-expired.ftl`, `logout-confirm.ftl` | `LoginPageExpired.tsx`, `LogoutConfirm.tsx` |
| `error.ftl`, `info.ftl` | `Error.tsx`, `Info.tsx` |
| Layout (brand panel, card, language switch, footer) | `src/login/Template.tsx` |
| Texts, English + Arabic | `src/login/i18n.ts` |

Pages not listed here still use Keycloakify's default look. `src/login/KcPage.tsx` decides which file renders which page.

### Build and load it

Needs **JDK 17+** and **Apache Maven** on the PATH (Windows: `choco install maven`; macOS: `brew install maven`).

```bash
pnpm --filter @docflow/accounts build-keycloak-theme
# -> apps/accounts/dist_keycloak/docflow-theme.jar  (git-ignored)
```

`infra/docker-compose.yml` mounts `apps/accounts/dist_keycloak` into Keycloak's `providers` folder, and `local.env` turns theme
caching off. Keycloak loads the JAR **when it starts**, so after every theme change:

```bash
# Stop Keycloak first: on Windows the running container keeps the JAR locked and the build cannot replace it.
docker compose -f infra/docker-compose.yml stop keycloak
pnpm --filter @docflow/accounts build-keycloak-theme
docker compose -f infra/docker-compose.yml up -d keycloak
```

If the pages look old after a change, the JAR is old: this is the most common cause.

## 2. Account area (`src/account-app`)

What a signed-in customer opens from **My Account** (website menu, store avatar). Keycloak serves the page; the page loads our app.

| Part | What it does |
|---|---|
| `infra/keycloak/themes/docflow-account/account/index.ftl` | Keycloak's account page template. It renders an empty page, loads `app.js` and `app.css`, and passes the realm, client and base URL to the app |
| `theme.properties` (same folder) | Inherits Keycloak's account theme (`keycloak.v3`), so its REST API and login handling stay |
| `src/account-app/keycloak.ts` | Reads those settings, signs in as the built-in `account-console` client, and calls Keycloak's **Account REST API** |
| `src/account-app/AccountApp.tsx` | Layout (top bar, dark sidebar) and small router: `/profile`, `/security`, `/sessions` |
| `pages/ProfilePage.tsx` | View and edit first and last name (email is read-only, it is the sign-in name) |
| `pages/SecurityPage.tsx` | Last password change, **Change password** (sends the user to the Keycloak "Set a new password" page) |
| `pages/SessionsPage.tsx` | Signed-in devices, sign out one or all others |

"Back to DocFlow" returns to the app the customer came from (Keycloak passes `referrer_uri`). Sign out returns to the Keycloak
login page.

Not included: linked accounts, two-factor setup, applications, email change.

### Build it

The bundle is a generated file, committed under `infra/keycloak/themes/docflow-account/account/resources/app/`.
Rebuild it after changing anything in `src/account-app`:

```bash
pnpm --filter @docflow/accounts build:account
```

Keycloak does not cache themes locally, so a refresh is enough. No restart needed.

The realm file sets `"accountTheme": "docflow-account"`, and `docker-compose.yml` mounts the theme folder into Keycloak.

## Run

```bash
pnpm dev:accounts      # http://localhost:5182
```

Opened on its own (no Keycloak around), the app runs the **account area** and signs in through Keycloak using the client
`core-accounts`. The login theme cannot be previewed this way, because its pages need the data Keycloak provides: build the JAR instead.

`.env.example` has the settings for this stand-alone mode (`VITE_KEYCLOAK_URL`, `VITE_KEYCLOAK_REALM`, `VITE_KEYCLOAK_CLIENT_ID`,
`VITE_WEBSITE_URL`). Inside Keycloak they come from the page itself and the `.env` is not used.

## Try it

1. Open http://localhost:8080/realms/docflow/account. You are sent to the **Sign in** page (login theme).
2. Click **Create account**, fill the form (password: 10+ characters, 1 uppercase, 1 lowercase, 1 number) and submit.
3. The **Check your email** page appears. Open Mailpit at http://localhost:8026 and click the link.
4. You land in the account area: change your name, open **Sessions**, try **Change password**.

## Notes

- **Footer links** of the login pages come from the Keycloak env vars `DOCFLOW_PRIVACY_URL` and `DOCFLOW_TERMS_URL` (defaults: https://docflow.ae/privacy and /terms).
- **Terms checkbox**: it is required in the form. For Keycloak to also enforce it on the server, enable the *Terms and Conditions*
  required action in the realm. That is a realm security setting, so it is not changed here.
- **Message overrides**: keys in `i18n.ts` that share a name with a Keycloak message (for example `invalidUserMessage`) replace it.
- **Fonts and icons** are bundled (nothing is loaded from a CDN).
- **Two ways to run the account area** (Keycloak's page and `:5182`) use the same code. Keycloak's page is the one customers use.
