-- The copy of what a member may read (migration 20261225014745_phase30_export.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(40);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bia Teste');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
-- What the member who is signed in takes out of a table: a column of its rows, in the order of the function.
create function pg_temp.told(p_table text, p_column text) returns text language sql volatile as $$
  select coalesce(string_agg(r ->> p_column, ', ' order by n), '') from jsonb_array_elements(public.export_data() -> 'tables' -> p_table) with ordinality x (r, n)
$$;

-- Who may run it, and as whom.
select ok(not has_function_privilege('anon', 'public.export_data()', 'execute'), 'not for anon');
select ok(has_function_privilege('authenticated', 'public.export_data()', 'execute'), 'for who is signed in');
select ok((select not coalesce(bool_or(a.grantee = 0), false) from pg_proc p, aclexplode(p.proacl) a where p.oid = 'public.export_data()'::regprocedure), 'nor for everybody');
select ok((select not prosecdef and proconfig = array['search_path=""'] and provolatile = 's' from pg_proc where oid = 'public.export_data()'::regprocedure), 'it runs as who asks, with no search path, and changes nothing');

-- What is private of each, what is of the house, and a secret link. Two members write the same kinds of thing.
do $$
declare
  who text;
  n integer;
begin
  foreach who in array array['a1', 'b2'] loop
    n := case who when 'a1' then 100 else 200 end;
    perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true);
    insert into public.entries (id, visibility, source, raw_text, summary, created_at, data, embedding) values
      (pg_temp.id(n + 1), 'private', 'app', 'só de ' || who, 'privado ' || who, '2031-05-01', '{"n": 1.50}', array_fill(0.1, array[1536])::extensions.vector),
      (pg_temp.id(n + 2), 'household', 'app', 'nosso por ' || who, 'nosso ' || who, '2031-05-02', '{}', null);
    insert into public.people (id, visibility, name, created_at) values (pg_temp.id(n + 3), 'private', 'Pessoa ' || who, '2031-05-01'), (pg_temp.id(n + 4), 'household', 'Parente ' || who, '2031-05-02');
    insert into public.entry_people (entry_id, person_id) values (pg_temp.id(n + 1), pg_temp.id(n + 3)), (pg_temp.id(n + 2), pg_temp.id(n + 4));
    insert into public.attachments (entry_id, storage_path, file_name, mime_type) values (pg_temp.id(n + 1), who || '/privado', 'privado ' || who, 'application/pdf'), (pg_temp.id(n + 2), who || '/nosso', 'nosso ' || who, 'application/pdf');
    insert into public.reminders (visibility, title, due_at, created_at) values ('private', 'privado ' || who, '2031-06-01', '2031-05-01'), ('household', 'nosso ' || who, '2031-06-01', timestamptz '2031-05-02' + n * interval '1 second');
    insert into public.conversations (id, title) values (pg_temp.id(n + 5), 'conversa ' || who);
    insert into public.messages (conversation_id, role, content) values (pg_temp.id(n + 5), 'user', 'mensagem ' || who);
    insert into public.pending_actions (conversation_id, kind, payload) values (pg_temp.id(n + 5), 'reminder', jsonb_build_object('title', 'sugestão ' || who));
    insert into public.board_notes (content, created_at) values ('mural ' || who, date '2031-05-01' + n);
    perform public.calendar_link_new();
  end loop;
end $$;
insert into public.categories (id, kind, name, created_at) values (pg_temp.id(1), 'expense', 'Teste Um', '2001-01-01');
insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method, created_at) values
  ('expense', '2031-05-10', '=a; "b"' || chr(10) || 'c', 10.50, pg_temp.id(1), 'pix', '2031-05-10 10:00'),
  ('expense', '2031-05-11', 'segunda', 123456789.00, pg_temp.id(1), 'pix', '2031-05-10 11:00');

set local role authenticated;
select pg_temp.sign_in('a1');
select is((select string_agg(k, ',' order by k) from jsonb_object_keys(public.export_data()) k), 'exported_at,member,tables', 'when, whose, and the tables');
select is(public.export_data() ->> 'member', '00000000-0000-0000-0000-0000000000a1', 'the member who asks');
select is((public.export_data() ->> 'exported_at')::timestamptz, now(), 'and now');
select results_eq(
  $$select k collate "C" from jsonb_object_keys(public.export_data() -> 'tables') k order by 1$$,
  $$select c.relname::text collate "C" from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and c.relname not in ('calendar_links', 'weekly_summaries') order by 1$$,
  'every table of the app but the one of the calendar links and the one that no member reads');
select is(jsonb_typeof(public.export_data() -> 'tables' -> 'trips'), 'array', 'a table with no row is there');
select is(jsonb_array_length(public.export_data() -> 'tables' -> 'trips'), 0, 'as an empty list');

