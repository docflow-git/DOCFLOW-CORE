# @docflow/accounts: DocFlow login theme (Keycloakify)

Branded Keycloak login pages for the `docflow` and `docflow-admin` realms. React + Vite + Tailwind, built with
[Keycloakify](https://keycloakify.dev) 11 for Keycloak 26. Theme name: **`docflow`**. Design tokens, fonts (Poppins, Cairo for Arabic)
and the shadcn-style components (Button, Input, Label, Card, Alert, Checkbox) come from `packages/ui`.

Scope so far: **Sign in**, **Create account**, **Check your email** (verify email), **error** and **info**.
Every other page (forgot password, MFA, account pages, email templates) still uses Keycloakify's default page.

| Page | File |
|---|---|
| `login.ftl` Sign in | `src/login/pages/Login.tsx` |
| `register.ftl` Create account | `src/login/pages/Register.tsx` |
| `login-verify-email.ftl` | `src/login/pages/LoginVerifyEmail.tsx` |
| `error.ftl`, `info.ftl` | `src/login/pages/Error.tsx`, `Info.tsx` |
| Layout (brand panel, card, language switch, footer) | `src/login/Template.tsx` |
| Texts, English + Arabic | `src/login/i18n.ts` |

## Run

```bash
pnpm accounts:dev      # http://localhost:5182
```

Outside Keycloak this only shows "No Keycloak Context", because the pages need the data Keycloak provides. To see the real pages, build the
theme JAR and load it into Keycloak (below), then open http://localhost:8080/realms/docflow/account.

## Build the theme JAR

Needs **JDK 17+** and **Apache Maven** on the PATH (Windows: `choco install maven`; macOS: `brew install maven`).

```bash
pnpm --filter @docflow/accounts build-keycloak-theme
# -> apps/accounts/dist_keycloak/docflow-theme.jar
```

## Load it into local Keycloak

`infra/docker-compose.yml` mounts `apps/accounts/dist_keycloak` read-only into `/opt/keycloak/providers`, and the dev env
(`infra/keycloak/env/local.env`) turns theme caching off. Both realm files set `"loginTheme": "docflow"`.

```bash
pnpm --filter @docflow/accounts build-keycloak-theme
docker compose -f infra/docker-compose.yml restart keycloak      # Keycloak loads the JAR on start
docker compose -f infra/docker-compose.yml up keycloak-config    # applies "loginTheme" to the realms (first time only)
```

After that, rebuild the JAR and restart Keycloak whenever the theme changes.

## Try it

1. Open http://localhost:8080/realms/docflow/account. You are sent to the **Sign in** page.
2. Click **Create account**, fill the form (password: 10+ characters, 1 uppercase, 1 number) and submit.
3. The **Check your email** page appears. Open Mailpit at http://localhost:8026, open the message and click the link.
4. You are verified and signed in. Use **Resend email** to test the resend flow.

## Notes

- **Footer links** come from the Keycloak env vars `DOCFLOW_PRIVACY_URL` and `DOCFLOW_TERMS_URL` (defaults: https://docflow.ae/privacy and /terms).
- **Terms checkbox**: it is required in the form. For Keycloak to also enforce it on the server, enable the *Terms and Conditions*
  required action in the realm. That is a realm security setting, so it is not changed here.
- **Message overrides**: keys in `i18n.ts` that share a name with a Keycloak message (for example `invalidUserMessage`) replace it.
- **Fonts and icons** are bundled in the JAR (nothing is loaded from a CDN).
