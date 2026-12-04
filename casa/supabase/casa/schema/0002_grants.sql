-- Table privileges of the hosted project, as read from
-- information_schema.role_table_grants on 2026-12-04. The dump behind
-- 0001_baseline.sql was taken without privileges, so they are written here.
--
-- Every Casa table grants everything to the three API roles, which is what a
-- Supabase project does by default; row level security (enabled on every
-- table, 0001) is what decides who reads what. The two tables of the brain
-- functions narrow this themselves in brain_writes.sql.
grant usage on schema casa to anon, authenticated, service_role;
grant all on all tables in schema casa to anon, authenticated, service_role;
grant all on all sequences in schema casa to anon, authenticated, service_role;
