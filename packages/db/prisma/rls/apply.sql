-- Repeatable (idempotent) RLS application. Run after every migration that adds
-- a tenant table: pnpm --filter @hotel-suite/db rls:apply (chained into
-- `pnpm db:migrate` — see packages/db/package.json).
--
-- Finds every table with a hotel_id column and, for each: enables RLS, forces
-- it (so even the table owner is subject to it — a superuser is still exempt,
-- which is why the API never connects as the owner/migrator role, only as the
-- restricted hotel_suite_app role), and creates a tenant_isolation policy with
-- both USING and WITH CHECK so neither reads nor writes can cross a hotel_id
-- boundary. Tables with no hotel_id column (hotel, permission) are skipped
-- automatically — no allowlist to maintain.
DO $$
DECLARE
  tbl text;
BEGIN
  FOR tbl IN
    SELECT c.table_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.column_name = 'hotel_id'
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);

    IF NOT EXISTS (
      SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = tbl AND policyname = 'tenant_isolation'
    ) THEN
      -- hotel_id is Prisma String -> Postgres text (not a native uuid column,
      -- since the schema never adds @db.Uuid), so compare as text, not uuid.
      EXECUTE format(
        'CREATE POLICY tenant_isolation ON %I
           USING (hotel_id = current_setting(''app.current_hotel_id'', true))
           WITH CHECK (hotel_id = current_setting(''app.current_hotel_id'', true))',
        tbl
      );
    END IF;
  END LOOP;
END
$$;
