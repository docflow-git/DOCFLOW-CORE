# DocFlow monorepo

npm workspaces monorepo.

| App | Stack | Port |
|---|---|---|
| `apps/api` | NestJS | 3000 |
| `apps/admin` | NestJS | 3001 |
| `apps/web` | Vite + React | 5173 (proxies `/api` → api) |
| `packages/shared` | shared TS types | – |

```bash
npm install
npm run build -w @docflow/shared   # once, before running the APIs
npm run dev                         # all apps
npm run dev:api | dev:admin | dev:web
```

## Auth (Keycloak)

```bash
npm run keycloak:up     # Keycloak on http://localhost:8080 (console: admin / admin)
```

Realm `docflow` is imported from `infra/keycloak/docflow-realm.json`.

| User | Password | Roles |
|---|---|---|
| admin@docflow.test | admin123 | admin, user |
| user@docflow.test | user123 | user |

- `web` logs in with `keycloak-js` (public client `docflow-web`, PKCE) and sends the bearer token to `/api`.
- `api` and `admin` validate the JWT against Keycloak's JWKS via `@docflow/auth` (global guard). Use `@Public()` to open a route and `@Roles('admin')` to restrict one. `admin` `/me` requires the `admin` role.
- Copy each app's `.env.example` to `.env` to override URLs.
