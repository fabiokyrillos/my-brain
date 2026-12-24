-- The limits of the categories and the prices that changed (migration 20261224154205_phase25_limits_changes.sql), on
-- invented rows. "Today" is a day in the middle of a month, only in here, so that a month always has a rest of it.
-- Run against the local stack: npx supabase test db
begin;
select plan(70);

create or replace function public.finance_today() returns date language sql stable set search_path = '' as $$ select date '2031-05-14' $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bia Teste');
insert into public.categories (id, kind, name)
select ('00000000-0000-0000-0000-0000000000c' || n)::uuid, 'expense', 'Teste ' || n from generate_series(1, 8) n;
insert into public.categories (id, kind, name) values ('00000000-0000-0000-0000-0000000000d1', 'income', 'Teste Entrada');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.cat(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-0000000000c' || n)::uuid $$;
create function pg_temp.pay(what text, on_day date, amount numeric, n integer default 8) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method) values ('expense', on_day, what, amount, pg_temp.cat(n), 'pix')
$$;
create function pg_temp.cost(what text, active boolean default true) returns void language sql as $$
  insert into public.recurring_costs (name, category_id, amount_kind, payment_method, is_active) values (what, pg_temp.cat(8), 'fixed', 'pix', active)
$$;
-- "spent/items/to come/left/over" of one limit in a month.
create function pg_temp.used(n integer, m date default null) returns text language sql stable as $$
  select concat_ws('/', o.spent, o.items, o.to_come, o.left_amount, o.over) from public.limits_overview(m) o where o.category_id = pg_temp.cat(n)
$$;
-- "since/before/now/difference/way" of one change.
create function pg_temp.moved(what text) returns text language sql stable as $$
  select concat_ws('/', r.changed_on, r.before_amount, r.amount, r.difference, r.went) from public.recurring_changes() r where r.name = what
$$;

-- Who may run what.
select ok(not has_function_privilege('anon', 'public.limits_overview(date)', 'execute'), 'limits_overview: not for anon');
select ok(not has_function_privilege('anon', 'public.recurring_changes()', 'execute'), 'recurring_changes: not for anon');
select ok(has_function_privilege('authenticated', 'public.limits_overview(date)', 'execute'), 'limits_overview: for who is signed in');
select ok(has_function_privilege('authenticated', 'public.recurring_changes()', 'execute'), 'recurring_changes: for who is signed in');
select ok(has_function_privilege('service_role', 'public.limits_overview(date)', 'execute'), 'limits_overview: for the service');
select ok(has_function_privilege('service_role', 'public.recurring_changes()', 'execute'), 'recurring_changes: for the service');
select ok(not has_function_privilege('authenticated', 'public.category_limits_check()', 'execute'), 'the check is run by its trigger only');
select ok(not has_table_privilege('anon', 'public.category_limits', 'select, insert, update, delete'), 'the table: nothing for anon');
select ok((select relrowsecurity from pg_class where oid = 'public.category_limits'::regclass), 'the table has row level security');

-- The table, as a member.
set local role authenticated;
select pg_temp.sign_in('a1');
select is_empty($$select * from public.limits_overview()$$, 'no limit: no row');
select lives_ok($$insert into public.category_limits (category_id, monthly_limit) values (pg_temp.cat(1), 100)$$, 'a member sets a limit');
select results_eq($$select monthly_limit, created_by from public.category_limits$$, $$values (100.00, '00000000-0000-0000-0000-0000000000a1'::uuid)$$, 'and it says who set it first');
select throws_ok($$insert into public.category_limits (category_id, monthly_limit) values (pg_temp.cat(1), 200)$$, '23505', null, 'refused: a second one for a category');
select throws_ok($$insert into public.category_limits (category_id, monthly_limit) values (pg_temp.cat(2), 0)$$, '23514', null, 'refused: zero');
select throws_ok($$insert into public.category_limits (category_id, monthly_limit) values (pg_temp.cat(2), -5)$$, '23514', null, 'refused: a negative one');
select throws_ok($$insert into public.category_limits (category_id, monthly_limit) values (pg_temp.cat(2), null)$$, '23502', null, 'refused: none');
select throws_ok($$insert into public.category_limits (category_id, monthly_limit) values ('00000000-0000-0000-0000-0000000000d1', 50)$$, '23514', 'a limit is for a category of expense', 'refused: a category of income');
select throws_ok($$insert into public.category_limits (category_id, monthly_limit) values ('00000000-0000-0000-0000-0000000000ee', 50)$$, '23514', 'a limit is for a category of expense', 'refused: a category that does not exist');
select throws_ok($$update public.category_limits set category_id = '00000000-0000-0000-0000-0000000000d1'$$, '23514', null, 'refused: moved to one of income');
select throws_ok($$update public.category_limits set monthly_limit = 0$$, '23514', null, 'refused: changed to zero');
select lives_ok($$insert into public.category_limits (category_id, monthly_limit) values (pg_temp.cat(2), 999999999.99)$$, 'nine figures');

