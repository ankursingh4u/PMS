-- Runs once, on first init of the postgres container's data directory.
-- Creates the restricted runtime role the API connects as. It is NOT a
-- superuser and does NOT bypass row-level security, so RLS policies apply to
-- it unconditionally (see packages/db/prisma/rls/apply.sql). The migrator
-- role (POSTGRES_USER, set via docker-compose.yml) owns the schema and is the
-- only role that should ever run `prisma migrate` or seeds.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'hotel_suite_app') THEN
    CREATE ROLE hotel_suite_app LOGIN PASSWORD 'hotel_suite_app' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
  END IF;
END
$$;

GRANT CONNECT ON DATABASE hotel_suite TO hotel_suite_app;
GRANT USAGE ON SCHEMA public TO hotel_suite_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO hotel_suite_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO hotel_suite_app;
