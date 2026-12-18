# Hotel Suite

Multi-tenant hotel management SaaS (reception, room billing, restaurant POS, in-room dining,
captain app, storage/purchase, accounts). Full requirements, data model and the phase-by-phase
build plan are in [`docs/spec.md`](docs/spec.md). Rules Claude Code must follow on every task are in
[`CLAUDE.md`](CLAUDE.md). Kamra PMS (cloned as a sibling at `../kamra`) is the reference for hotel
logic — read it, don't copy it.

Status: **Phase 1 (Tenants, auth, setup)** — tenants, users, roles/permissions, Postgres row-level
security, JWT + PIN login, activity log, and hotel setup screens (rooms, room types, floors, tax
rates, users, roles) are built and verified end-to-end (migrations, RLS smoke check, seeded
two-hotel isolation test, PIN lockout, activity log, full web UI) against a live Postgres.

## Prerequisites

- Node.js >= 20, pnpm (`corepack enable` or `npm i -g pnpm`)
- **Docker Desktop** — needed from Phase 1 onward (Postgres row-level security needs a real
  Postgres instance; there's no in-memory substitute). Install it, then make sure `docker compose
  version` works before continuing. If Docker isn't available on your machine yet, point
  `DATABASE_URL`/`RUNTIME_DATABASE_URL` in `.env` at any reachable Postgres 16 instance instead (for
  example a remote dev server over an SSH tunnel) — nothing in the app assumes Docker specifically,
  only that `packages/db/docker/01-roles.sql` has been run once against that database to create the
  restricted `hotel_suite_app` role.

## Setup

```bash
cp .env.example .env
pnpm install
docker compose up -d        # Postgres on 5432 (+ the restricted hotel_suite_app role), Redis on 6379
pnpm db:generate
pnpm db:migrate              # prisma migrate dev + applies row-level security (packages/db/prisma/rls/apply.sql)
pnpm db:seed                 # creates two test hotels (sunrise, moonlight) with sample data — see output for logins
pnpm dev                     # runs apps/web (http://localhost:5173) and apps/api (http://localhost:3001)
```

Open http://localhost:5173 — you'll land on `/login`. Pick a hotel (sunrise/moonlight — there's no
real subdomain in local dev, so the login screen has a hotel switcher that sets an
`X-Tenant-Subdomain` header), then sign in with the owner credentials the seed script printed
(`owner@sunrise.test` / `password123`, etc.), or try `/pin-login` with the seeded captain's PIN.

The old Phase 0 smoke-test page (theme/motion/health-check) is still at `/dev/hello`.

## Repo layout

```
apps/
  web/             React app: login, PIN login, hotel setup screens (Vite, Tailwind v4, Motion, TanStack Query/Router, PWA)
  api/             NestJS API — tenant/auth/permission guards, one module per department
  print-bridge/    Node app for the hotel PC that will talk to KOT printers (Phase 3)
packages/
  db/              Prisma schema, RLS script (prisma/rls/apply.sql), role bootstrap (docker/01-roles.sql), seed script
  shared/          Zod schemas, types, money (paise) and GST helpers
  ui/              Theme tokens (light/dark), Motion presets, shared components
docker-compose.yml Postgres 16 (+ restricted app role) + Redis for local dev
docs/spec.md       The full build spec
```

### Tenant isolation, in brief

Every tenant table has `hotel_id` and a Postgres row-level security policy (`USING` + `WITH CHECK`
on `hotel_id = current_setting('app.current_hotel_id')`), applied generically to any table with a
`hotel_id` column — see `packages/db/prisma/rls/apply.sql`. The API never connects as the schema
owner; it uses a separate, non-superuser `hotel_suite_app` Postgres role (bootstrapped by
`packages/db/docker/01-roles.sql`) that cannot bypass RLS. In NestJS, a `TenantGuard` resolves the
hotel from the subdomain (or `X-Tenant-Subdomain`/`?tenant=` locally) into request-scoped context
(`nestjs-cls`), and every feature service reads/writes through `TenantPrismaService` instead of the
raw Prisma client — each call is wrapped in a micro-transaction that sets the RLS session variable
first. An ESLint rule (`apps/api/eslint.config.mjs`) blocks importing the raw client outside the
tenant/health modules.

### Workspace package build conventions (read before editing packages/db or packages/shared)

`apps/api` (plain Node `require()`, CommonJS) and `apps/web` (Vite/Rollup, ESM) consume these
packages very differently, and raw TypeScript source as the package `main` — which works fine for
Vite — breaks under plain Node: Node's native `.ts` type-stripping has real bugs mixing `export *`
re-exports with local declarations under `"type": "module"`, and separately its ESM resolver
requires explicit file extensions that our bundler-oriented source style omits. The fix in both
packages is to actually compile and ship real JS rather than relying on any runtime TS support:

- `packages/db` ships a single CommonJS build (`dist/`, via `tsconfig.build.json`) — only `apps/api`
  consumes it, via plain `require()`.
- `packages/shared` ships **both** a CommonJS build (`dist/cjs/`) and an ESM build (`dist/esm/`),
  selected via the `exports` map's `require`/`import` conditions — `apps/api` needs the former,
  `apps/web` the latter. Each dist subfolder gets its own tiny `package.json` (written by
  `scripts/write-dist-markers.cjs` as part of `pnpm build`, since `dist/` is gitignored) declaring
  its own `type`, the same trick Prisma's own generated client output uses for its `generated/`
  folder.
- Both packages need a `pnpm build` (or `pnpm --filter <name> build`) after a source change before
  `apps/api` will see it — `turbo.json`'s `dev`/`lint`/`test` tasks declare `dependsOn: ["^build"]`
  so this happens automatically for `pnpm dev`/`pnpm lint`/`pnpm test` from the repo root.
- `packages/ui` is untouched by any of this — it's only ever consumed by `apps/web` through Vite,
  which happily takes raw TypeScript source directly.

## Common commands

| Command | What it does |
|---|---|
| `pnpm dev` | Run all apps in watch mode (Turborepo) |
| `pnpm build` | Build all apps and packages |
| `pnpm lint` | Typecheck every package (plus ESLint for apps/api) |
| `pnpm test` | Run unit tests (Vitest) across packages |
| `pnpm db:generate` | Regenerate the Prisma client after a schema change |
| `pnpm db:migrate` | Run Prisma migrations, then (re-)apply row-level security |
| `pnpm db:seed` | Seed the two test hotels used to verify tenant isolation |

## Next

Phase 2 onward (reception/room billing, restaurant/KOT/captain app, store/accounts, polish, pilot,
self-serve SaaS) is tracked in `docs/spec.md` under **Build plan with Claude Code**.