-- As the other member.
select pg_temp.sign_in('b2');
select is((select count(*) from public.category_limits), 2::bigint, 'the other member sees both');
select lives_ok($$insert into public.category_limits (category_id, monthly_limit) values (pg_temp.cat(1), 150)
  on conflict (category_id) do update set monthly_limit = excluded.monthly_limit$$, 'and changes one');
select results_eq($$select monthly_limit, created_by from public.category_limits where category_id = pg_temp.cat(1)$$, $$values (150.00, '00000000-0000-0000-0000-0000000000a1'::uuid)$$, 'which is still of who set it first');
with gone as (delete from public.category_limits where category_id = pg_temp.cat(2) returning 1)
select is((select count(*) from gone), 1::bigint, 'and takes one away');

-- An account that is not a member.
select pg_temp.sign_in('dead');
select is((select count(*) from public.category_limits), 0::bigint, 'non-member: reads none');
select is_empty($$select * from public.limits_overview()$$, 'non-member: no row of limits_overview');
select throws_ok($$insert into public.category_limits (category_id, monthly_limit) values (pg_temp.cat(3), 10)$$, null, null, 'non-member: sets none');
with done as (update public.category_limits set monthly_limit = 1 returning 1)
select is((select count(*) from done), 0::bigint, 'non-member: changes none');
with done as (delete from public.category_limits returning 1)
select is((select count(*) from done), 0::bigint, 'non-member: takes none away');

set local role anon;
select throws_ok($$select 1 from public.category_limits$$, '42501', null, 'signed out: no table');
select throws_ok($$select * from public.limits_overview()$$, '42501', null, 'signed out: no limits_overview');
select throws_ok($$select * from public.recurring_changes()$$, '42501', null, 'signed out: no recurring_changes');

-- The limit goes with its category; one whose category is only inactive stays.
reset role;
select is((select monthly_limit from public.category_limits), 150.00, 'what stands is what the members left');
delete from public.categories where id = pg_temp.cat(1);
select is((select count(*) from public.category_limits), 0::bigint, 'the category gone, its limit is gone');
update public.categories set is_active = false where id = pg_temp.cat(7);

-- Limits against months. 2: under; 3: reached to the cent; 4: passed; 5: taken past by what is to come; 6: nothing; 7: inactive.
set local role authenticated;
select pg_temp.sign_in('a1');
insert into public.category_limits (category_id, monthly_limit) values
  (pg_temp.cat(2), 200), (pg_temp.cat(3), 80.10), (pg_temp.cat(4), 50), (pg_temp.cat(5), 300), (pg_temp.cat(6), 40), (pg_temp.cat(7), 1000);