select is(pg_temp.told('entries', 'summary'), 'privado a1, nosso a1, nosso b2', 'the records of one, and those of the house, by when they were made');
select is(pg_temp.told('people', 'name'), 'Pessoa a1, Parente a1, Parente b2', 'the people');
select is(pg_temp.told('reminders', 'title'), 'privado a1, nosso a1, nosso b2', 'the reminders');
select is((select count(*) from jsonb_array_elements(public.export_data() -> 'tables' -> 'entry_people')), 3::bigint, 'who a record speaks of');
select is((select string_agg(r ->> 'file_name', ', ' order by r ->> 'file_name') from jsonb_array_elements(public.export_data() -> 'tables' -> 'attachments') r), 'nosso a1, nosso b2, privado a1', 'the files, of which only the row');
select is(pg_temp.told('conversations', 'title'), 'conversa a1', 'their own conversations');
select is(pg_temp.told('messages', 'content'), 'mensagem a1', 'their messages');
select is((select string_agg(r #>> '{payload,title}', ', ') from jsonb_array_elements(public.export_data() -> 'tables' -> 'pending_actions') r), 'sugestão a1', 'what the assistant proposed to them');
select is(pg_temp.told('members', 'display_name'), 'Ana Teste, Bia Teste', 'the two members');
select is(pg_temp.told('board_notes', 'content'), 'mural a1, mural b2', 'the board');
select unalike(public.export_data()::text, '%privado b2%', 'nothing private of the other member, anywhere');
select unalike(public.export_data()::text, '%mensagem b2%', 'nor what they said');

select is(pg_temp.told('transactions', 'description'), '=a; "b"' || chr(10) || 'c, segunda', 'a text is as it was written');
select is((select r -> 'amount' from jsonb_array_elements(public.export_data() -> 'tables' -> 'transactions') r where r ->> 'description' = 'segunda')::text, '123456789.00', 'an amount too, with its decimals');
select is((select r #> '{data,n}' from jsonb_array_elements(public.export_data() -> 'tables' -> 'entries') r where r ->> 'summary' = 'privado a1')::text, '1.50', 'and what a JSON column holds');
select ok((select bool_and(not r ? 'embedding' and not r ? 'fts') from jsonb_array_elements(public.export_data() -> 'tables' -> 'entries') r), 'no column that serves only a search');
select is(
  (select count(*) from jsonb_array_elements(public.export_data() -> 'tables' -> 'entries') r where (select array_agg(k order by k) from jsonb_object_keys(r) k) is distinct from
    (select array_agg(a.attname::text order by a.attname::text) from pg_attribute a where a.attrelid = 'public.entries'::regclass and a.attnum > 0 and not a.attisdropped and a.attname not in ('embedding', 'fts'))),
  0::bigint, 'and every other column');
select ok(not (public.export_data() -> 'tables') ? 'calendar_links', 'no table of the links');
select unalike(public.export_data()::text, '%token_hash%', 'nor what is kept of one');

select pg_temp.sign_in('b2');
select is(public.export_data() ->> 'member', '00000000-0000-0000-0000-0000000000b2', 'the other member, for themselves');
select is(pg_temp.told('entries', 'summary'), 'privado b2, nosso a1, nosso b2', 'their records');
select is(pg_temp.told('reminders', 'title'), 'privado b2, nosso a1, nosso b2', 'their reminders');
select is(pg_temp.told('messages', 'content'), 'mensagem b2', 'their messages');
select unalike(public.export_data()::text, '%privado a1%', 'nothing private of the first');
select is(public.export_data() #> '{tables,transactions}', (select public.export_data() #> '{tables,transactions}' from (select pg_temp.sign_in('a1')) s), 'what is of the house is the same for both');

-- A table made later.
reset role;
create table public.made_later (id uuid primary key default gen_random_uuid(), name text, words tsvector);
grant select on public.made_later to authenticated;
insert into public.made_later (name, words) values ('nova', to_tsvector('simple', 'nova'));
create table public.not_for_members (id uuid primary key default gen_random_uuid());
revoke all on public.not_for_members from authenticated, anon;
set local role authenticated;
select pg_temp.sign_in('a1');
select is((select r - 'id' from jsonb_array_elements(public.export_data() -> 'tables' -> 'made_later') r), '{"name": "nova"}'::jsonb, 'a table made later is in it, without what serves a search');
select ok(not (public.export_data() -> 'tables') ? 'not_for_members', 'one that members do not read is left out');

-- Who gets nothing.
select pg_temp.sign_in('dead');
select throws_ok('select public.export_data()', '42501', 'only a member exports', 'an account that is not a member');
select set_config('request.jwt.claims', '', true);
select throws_ok('select public.export_data()', '42501', 'only a member exports', 'no account');
reset role;
set local role anon;
select throws_ok('select public.export_data()', '42501', null, 'anon');

select * from finish();
rollback;
