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