select pg_temp.pay('Um', '2031-05-01', 30.25, 2), pg_temp.pay('Dois', '2031-05-14', 20, 2), pg_temp.pay('Volta', '2031-05-03', -10.25, 2);
select pg_temp.pay('Um', '2031-05-02', 40.05, 3), pg_temp.pay('Dois', '2031-05-13', 40.05, 3);
select pg_temp.pay('Um', '2031-05-10', 50.01, 4);
select pg_temp.pay('Um', '2031-05-10', 250, 5);
select pg_temp.pay('Um', '2031-05-10', 100, 7);
-- Of the months around, and an income, which no limit counts.
select pg_temp.pay('Antes', '2031-04-30', 500, 2), pg_temp.pay('Depois', '2031-06-01', 70, 2);
insert into public.transactions (kind, occurred_on, description, amount, category_id) values ('income', '2031-05-05', 'Aula', 900, '00000000-0000-0000-0000-0000000000d1');
-- Three instalments of 60, the first on the 20th of this month.
select lives_ok($$select public.add_transaction('expense', '2031-05-20', 'Sofá', 60, pg_temp.cat(5), 'credit_card', 3, false, 'app')$$, 'a purchase in instalments');

select is(pg_temp.used(2), '40.00/3/0/160.00/f', 'under the limit: up to today, a refund counted');
select is(pg_temp.used(3), '80.10/2/0/0.00/f', 'reached to the cent: nothing left, and not passed');
select is(pg_temp.used(4), '50.01/1/0/-0.01/t', 'passed by a cent');
select is(pg_temp.used(5), '250.00/1/60.00/-10.00/t', 'taken past by the instalment still to come');
select is(pg_temp.used(6), '0/0/0/40.00/f', 'nothing spent');
select is(pg_temp.used(7), '100.00/1/0/900.00/f', 'a category that is inactive still has its limit');
select results_eq($$select category from public.limits_overview()$$, $$values ('Teste 5'), ('Teste 4'), ('Teste 3'), ('Teste 2'), ('Teste 7'), ('Teste 6')$$, 'the most used first');
select results_eq($$select * from public.limits_overview()$$, $$select * from public.limits_overview('2031-05-31')$$, 'no month is the current one, by any of its days');
select is(pg_temp.used(2, '2031-04-01'), '500.00/1/0/-300.00/t', 'a month that has ended, against the limit of today');
select is(pg_temp.used(5, '2031-04-01'), '0/0/0/300.00/f', 'a month that has ended, with nothing');
select is(pg_temp.used(2, '2031-06-01'), '0/0/70.00/130.00/f', 'a month to come: what is launched for it is to come');
select is(pg_temp.used(5, '2031-07-01'), '0/0/60.00/240.00/f', 'a month to come, with an instalment');
select results_eq($$select category from public.limits_overview('2040-01-01')$$, $$values ('Teste 2'), ('Teste 3'), ('Teste 4'), ('Teste 5'), ('Teste 6'), ('Teste 7')$$, 'as used as each other: by name');

