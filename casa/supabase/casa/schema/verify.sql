-- The fingerprint of Casa's schema and of the brain functions. Read only.
--
-- Run it against the hosted project (SQL editor) and compare the rows with
-- schema/expected.txt: a difference means the hosted database is not what this
-- repository describes. It exists because a function was once applied in a
-- batch that ended in a rollback, and nothing said so (2026-12-04).
select 'tables' as key, count(*)::text as value from pg_tables where schemaname = 'casa'
union all
select 'tables_without_rls', count(*)::text
from pg_class c where c.relnamespace = 'casa'::regnamespace and c.relkind = 'r' and not c.relrowsecurity
union all
-- Tables the anonymous role holds any privilege on (0003: none).
select 'tables_open_to_anon', count(*)::text
from pg_class c where c.relnamespace = 'casa'::regnamespace and c.relkind = 'r'
  and has_table_privilege('anon', c.oid, 'select,insert,update,delete,truncate,references,trigger')
union all
select 'policies', count(*)::text from pg_policies where schemaname = 'casa'
union all
select 'columns_md5', md5(string_agg(
  table_name || '.' || column_name || ':' || data_type || ':' || is_nullable || ':' || coalesce(column_default, ''),
  '|' order by table_name, ordinal_position))
from information_schema.columns where table_schema = 'casa'
union all
select 'policies_md5', md5(string_agg(
  tablename || ':' || policyname || ':' || cmd || ':' || coalesce(qual, '') || ':' || coalesce(with_check, ''),
  '|' order by tablename, policyname))
from pg_policies where schemaname = 'casa'
union all
select 'function ' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')', md5(p.prosrc)
from pg_proc p where p.pronamespace = 'casa'::regnamespace
order by 1;
