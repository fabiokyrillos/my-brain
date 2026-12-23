-- Only members (migration 20261223114910_phase12_trips_access.sql), on invented rows: an account that is not in
-- `members` reads and writes nothing of the first tables, and the members keep what they had.
-- Run against the local stack: npx supabase test db
begin;
select plan(45);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name, phone) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste', '+5500900000001'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bia Teste', null);

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;

set local role authenticated;
select pg_temp.sign_in('a1');
select ok(public.is_member(), 'is_member: a member is one');
insert into public.people (id, name, visibility) values
  ('00000000-0000-0000-0000-0000000000b1', 'Pessoa Minha', 'private'), ('00000000-0000-0000-0000-0000000000b2', 'Pessoa Nossa', 'household');
insert into public.entries (id, raw_text, visibility) values
  ('00000000-0000-0000-0000-0000000000e1', 'Registro meu', 'private'), ('00000000-0000-0000-0000-0000000000e2', 'Registro nosso', 'household');
insert into public.entry_people (entry_id, person_id) values ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000b2');
insert into public.reminders (id, title, due_at, visibility) values
  ('00000000-0000-0000-0000-0000000000d1', 'Lembrete meu', now(), 'private'), ('00000000-0000-0000-0000-0000000000d2', 'Lembrete nosso', now(), 'household');
insert into public.conversations (id, title) values ('00000000-0000-0000-0000-0000000000c1', 'Conversa minha');
insert into public.messages (conversation_id, role, content) values ('00000000-0000-0000-0000-0000000000c1', 'user', 'Mensagem minha');
insert into public.pending_actions (id, conversation_id, kind, payload) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000c1', 'reminder', '{}');

-- The other member: both members, what is of the household, and nothing private.
select pg_temp.sign_in('a2');
select is((select count(*) from public.members), 2::bigint, 'member: reads both members');
select results_eq('select name from public.people', $$values ('Pessoa Nossa')$$, 'member: people, only those of the household');
select results_eq('select raw_text from public.entries', $$values ('Registro nosso')$$, 'member: entries, only those of the household');
select results_eq('select title from public.reminders', $$values ('Lembrete nosso')$$, 'member: reminders, only those of the household');
select is_empty('select 1 from public.conversations', 'member: conversations, only their own');
select is_empty('select 1 from public.messages', 'member: messages, only their own');
select is_empty('select 1 from public.pending_actions', 'member: pending actions, only their own');
with done as (update public.entries set summary = 'Resumo' returning 1)
select is((select count(*) from done), 1::bigint, 'member: changes what is of the household');
with done as (update public.reminders set notes = 'Nota' returning 1)
select is((select count(*) from done), 1::bigint, 'member: the same for reminders');
select throws_ok($$insert into public.entries (raw_text, owner_id) values ('x', '00000000-0000-0000-0000-0000000000a1')$$, '42501', null, 'member: writes in nobody else''s name');
with done as (update public.members set display_name = 'Outra' returning 1)
select is((select count(*) from done), 1::bigint, 'member: changes only their own profile');
select lives_ok($$insert into public.conversations (title) values ('Conversa dela')$$, 'member: starts a conversation');
select lives_ok($$insert into public.pending_actions (kind, payload) values ('reminder', '{}')$$, 'member: gets a proposal');
select lives_ok($$insert into public.people (name) values ('Pessoa Dela')$$, 'member: writes a person down');

-- An account that signed in and is not a member.
select pg_temp.sign_in('dead');
select ok(not public.is_member(), 'is_member: an account that is not in the table is none');
select is_empty('select 1 from public.members', 'non-member: reads no member, nor a phone');
select is_empty('select 1 from public.people', 'non-member: reads no person');
select is_empty('select 1 from public.entries', 'non-member: reads no entry, not even of the household');
select is_empty('select 1 from public.reminders', 'non-member: reads no reminder');
select is_empty('select 1 from public.conversations', 'non-member: reads no conversation');
select is_empty('select 1 from public.pending_actions', 'non-member: reads no pending action');
select is_empty('select 1 from public.messages', 'non-member: reads no message');
select is_empty('select 1 from public.entry_people', 'non-member: reads nobody of an entry');
select is_empty('select 1 from public.search_entries()', 'non-member: a search finds nothing');

select throws_ok($$insert into public.members (id, display_name) values ('00000000-0000-0000-0000-00000000dead', 'x')$$, '42501', null, 'non-member: does not become one');
select throws_ok($$insert into public.people (name) values ('x')$$, '42501', null, 'non-member: adds no person');
select throws_ok($$insert into public.entries (raw_text) values ('x')$$, '42501', null, 'non-member: adds no entry');
select throws_ok($$insert into public.reminders (title, due_at) values ('x', now())$$, '42501', null, 'non-member: adds no reminder');
select throws_ok($$insert into public.conversations (title) values ('x')$$, '42501', null, 'non-member: starts no conversation');
select throws_ok($$insert into public.pending_actions (kind, payload) values ('reminder', '{}')$$, '42501', null, 'non-member: adds no pending action');

create function pg_temp.touched(statement text) returns bigint language plpgsql as $$
declare n bigint;
begin
  execute statement;
  get diagnostics n = row_count;
  return n;
end $$;
select is(pg_temp.touched($$update public.members set phone = null$$), 0::bigint, 'non-member: changes no member');
select is(pg_temp.touched($$update public.people set name = 'x'$$), 0::bigint, 'non-member: changes no person');
select is(pg_temp.touched($$update public.entries set summary = 'x'$$), 0::bigint, 'non-member: changes no entry');
select is(pg_temp.touched($$update public.reminders set title = 'x'$$), 0::bigint, 'non-member: changes no reminder');
select is(pg_temp.touched($$update public.conversations set title = 'x'$$), 0::bigint, 'non-member: changes no conversation');
select is(pg_temp.touched($$update public.pending_actions set status = 'confirmed'$$), 0::bigint, 'non-member: changes no pending action');
select is(pg_temp.touched($$delete from public.people$$), 0::bigint, 'non-member: deletes no person');
select is(pg_temp.touched($$delete from public.entries$$), 0::bigint, 'non-member: deletes no entry');
select is(pg_temp.touched($$delete from public.reminders$$), 0::bigint, 'non-member: deletes no reminder');
select is(pg_temp.touched($$delete from public.conversations$$), 0::bigint, 'non-member: deletes no conversation');
select is(pg_temp.touched($$delete from public.pending_actions$$), 0::bigint, 'non-member: deletes no pending action');

-- And all of it is still there for whose it is.
select pg_temp.sign_in('a1');
select is((select count(*) from public.people) + (select count(*) from public.entries) + (select count(*) from public.reminders)
        + (select count(*) from public.conversations) + (select count(*) from public.messages) + (select count(*) from public.pending_actions),
  9::bigint, 'owner: keeps everything');

reset role;
set local role anon;
select throws_ok('select public.is_member()', '42501', null, 'not signed in: cannot even ask');
select throws_ok('select count(*) from public.members', '42501', null, 'not signed in: no member');
reset role;

select * from finish();
rollback;
