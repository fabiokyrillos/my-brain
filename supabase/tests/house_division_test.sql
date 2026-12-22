-- Whose turn a chore is, how the house is divided, and ages (migration 20261222170947_phase8b_house.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(25);

-- The house's day stands still for this transaction, so that the edges of a period and a change of year are exact.
create or replace function public.finance_today() returns date
language sql stable set search_path = '' as $$ select date '2031-12-20' $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bruno Teste');

create function pg_temp.ana() returns uuid language sql immutable as $$ select '00000000-0000-0000-0000-0000000000a1'::uuid $$;
create function pg_temp.bruno() returns uuid language sql immutable as $$ select '00000000-0000-0000-0000-0000000000a2'::uuid $$;
create function pg_temp.chore(p_title text, p_active boolean default true, p_owner uuid default null) returns void language sql as $$
  insert into public.chores (title, every_days, next_due_on, is_active, assigned_to) values (p_title, 7, '2031-12-20', p_active, p_owner)
$$;
create function pg_temp.did(p_title text, p_who uuid, p_on date, p_at timestamptz default now()) returns void language sql as $$
  insert into public.chore_completions (chore_id, done_on, done_by, created_at) select id, p_on, p_who, p_at from public.chores where title = p_title
$$;

-- As a member, under RLS.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);

-- Nobody has done anything yet.
select results_eq($$select display_name, done from public.chores_division()$$,
  $$values ('Ana Teste', 0), ('Bruno Teste', 0)$$, 'division: every member has a row, with zero');
select is_empty($$select * from public.chores_division_by_chore()$$, 'division by chore: no row without a completion');

-- chores_turns.
select pg_temp.chore('Teste revezada'), pg_temp.did('Teste revezada', pg_temp.bruno(), '2031-12-01'), pg_temp.did('Teste revezada', pg_temp.ana(), '2031-12-08');
select results_eq($$select t.display_name, t.member_id, t.basis from public.chores_turns() t join public.chores c on c.id = t.chore_id where c.title = 'Teste revezada'$$,
  $$values ('Bruno Teste', pg_temp.bruno(), 'turn')$$, 'turn: the member who did not do the last one');
select pg_temp.did('Teste revezada', pg_temp.bruno(), '2031-12-08', now() + interval '1 minute');
select is((select t.display_name from public.chores_turns() t join public.chores c on c.id = t.chore_id where c.title = 'Teste revezada'), 'Ana Teste',
  'turn: of two on the same day, the one recorded later is the last');

select pg_temp.chore('Teste de sempre'), pg_temp.did('Teste de sempre', pg_temp.ana(), '2031-12-01'), pg_temp.did('Teste de sempre', pg_temp.ana(), '2031-12-08');
select results_eq($$select t.display_name, t.basis from public.chores_turns() t join public.chores c on c.id = t.chore_id where c.title = 'Teste de sempre'$$,
  $$values ('Ana Teste', 'usual')$$, 'usual: one member did both of the only two');
select pg_temp.did('Teste de sempre', pg_temp.bruno(), '2031-11-01'), pg_temp.did('Teste de sempre', pg_temp.ana(), '2031-11-20');
select is((select t.basis from public.chores_turns() t join public.chores c on c.id = t.chore_id where c.title = 'Teste de sempre'), 'turn',
  'not usual while the other member is among the last four');
select pg_temp.did('Teste de sempre', pg_temp.ana(), '2031-11-10');
select is((select t.basis from public.chores_turns() t join public.chores c on c.id = t.chore_id where c.title = 'Teste de sempre'), 'usual',
  'usual: what is older than the last four does not count');

select pg_temp.chore('Teste com dono', true, pg_temp.bruno()), pg_temp.did('Teste com dono', pg_temp.ana(), '2031-12-01'), pg_temp.did('Teste com dono', pg_temp.ana(), '2031-12-08');
select results_eq($$select t.display_name, t.basis from public.chores_turns() t join public.chores c on c.id = t.chore_id where c.title = 'Teste com dono'$$,
  $$values ('Bruno Teste', 'assigned')$$, 'assigned: goes before what the history says');
select pg_temp.chore('Teste nova com dono', true, pg_temp.ana());
select is((select t.basis from public.chores_turns() t join public.chores c on c.id = t.chore_id where c.title = 'Teste nova com dono'), 'assigned',
  'assigned: needs no history');

select pg_temp.chore('Teste uma vez'), pg_temp.did('Teste uma vez', pg_temp.ana(), '2031-12-01'),
  pg_temp.did('Teste uma vez', null, '2031-12-02'), pg_temp.did('Teste uma vez', null, '2031-12-03');
