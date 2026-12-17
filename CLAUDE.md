# Hotel suite: rules for Claude

- Stack: pnpm monorepo, apps/web (React, Vite, Tailwind v4, shadcn/ui, Motion),
  apps/api (NestJS), packages/db (Prisma, PostgreSQL), packages/shared (Zod types).
- Every table has hotel_id. Never query without the tenant context. Row-level
  security is on.
- Money is integer paise. GST math lives only in packages/shared/gst.ts.
- Folio lines are never edited or deleted; mistakes are reversal lines with a
  reason.
- Every write goes through a service that checks the user's permission and writes
  activity_log.
- UI: mobile-first, one primary action per screen, Motion animations 150-250 ms,
  respect reduced motion.
- Kamra (../kamra) is a reference for rules only. Do not copy its code.
- After each task: run pnpm lint, pnpm test, and the Playwright tests for the
  screens you touched.

See docs/spec.md for the full requirements, data model, screen list and build plan.
