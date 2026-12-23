-- Until when the records are complete (migration 20261223143740_phase14_complete_until.sql), with invented members.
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
select is((select count(*) from public.finance_settings), 1::bigint, 'the row is there before anybody saves');

-- As the first member, under RLS.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
select is((select count(*) from public.finance_settings), 1::bigint, 'member: reads it');
with done as (update public.finance_settings set records_complete_until = '2031-04-30', updated_by = auth.uid() returning 1)
select is((select count(*) from done), 1::bigint, 'member: moves it');
select results_eq($$select records_complete_until, updated_by from public.finance_settings$$,
  $$values ('2031-04-30'::date, '00000000-0000-0000-0000-0000000000a1'::uuid)$$, 'and it says until when, and who moved it');
select lives_ok($$update public.finance_settings set records_complete_until = '2032-02-29', updated_by = auth.uid()$$, 'the end of February of a leap year');
select throws_ok($$update public.finance_settings set records_complete_until = '2032-02-28', updated_by = auth.uid()$$, '23514', null, 'refused: the day before it');
select throws_ok($$update public.finance_settings set records_complete_until = '2031-04-01', updated_by = auth.uid()$$, '23514', null, 'refused: the first day of a month');
select throws_ok($$update public.finance_settings set records_complete_until = null, updated_by = auth.uid()$$, '23502', null, 'refused: no day');
select throws_ok($$update public.finance_settings set records_complete_until = '2031-05-31', updated_by = '00000000-0000-0000-0000-0000000000a2'$$,
  '42501', null, 'refused: in the name of the other member');
select throws_ok($$insert into public.finance_settings (records_complete_until) values ('2031-05-31')$$, '42501', null, 'member: cannot add a row');
select throws_ok($$delete from public.finance_settings$$, '42501', null, 'member: cannot remove it');

-- The other member.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a2", "role": "authenticated"}', true);
select is((select records_complete_until from public.finance_settings), '2032-02-29'::date, 'the other member sees what the first one saved');
select throws_ok($$update public.finance_settings set records_complete_until = '2031-05-31'$$, '42501', null, 'refused: leaving the name of who moved it before');
select lives_ok($$update public.finance_settings set records_complete_until = '2031-05-31', updated_by = auth.uid()$$, 'and moves it in their own name');

-- A signed-in user who is not a member.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is((select count(*) from public.finance_settings), 0::bigint, 'non-member: reads nothing');
with done as (update public.finance_settings set records_complete_until = '2031-06-30', updated_by = auth.uid() returning 1)
select is((select count(*) from done), 0::bigint, 'non-member: changes nothing');
select throws_ok($$insert into public.finance_settings (records_complete_until) values ('2031-06-30')$$, '42501', null, 'non-member: cannot add a row');

-- Signed out.
set local role anon;
select throws_ok($$select 1 from public.finance_settings$$, '42501', null, 'signed out: no access');

-- Not even with every right is there a second row.
reset role;
select throws_ok($$insert into public.finance_settings (records_complete_until) values ('2031-06-30')$$, '23505', null, 'refused: a second row');
select is((select records_complete_until from public.finance_settings), '2031-05-31'::date, 'what stands is what the last member saved');

select * from finish();
rollback;