select is_empty($$select 1 from public.chores_turns() t join public.chores c on c.id = t.chore_id where c.title = 'Teste uma vez'$$,
  'one completion with an author: no row, whatever there is without one');
select pg_temp.chore('Teste desligada', false, pg_temp.ana());
select is_empty($$select 1 from public.chores_turns() t join public.chores c on c.id = t.chore_id where c.title = 'Teste desligada'$$,
  'an inactive chore has no turn');

-- chores_division: the edges of seven days. Only these rows from here on.
delete from public.chore_completions;
select pg_temp.did('Teste revezada', pg_temp.ana(), '2031-12-20'), pg_temp.did('Teste revezada', pg_temp.ana(), '2031-12-14'),
  pg_temp.did('Teste revezada', pg_temp.bruno(), '2031-12-13'), pg_temp.did('Teste revezada', pg_temp.ana(), '2031-12-21');
select results_eq($$select display_name, done from public.chores_division(7)$$,
  $$values ('Ana Teste', 2), ('Bruno Teste', 0)$$, 'division: today and six days ago count; seven days ago and tomorrow do not; a member at zero stays');
select results_eq($$select display_name, done from public.chores_division(8)$$,
  $$values ('Ana Teste', 2), ('Bruno Teste', 1)$$, 'division: one day more brings the other in');

select pg_temp.did('Teste de sempre', null, '2031-12-19'), pg_temp.did('Teste de sempre', pg_temp.bruno(), '2031-12-19'), pg_temp.did('Teste de sempre', pg_temp.bruno(), '2031-12-18');
select results_eq($$select member_id, display_name, done from public.chores_division(7)$$,
  $$values (pg_temp.ana(), 'Ana Teste', 2), (pg_temp.bruno(), 'Bruno Teste', 2), (null::uuid, null::text, 1)$$, 'division: without an author, last and apart');
select results_eq($$select title, display_name, done from public.chores_division_by_chore(7)$$,
  $$values ('Teste de sempre', 'Bruno Teste', 2), ('Teste de sempre', null::text, 1), ('Teste revezada', 'Ana Teste', 2)$$, 'division by chore');
select is_empty(
  $$select d.member_id, d.done from public.chores_division(366) d where d.done > 0
    except select b.member_id, sum(b.done)::integer from public.chores_division_by_chore(366) b group by b.member_id$$,
  'division by chore adds up to the division');

-- dates_overview: year_known and turning.
insert into public.important_dates (title, event_date, is_yearly, kind, year_known) values
  ('Teste virada', '1998-01-03', true, 'birthday', true),
  ('Teste antes da virada', '1998-12-31', true, 'birthday', true),
  ('Teste hoje', '1998-12-20', true, 'anniversary', true),
  ('Teste ano incerto', '1998-01-03', true, 'birthday', false),
  ('Teste uma vez', '2032-01-03', false, 'other', true),
  ('Teste recém-nascida', '2031-12-25', true, 'birthday', true);
select results_eq($$select next_on, turning from public.dates_overview() where title = 'Teste virada'$$,
  $$values ('2032-01-03'::date, 34)$$, 'turning: the next one is in the year to come');
select results_eq($$select next_on, turning from public.dates_overview() where title = 'Teste antes da virada'$$,
  $$values ('2031-12-31'::date, 33)$$, 'turning: the next one is still in this year');
select is((select turning from public.dates_overview() where title = 'Teste hoje'), 33, 'turning: on the day itself, this year''s');
select results_eq($$select year_known, turning from public.dates_overview() where title = 'Teste ano incerto'$$,
  $$values (false, null::integer)$$, 'turning: null while the year is not known');
select is((select count(*) from public.dates_overview() where title in ('Teste uma vez', 'Teste recém-nascida') and turning is null), 2::bigint,
  'turning: null for a date that is not yearly, and before the first year');

-- Nobody without a session calls them.
reset role;
set local role anon;
select throws_ok($$select * from public.chores_turns()$$, '42501', null, 'anon: chores_turns refused');
select throws_ok($$select * from public.chores_division()$$, '42501', null, 'anon: chores_division refused');
select throws_ok($$select * from public.chores_division_by_chore()$$, '42501', null, 'anon: chores_division_by_chore refused');
select throws_ok($$select * from public.dates_overview()$$, '42501', null, 'anon: dates_overview refused');
reset role;

select * from finish();
rollback;
