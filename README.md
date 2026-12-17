# Hotel Suite

Multi-tenant hotel management SaaS (reception, room billing, restaurant POS, in-room dining,
captain app, storage/purchase, accounts). Full requirements, data model and the phase-by-phase
build plan are in [`docs/spec.md`](docs/spec.md). Rules Claude Code must follow on every task are in
[`CLAUDE.md`](CLAUDE.md). Kamra PMS (cloned as a sibling at `../kamra`) is the reference for hotel
logic — read it, don't copy it.

Status: **Phase 0 (Foundation)** — monorepo, local Postgres/Redis, theme + motion, and a hello
page wired end-to-end to the API and database.

## Prerequisites

- Node.js >= 20, pnpm (`corepack enable` or `npm i -g pnpm`)
- Docker Desktop (for local Postgres + Redis) — not required if you point `DATABASE_URL` at an
  existing Postgres instance instead

## Setup

```bash
cp .env.example .env
pnpm install
docker compose up -d        # Postgres on 5432, Redis on 6379
pnpm db:generate
pnpm --filter @hotel-suite/db exec prisma migrate dev --name init
pnpm dev                    # runs apps/web (http://localhost:5173) and apps/api (http://localhost:3001)
```

Open http://localhost:5173 — the hello page shows the theme (light/dark toggle), a Motion-animated
card, and a button that calls `GET /api/health`, which the dev server proxies to the NestJS API's
`/health` route to confirm the Postgres connection.

## Repo layout

```
apps/
  web/             React app (Vite, Tailwind v4, shadcn-style components, Motion, TanStack Query/Router, PWA)
  api/             NestJS API, one module per department
  print-bridge/    Node app for the hotel PC that will talk to KOT printers (Phase 3)
packages/
  db/              Prisma schema and generated client
  shared/          Zod schemas, types, money (paise) and GST helpers
  ui/              Theme tokens (light/dark), Motion presets, shared components
docker-compose.yml Postgres 16 + Redis for local dev
docs/spec.md       The full build spec
```

## Common commands

| Command | What it does |
|---|---|
| `pnpm dev` | Run all apps in watch mode (Turborepo) |
| `pnpm build` | Build all apps and packages |
| `pnpm lint` | Typecheck every package |
| `pnpm test` | Run unit tests (Vitest) across packages |
| `pnpm db:generate` | Regenerate the Prisma client after a schema change |
| `pnpm db:migrate` | Run Prisma migrations in dev mode |

## Next

Phase 1 onward (tenants/auth, reception/room billing, restaurant/KOT/captain app, store/accounts,
polish, pilot, self-serve SaaS) is tracked in `docs/spec.md` under **Build plan with Claude Code**.