-- Prices.
select is_empty($$select * from public.recurring_changes()$$, 'no recurring cost: no change');
select pg_temp.cost('Subiu'), pg_temp.pay('Subiu', '2031-02-05', 50), pg_temp.pay('Subiu', '2031-03-05', 50), pg_temp.pay('Subiu', '2031-04-05', 62.5), pg_temp.pay('Subiu', '2031-05-05', 62.5);
select is(pg_temp.moved('Subiu'), '2031-04-05/50.00/62.50/12.50/up', 'up last month: since its first payment at the new price');
select pg_temp.cost('Baixou'), pg_temp.pay('Baixou', '2031-03-09', 90), pg_temp.pay('Baixou', '2031-04-09', 90), pg_temp.pay('Baixou', '2031-05-09', 71.1);
select is(pg_temp.moved('Baixou'), '2031-05-09/90.00/71.10/-18.90/down', 'down this month: the difference has its sign');
select pg_temp.cost('Varia'), pg_temp.pay('Varia', '2031-02-07', 81), pg_temp.pay('Varia', '2031-03-07', 95), pg_temp.pay('Varia', '2031-04-07', 77), pg_temp.pay('Varia', '2031-05-07', 88);
select is(pg_temp.moved('Varia'), null, 'a bill that varies every month is no change');
select pg_temp.cost('Antiga'), pg_temp.pay('Antiga', '2030-11-03', 10), pg_temp.pay('Antiga', '2030-12-03', 10), pg_temp.pay('Antiga', '2031-01-03', 12), pg_temp.pay('Antiga', '2031-02-03', 12), pg_temp.pay('Antiga', '2031-05-03', 12);
select is(pg_temp.moved('Antiga'), null, 'a change of four months ago is no longer told');
select pg_temp.cost('Limite'), pg_temp.pay('Limite', '2031-01-03', 10), pg_temp.pay('Limite', '2031-02-03', 10), pg_temp.pay('Limite', '2031-03-01', 12);
select is(pg_temp.moved('Limite'), '2031-03-01/10.00/12.00/2.00/up', 'the first day of two months ago is the first that counts');
select pg_temp.cost('Vespera'), pg_temp.pay('Vespera', '2030-12-28', 10), pg_temp.pay('Vespera', '2031-01-28', 10), pg_temp.pay('Vespera', '2031-02-28', 12);
select is(pg_temp.moved('Vespera'), null, 'and the day before it does not');
select pg_temp.cost('Uma vez'), pg_temp.pay('Uma vez', '2031-04-11', 20), pg_temp.pay('Uma vez', '2031-05-11', 25);
select is(pg_temp.moved('Uma vez'), null, 'a price that was paid only once was not steady');
select pg_temp.cost('Parada', false), pg_temp.pay('Parada', '2031-03-12', 20), pg_temp.pay('Parada', '2031-04-12', 20), pg_temp.pay('Parada', '2031-05-12', 25);
select is(pg_temp.moved('Parada'), null, 'a paused one is never told');
select pg_temp.cost('Igual'), pg_temp.pay('Igual', '2031-03-12', 20), pg_temp.pay('Igual', '2031-04-12', 20), pg_temp.pay('Igual', '2031-05-12', 20);
select is(pg_temp.moved('Igual'), null, 'one that never changed');
select pg_temp.cost('Sem nada');
select is(pg_temp.moved('Sem nada'), null, 'one with no payment');
select pg_temp.cost('Escrita'), pg_temp.pay(' ESCRITA', '2031-03-13', 20), pg_temp.pay('escrita ', '2031-04-13', 20), pg_temp.pay('Escrita', '2031-05-13', 25);
select is(pg_temp.moved('Escrita'), '2031-05-13/20.00/25.00/5.00/up', 'whatever the capitals and the spaces around');
select pg_temp.cost('Duas'), pg_temp.pay('Duas', '2031-01-06', 20), pg_temp.pay('Duas', '2031-02-06', 20), pg_temp.pay('Duas', '2031-03-06', 25), pg_temp.pay('Duas', '2031-04-06', 25), pg_temp.pay('Duas', '2031-05-06', 30);
select is(pg_temp.moved('Duas'), '2031-05-06/25.00/30.00/5.00/up', 'changed twice: the last one');

select results_eq($$select name from public.recurring_changes()$$, $$values ('Escrita'), ('Baixou'), ('Duas'), ('Subiu'), ('Limite')$$, 'the latest first');
select pg_temp.pay('Subiu', '2031-05-08', -62.5), pg_temp.pay('Igual', '2031-05-13', -5);
select is(pg_temp.moved('Subiu'), '2031-04-05/50.00/62.50/12.50/up', 'a refund changes nothing');
select is(pg_temp.moved('Igual'), null, 'nor makes a change');
select pg_temp.pay('Igual', '2031-05-15', 33);
select is(pg_temp.moved('Igual'), null, 'a payment still to come is not a price yet');
insert into public.transactions (kind, occurred_on, description, amount, category_id) values ('income', '2031-05-13', 'Igual', 44, '00000000-0000-0000-0000-0000000000d1');
select is(pg_temp.moved('Igual'), null, 'an income of the same name is no payment');

-- The others.
select pg_temp.sign_in('b2');
select is((select count(*) from public.recurring_changes()), 5::bigint, 'the other member sees the same changes');
select pg_temp.sign_in('dead');
select is_empty($$select * from public.recurring_changes()$$, 'non-member: no change');
select is_empty($$select * from public.limits_overview('2031-05-01')$$, 'non-member: no limit, of any month');

select * from finish();
rollback;
