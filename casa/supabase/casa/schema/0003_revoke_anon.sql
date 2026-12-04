-- The anonymous API role holds no privilege on Casa's tables (ADR-205).
--
-- Every Casa screen is behind a session, so `anon` never needed them. Row level
-- security already returned it nothing; this is the second barrier, for the
-- day a table is created without RLS or a policy is written too wide. The
-- anonymous key ships inside the application bundle, so "anon" is anyone.
--
-- Functions are left as they are: the ones a signed-out caller must not reach
-- revoke `anon` themselves, and row level security policies call the others.
--
-- To undo: grant all on all tables in schema casa to anon;
--          alter default privileges for role postgres in schema casa grant all on tables to anon;
revoke all on all tables in schema casa from anon;
-- Tables created later (by this role, which owns the schema's tables) start
-- without it too.
alter default privileges for role postgres in schema casa revoke all on tables from anon;
