-- Local harness for brain_home.sql. Disposable Postgres only:
--   psql -v ON_ERROR_STOP=1 -f tests/brain_home_local.sql
\set ON_ERROR_STOP 1
drop schema if exists casa cascade;
drop schema if exists auth cascade;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
end $$;
create schema auth;
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon;
create schema casa;
grant usage on schema casa to authenticated, anon;

create table casa.household_members (household_id uuid, user_id uuid, status text);
create function casa.get_user_household_id(_user_id uuid) returns uuid
  language sql stable security definer set search_path = 'casa' as
  $$ select household_id from casa.household_members where user_id = _user_id and status = 'active' limit 1 $$;
create table casa.expenses (date date, amount numeric, household_id uuid);
create table casa.incomes (date date, amount numeric, household_id uuid);
create table casa.organization (title text, next_due_date date, household_id uuid);
create table casa.shopping_lists (id uuid primary key default gen_random_uuid(), status text, household_id uuid);
create table casa.shopping_list_items (list_id uuid, is_checked boolean, household_id uuid);
create table casa.destinations (id uuid primary key default gen_random_uuid(), name text, household_id uuid);
create table casa.destination_visits (destination_id uuid, start_date date, end_date date, household_id uuid);
do $$ declare t text; begin
  foreach t in array array['expenses','incomes','organization','shopping_lists','shopping_list_items','destinations','destination_visits'] loop
    execute format('alter table casa.%I enable row level security', t);
    execute format('create policy p on casa.%I for all to authenticated using (household_id = casa.get_user_household_id(auth.uid()))', t);
    execute format('grant all on casa.%I to authenticated', t);
  end loop;
end $$;

\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000001'''
insert into casa.household_members values
  (:A,'aaaaaaaa-0000-0000-0000-0000000000aa','active'),
  (:B,'bbbbbbbb-0000-0000-0000-0000000000bb','active');
insert into casa.expenses values
  ('2026-12-01', 100.50, :A), ('2026-12-03', 20, :A),
  ('2026-12-10', 488.20, :A),   -- later this month: not spent yet
  ('2026-11-30', 999, :A),      -- last month
  ('2026-12-02', 5000, :B);     -- another household
insert into casa.incomes values ('2026-12-01', 3000, :A), ('2026-12-02', 7000, :B);
insert into casa.organization values
  ('Limpar Cooktop', '2026-07-17', :A), ('Trocar filtro', '2026-12-01', :A),
  ('Lavar carro', '2026-11-20', :A), ('Regar plantas', '2026-11-30', :A),
  ('Hoje', '2026-12-03', :A), ('Futuro', '2026-12-20', :A), ('De B', '2026-01-01', :B);
with l as (insert into casa.shopping_lists (status, household_id) values ('active', :A), ('completed', :A) returning id, status)
insert into casa.shopping_list_items select id, false, :A::uuid from l union all select id, true, :A::uuid from l where status = 'active';
with d as (insert into casa.destinations (name, household_id) values ('Orlando', :A), ('Fortaleza', :A), ('Paris', :B) returning id, name)
insert into casa.destination_visits
  select id, '2027-02-10'::date, '2027-02-20'::date, :A::uuid from d where name = 'Orlando' union all
  select id, '2026-12-26', '2026-12-30', :A::uuid from d where name = 'Fortaleza' union all
  select id, '2026-11-01', '2026-11-05', :A::uuid from d where name = 'Orlando' union all
  select id, '2026-12-05', '2026-12-06', :B::uuid from d where name = 'Paris';

\i brain_home.sql

create function pg_temp.check(label text, ok boolean) returns void language plpgsql as
  $$ begin if not coalesce(ok, false) then raise exception 'FAILED: %', label; end if; raise notice 'ok: %', label; end $$;

set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-0000000000aa';
select pg_temp.check('household A is seen', (casa.brain_home_summary('2026-12-03')->>'has_household')::boolean);
select pg_temp.check('month to date excludes later rows, last month and household B', (casa.brain_home_summary('2026-12-03')->>'expense_total')::numeric = 120.50);
select pg_temp.check('expense count', (casa.brain_home_summary('2026-12-03')->>'expense_count')::int = 2);
select pg_temp.check('income total', (casa.brain_home_summary('2026-12-03')->>'income_total')::numeric = 3000);
select pg_temp.check('four chores overdue', (casa.brain_home_summary('2026-12-03')->>'chores_overdue_count')::int = 4);
select pg_temp.check('three listed, most overdue first', casa.brain_home_summary('2026-12-03')->'chores_overdue' = '[{"title":"Limpar Cooktop","days_overdue":139},{"title":"Lavar carro","days_overdue":13},{"title":"Regar plantas","days_overdue":3}]'::jsonb);
select pg_temp.check('one due today', (casa.brain_home_summary('2026-12-03')->>'chores_due_today')::int = 1);
select pg_temp.check('open shopping items: only unchecked in active lists', (casa.brain_home_summary('2026-12-03')->>'shopping_open_count')::int = 1);
select pg_temp.check('next trip is the nearest future one of this household', casa.brain_home_summary('2026-12-03')->'next_trip' = '{"name":"Fortaleza","start_date":"2026-12-26","end_date":"2026-12-30","days_until":23}'::jsonb);
select pg_temp.check('a trip starting today is still next', (casa.brain_home_summary('2026-12-26')->'next_trip'->>'days_until')::int = 0);
select pg_temp.check('no trip left gives null', casa.brain_home_summary('2027-03-01')->'next_trip' = 'null'::jsonb);

set request.jwt.claim.sub = 'cccccccc-0000-0000-0000-0000000000cc';
select pg_temp.check('no household: flag only', casa.brain_home_summary('2026-12-03') = '{"has_household": false}'::jsonb);

set request.jwt.claim.sub = '';
do $$ begin
  perform casa.brain_home_summary('2026-12-03');
  raise exception 'FAILED: no session must be refused';
exception when insufficient_privilege then raise notice 'ok: no session is refused';
end $$;
reset role;
set role anon;
do $$ begin
  perform casa.brain_home_summary('2026-12-03');
  raise exception 'FAILED: anon must not execute';
exception when insufficient_privilege then raise notice 'ok: anon cannot execute';
end $$;
reset role;
\echo ALL CHECKS PASSED
