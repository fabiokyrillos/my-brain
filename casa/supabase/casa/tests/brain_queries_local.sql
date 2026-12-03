-- Local harness for brain_queries.sql. Runs on a disposable Postgres only:
--   psql -v ON_ERROR_STOP=1 -f tests/brain_queries_local.sql
-- It stubs the Supabase roles and auth.uid(), creates the minimum casa tables
-- with the same RLS rule, seeds two households and asserts the results.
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
create table casa.expenses (id uuid default gen_random_uuid(), date date, description text, category text, origin text, amount numeric, household_id uuid);
create table casa.incomes (id uuid default gen_random_uuid(), date date, account text, provider text, description text, category text, amount numeric, household_id uuid);
create table casa.organization (id uuid primary key default gen_random_uuid(), title text, frequency_days int, next_due_date date, household_id uuid);
create table casa.organization_records (id uuid default gen_random_uuid(), organization_id uuid, completed_date date, completed_by text, notes text, created_at timestamptz default now(), household_id uuid);
do $$ declare t text; begin
  foreach t in array array['expenses','incomes','organization','organization_records'] loop
    execute format('alter table casa.%I enable row level security', t);
    execute format('create policy p on casa.%I for all to authenticated using (household_id = casa.get_user_household_id(auth.uid()))', t);
    execute format('grant all on casa.%I to authenticated', t);
  end loop;
end $$;

-- household A (user a...), household B (user b...)
insert into casa.household_members values
  ('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-0000000000aa','active'),
  ('bbbbbbbb-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-0000000000bb','active');
