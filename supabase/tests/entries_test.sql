-- A record written by hand (table `entries`, migration 20261220172306_core.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(13);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bruno Teste');

create function pg_temp.sign_in(who text) returns void language sql as
  $$ select set_config('request.jwt.claims', format('{"sub": "00000000-0000-0000-0000-%s", "role": "authenticated"}', lpad(who, 12, '0')), true) $$;

-- A member: with only a text, and with an id of the form.
set local role authenticated;
select pg_temp.sign_in('a1');
select lives_ok($$insert into public.entries (id, owner_id, source, raw_text)
  values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a1', 'app', E'  um texto\ncom duas linhas  ')$$, 'member: writes a record of the app with no summary');
select results_eq(
  $$select raw_text, summary, kind, area, visibility, source from public.entries where id = '00000000-0000-0000-0000-0000000000e1'$$,
  $$values (E'  um texto\ncom duas linhas  ', null::text, 'note', null::text, 'private', 'app')$$, 'it is the text as it was typed, a note of the member alone');
select throws_ok($$insert into public.entries (id, owner_id, source, raw_text)
  values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a1', 'app', 'de novo')$$, '23505', null, 'the same id twice is one record');
select throws_ok($$insert into public.entries (owner_id, source, raw_text)
  values ('00000000-0000-0000-0000-0000000000a2', 'app', 'de outra pessoa')$$, '42501', null, 'refused: a record of another owner');
select throws_ok($$insert into public.entries (owner_id, source, raw_text)
  values ('00000000-0000-0000-0000-0000000000a1', 'form', 'x')$$, '23514', null, 'refused: an unknown source');

-- What was typed never changes; what is said of it may.
select throws_ok($$update public.entries set raw_text = 'outro' where id = '00000000-0000-0000-0000-0000000000e1'$$, 'P0001', 'entries.raw_text is immutable', 'refused: another text');
select lives_ok($$update public.entries set summary = 'um resumo' where id = '00000000-0000-0000-0000-0000000000e1'$$, 'a summary may come later');

-- The other member does not see it while it is of the first alone.
select pg_temp.sign_in('a2');
select is((select count(*) from public.entries), 0::bigint, 'the other member: does not see it');
select pg_temp.sign_in('a1');
update public.entries set visibility = 'household' where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.sign_in('a2');
select is((select count(*) from public.entries), 1::bigint, 'the other member: sees it once it is of both');

-- An account that is not a member, and nobody.
select pg_temp.sign_in('dead');
select throws_ok($$insert into public.entries (owner_id, source, raw_text)
  values ('00000000-0000-0000-0000-00000000dead', 'app', 'x')$$, '42501', null, 'non-member: writes nothing');
select is((select count(*) from public.entries), 0::bigint, 'non-member: sees nothing');
reset role;
set local role anon;
select throws_ok($$insert into public.entries (owner_id, source, raw_text)
  values ('00000000-0000-0000-0000-0000000000a1', 'app', 'x')$$, '42501', null, 'anon: writes nothing');
reset role;
select is((select count(*) from public.entries where raw_text in ('x', 'de novo', 'de outra pessoa')), 0::bigint, 'nothing refused was left behind');

select * from finish();
rollback;
