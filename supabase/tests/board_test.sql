-- The board (migration 20261221235201_phase6_board.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(20);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bruno Teste');

-- As the first member, under RLS.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
select lives_ok($$insert into public.board_notes (content) values ('Teste um'), ('Teste dois')$$, 'member: adds two notes');
select results_eq($$select distinct source, created_by, done_at, done_by from public.board_notes$$,
  $$values ('app', '00000000-0000-0000-0000-0000000000a1'::uuid, null::timestamptz, null::uuid)$$, 'a note: who wrote it, on the board, by default');
select throws_ok($$insert into public.board_notes (content) values ('')$$, '23514', null, 'refused: an empty note');
select throws_ok($$insert into public.board_notes (content) values ('   ')$$, '23514', null, 'refused: a note of spaces');
select throws_ok($$update public.board_notes set content = ' ' where content = 'Teste um'$$, '23514', null, 'refused: a note emptied');
select throws_ok($$insert into public.board_notes (content, source) values ('Teste', 'web')$$, '23514', null, 'refused: an unknown source');
select throws_ok($$insert into public.board_notes (content) values (null)$$, '23502', null, 'refused: a note with no text');

update public.board_notes set done_at = now(), done_by = auth.uid() where content = 'Teste um';
select results_eq($$select content from public.board_notes where done_at is null$$, $$values ('Teste dois')$$, 'ticked: the note leaves the board');
update public.board_notes set done_at = null, done_by = null where content = 'Teste um';
select is((select count(*) from public.board_notes where done_at is null), 2::bigint, 'put back: it is on the board again');

-- A signed-in user who is not a member.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is((select count(*) from public.board_notes), 0::bigint, 'non-member: sees no note');
select throws_ok($$insert into public.board_notes (content, created_by) values ('Teste', null)$$, '42501', null, 'non-member: cannot add one');
with done as (update public.board_notes set content = 'x' returning 1)
select is((select count(*) from done), 0::bigint, 'non-member: changes none');
with gone as (delete from public.board_notes returning 1)
select is((select count(*) from gone), 0::bigint, 'non-member: deletes none');

-- Signed out.
set local role anon;
select throws_ok($$select 1 from public.board_notes$$, '42501', null, 'signed out: no access');
select throws_ok($$insert into public.board_notes (content) values ('Teste')$$, '42501', null, 'signed out: cannot add one');

-- The other member.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a2", "role": "authenticated"}', true);
select is((select count(*) from public.board_notes), 2::bigint, 'the other member sees both');
with done as (update public.board_notes set content = 'Teste mudado' where content = 'Teste um' returning created_by)
select is((select created_by from done), '00000000-0000-0000-0000-0000000000a1'::uuid, 'and changes one; its author stays');
with done as (update public.board_notes set done_at = now(), done_by = auth.uid() where content = 'Teste mudado' returning done_by)
select is((select done_by from done), '00000000-0000-0000-0000-0000000000a2'::uuid, 'and ticks it');
with gone as (delete from public.board_notes where content = 'Teste mudado' returning 1)
select is((select count(*) from gone), 1::bigint, 'and deletes it');
select results_eq($$select content from public.board_notes$$, $$values ('Teste dois')$$, 'the other note stays');

select * from finish();
rollback;
