-- Phase 30: everything a member may read, in one answer, for a copy to keep outside.

-- Every table of the app with the rows that the member who asks may read, as the row level security of each says:
-- the private things of the other member are not in it. A table that the members do not read at all is left out,
-- and so is the secret of a calendar link. What only serves a search (a vector, a text index) is left out of a row.
-- A table made after this one is in it by itself. Files are not rows: of them, only what the tables say.
create function public.export_data() returns jsonb
language plpgsql stable security invoker set search_path = '' as $$
declare
  v_table record;
  v_skip text[];
  v_rows jsonb;
  v_tables jsonb := '{}'::jsonb;
begin
  if not public.is_member() then
    raise exception 'only a member exports' using errcode = '42501';
  end if;
  for v_table in
    select c.oid, c.relname::text as name
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'calendar_links'
    order by c.relname
  loop
    select coalesce(array_agg(a.attname::text), '{}'::text[]) into v_skip
    from pg_catalog.pg_attribute a
    join pg_catalog.pg_type t on t.oid = a.atttypid
    where a.attrelid = v_table.oid and a.attnum > 0 and not a.attisdropped and t.typname in ('vector', 'tsvector');
    begin
      execute format(
        'select coalesce(jsonb_agg(s.j order by s.j ->> ''created_at'', s.j ->> ''id''), ''[]''::jsonb)
           from (select to_jsonb(x) - $1 as j from public.%I x) s', v_table.name)
        into v_rows using v_skip;
      v_tables := v_tables || jsonb_build_object(v_table.name, v_rows);
    exception when insufficient_privilege then
      null;
    end;
  end loop;
  return jsonb_build_object('exported_at', now(), 'member', (select auth.uid()), 'tables', v_tables);
end $$;

revoke all on function public.export_data() from public, anon;
grant execute on function public.export_data() to authenticated;
