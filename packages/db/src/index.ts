import { PrismaClient } from "../generated/index.js";

export * from "../generated/index.js";

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

/**
 * The API process connects as the restricted `hotel_suite_app` Postgres role
 * (RUNTIME_DATABASE_URL), which cannot bypass row-level security. Migrations
 * and seeds run as the schema-owning role (DATABASE_URL) instead — see
 * packages/db/prisma/rls/apply.sql and packages/db/docker/01-roles.sql.
 */
function createClient() {
  const runtimeUrl = process.env.RUNTIME_DATABASE_URL;
  return new PrismaClient(runtimeUrl ? { datasources: { db: { url: runtimeUrl } } } : undefined);
}

export const prisma = globalThis.__prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalThis.__prisma = prisma;
}