insert into casa.expenses (date, description, category, origin, amount, household_id) values
  ('2026-03-05','Atacadão','Alimentação','Conta da Casa',200.10,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-03-20','Padaria 100%_Pão','Alimentação','Conta da Casa',50.05,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-04-02','Uber','Transporte','Conta da Casa',30,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-10-10','Vivo - iPhone','Compras','Conta da Casa',488.20,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-11-10','Vivo - iPhone','Compras','Conta da Casa',488.20,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-12-10','Vivo - iPhone','Compras','Conta da Casa',488.20,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2027-01-10','Vivo - iPhone','Compras','Conta da Casa',488.20,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-03-07','Segredo da outra casa','Alimentação','X',9999,'bbbbbbbb-0000-0000-0000-000000000001');
insert into casa.incomes (date, account, provider, description, category, amount, household_id) values
  ('2026-03-05','Conta Principal','Royal','Salário','Salário e Rendimentos Fixos',1000,'aaaaaaaa-0000-0000-0000-000000000001');
insert into casa.organization (id, title, frequency_days, next_due_date, household_id) values
  ('cccccccc-0000-0000-0000-000000000001','Limpar Cooktop',7,'2026-11-20','aaaaaaaa-0000-0000-0000-000000000001'),
  ('cccccccc-0000-0000-0000-000000000002','Trocar Lençol de Cama',15,'2026-12-20','aaaaaaaa-0000-0000-0000-000000000001'),
  ('cccccccc-0000-0000-0000-000000000003','Tarefa da outra casa',1,'2026-01-01','bbbbbbbb-0000-0000-0000-000000000001');
insert into casa.organization_records (organization_id, completed_date, completed_by, household_id) values
  ('cccccccc-0000-0000-0000-000000000001','2026-11-01','Fábio','aaaaaaaa-0000-0000-0000-000000000001'),
  ('cccccccc-0000-0000-0000-000000000001','2026-11-13','Camila','aaaaaaaa-0000-0000-0000-000000000001');

\ir ../brain_queries.sql

create function pg_temp.check(label text, ok boolean) returns void language plpgsql as
  $$ begin if ok is not true then raise exception 'FAILED: %', label; end if; raise notice 'ok   %', label; end $$;

set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-0000000000aa';

select pg_temp.check('vocabulary lists only this household',
  casa.brain_vocabulary() = '{"has_household":true,"expense_categories":["Alimentação","Compras","Transporte"],"income_categories":["Salário e Rendimentos Fixos"],"chores":["Limpar Cooktop","Trocar Lençol de Cama"]}'::jsonb);

select pg_temp.check('category total in a month, other household excluded',
  (r->>'total')::numeric = 250.15 and (r->>'count')::int = 2)
from casa.brain_query_finances('{"kind":"expense","categories":["alimentacao"],"since":"2026-03-01","until":"2026-03-31","today":"2026-12-02"}') r;

select pg_temp.check('accent-insensitive term',
  (r->>'count')::int = 1 and r->'recent'->0->>'description' = 'Atacadão')
from casa.brain_query_finances('{"kind":"expense","terms":["ATACADAO"],"today":"2026-12-02"}') r;

select pg_temp.check('LIKE wildcards are literal',
  (a->>'count')::int = 0 and (b->>'count')::int = 1)
from casa.brain_query_finances('{"kind":"expense","terms":["%%"],"today":"2026-12-02"}') a,
     casa.brain_query_finances('{"kind":"expense","terms":["100%_p"],"today":"2026-12-02"}') b;

select pg_temp.check('future rows excluded by default, included on request',
  (a->>'total')::numeric = 976.40 and (b->>'total')::numeric = 1952.80)
from casa.brain_query_finances('{"kind":"expense","terms":["iphone"],"today":"2026-12-02"}') a,
     casa.brain_query_finances('{"kind":"expense","terms":["iphone"],"today":"2026-12-02","include_future":true}') b;

select pg_temp.check('schedule: 2 paid, 2 remaining, fixed amount, next date',
  s->>'paid_count' = '2' and s->>'remaining_count' = '2' and (s->>'paid_total')::numeric = 976.40
  and (s->>'remaining_total')::numeric = 976.40 and (s->>'installment_amount')::numeric = 488.20
  and s->>'next_date' = '2026-12-10' and s->>'last_date' = '2027-01-10')
from (select casa.brain_query_finances('{"kind":"expense","terms":["iphone"],"today":"2026-12-02","want_schedule":true}')->'schedule'->0 as s) x;

select pg_temp.check('group by month is chronological',
  r->'groups'->0->>'key' = '2026-03' and (r->'groups'->0->>'total')::numeric = 250.15 and r->'groups'->1->>'key' = '2026-04')
from casa.brain_query_finances('{"kind":"expense","group_by":"month","until":"2026-04-30","today":"2026-12-02"}') r;

select pg_temp.check('group by category is by total, descending',
  r->'groups'->0->>'key' = 'Compras' and (r->>'groups_total')::int = 3)
from casa.brain_query_finances('{"kind":"expense","group_by":"category","today":"2026-12-02"}') r;

select pg_temp.check('income matches the provider too',
  (r->>'total')::numeric = 1000)
from casa.brain_query_finances('{"kind":"income","terms":["royal"],"today":"2026-12-02"}') r;

select pg_temp.check('chore: last done by Camila, 12 days overdue, two completions',
  c->>'title' = 'Limpar Cooktop' and c->'recent'->0->>'by' = 'Camila' and c->'recent'->0->>'date' = '2026-11-13'
  and c->>'days_overdue' = '12' and c->>'completions' = '2')
from (select casa.brain_query_chores('{"titles":["limpar cooktop"],"today":"2026-12-02"}')->'chores'->0 as c) x;

select pg_temp.check('chores: empty titles lists this household only',
  jsonb_array_length(r->'chores') = 2)
from casa.brain_query_chores('{"today":"2026-12-02"}') r;

do $$ begin
  begin perform casa.brain_query_finances('{"kind":"drop table"}'); raise exception 'FAILED: bad kind accepted';
  exception when sqlstate '22023' then raise notice 'ok   bad kind refused'; end;
  begin perform casa.brain_query_finances('{"kind":"expense","group_by":"amount"}'); raise exception 'FAILED: bad group accepted';
  exception when sqlstate '22023' then raise notice 'ok   bad group_by refused'; end;
end $$;

-- a user with no household sees nothing
set request.jwt.claim.sub = 'dddddddd-0000-0000-0000-0000000000dd';
select pg_temp.check('no household: empty vocabulary and zero totals',
  (casa.brain_vocabulary()->>'has_household')::boolean = false
  and (casa.brain_query_finances('{"kind":"expense"}')->>'count')::int = 0
  and jsonb_array_length(casa.brain_query_chores('{}')->'chores') = 0);

-- unauthenticated callers are refused
reset request.jwt.claim.sub;
do $$ begin
  begin perform casa.brain_query_finances('{"kind":"expense"}'); raise exception 'FAILED: no session accepted';
  exception when sqlstate '42501' then raise notice 'ok   no session refused'; end;
end $$;
reset role;
set role anon;
do $$ begin
  begin perform casa.brain_vocabulary(); raise exception 'FAILED: anon could execute';
  exception when insufficient_privilege then raise notice 'ok   anon cannot execute'; end;
end $$;
reset role;
\echo ALL CHECKS PASSED
