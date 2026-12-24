-- The limit of a category and the costs whose price changed (migration 20261224154205_phase25_limits_changes.sql), on
-- invented rows. The days are told from the current one, so that the tests hold on any day.
-- Run against the local stack: npx supabase test db
begin;
select plan(61);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bia Teste');
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Teste Um'),
  ('00000000-0000-0000-0000-0000000000c2', 'expense', 'Teste Dois'),
  ('00000000-0000-0000-0000-0000000000c3', 'expense', 'Teste Três'),
  ('00000000-0000-0000-0000-0000000000c4', 'expense', 'Teste Quatro'),
  ('00000000-0000-0000-0000-0000000000c5', 'expense', 'Teste Cinco'),
  ('00000000-0000-0000-0000-0000000000c6', 'expense', 'Teste Seis'),
  ('00000000-0000-0000-0000-0000000000d1', 'income', 'Teste Entrada');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(tail text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(tail, 12, '0'))::uuid $$;
-- The first day of the month that is n months before the current one; a negative n is ahead.
create function pg_temp.month(n integer) returns date language sql stable as $$
  select (date_trunc('month', public.finance_today()) - make_interval(months => n))::date
$$;
create function pg_temp.pay(what text, on_day date, amount numeric, category text default 'c1', kind text default 'expense') returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method)
  values (kind, on_day, what, amount, pg_temp.id(category), 'pix')
$$;
create function pg_temp.cost(what text, active boolean default true) returns void language sql as $$
  insert into public.recurring_costs (name, category_id, amount_kind, payment_method, is_active) values (what, pg_temp.id('c6'), 'fixed', 'pix', active)
$$;
-- A row of the limits as "limit/spent/items/to come/left/over", and one of the changes as "day/before/after/difference/went".
create function pg_temp.one(what text, m date default null) returns text language sql stable as $$
  select concat_ws('/', o.monthly_limit, o.spent, o.items, o.to_come, o.left_amount, o.over) from public.limits_overview(m) o where o.category = what
$$;
create function pg_temp.change(what text) returns text language sql stable as $$
  select concat_ws('/', c.changed_on, c.before_amount, c.amount, c.difference, c.went) from public.recurring_changes() c where c.name = what
$$;

-- 1. The table.
set local role authenticated;
select pg_temp.sign_in('a1');
select is_empty($$ select * from public.limits_overview() $$, 'no limit: no row');
select lives_ok($$ insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id('c1'), 100), (pg_temp.id('c2'), 200.55) $$, 'a member sets a limit');
select is((select created_by from public.category_limits where category_id = pg_temp.id('c1')), pg_temp.id('a1'), 'it keeps who set it');
select throws_ok($$ insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id('c1'), 5) $$, '23505', null, 'refused: a second limit for a category');
select throws_ok($$ insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id('c3'), 0) $$, '23514', null, 'refused: zero');
select throws_ok($$ insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id('c3'), -1) $$, '23514', null, 'refused: a negative one');
select throws_ok($$ insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id('c3'), null) $$, '23502', null, 'refused: none');
select throws_ok($$ insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id('d1'), 5) $$, '23514', null, 'refused: a category of income');
select throws_ok($$ insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id('ff'), 5) $$, '23514', null, 'refused: a category that does not exist');
select throws_ok($$ update public.category_limits set category_id = pg_temp.id('d1') where category_id = pg_temp.id('c1') $$, '23514', null, 'refused: moved to a category of income');
select throws_ok($$ update public.category_limits set monthly_limit = 0 where category_id = pg_temp.id('c1') $$, '23514', null, 'refused: changed to zero');
update public.category_limits set updated_at = '2001-01-01' where category_id = pg_temp.id('c1');
select is((select updated_at from public.category_limits where category_id = pg_temp.id('c1')), now(), 'the row says when it was last set, whatever it is told');

select pg_temp.sign_in('b2');
select is((select count(*)::integer from public.category_limits), 2, 'the other member reads them');
with set_ as (update public.category_limits set monthly_limit = 150 where category_id = pg_temp.id('c1') returning 1) select is((select count(*)::integer from set_), 1, 'and changes one');
with gone as (delete from public.category_limits where category_id = pg_temp.id('c2') returning 1) select is((select count(*)::integer from gone), 1, 'and takes one away');
select is(pg_temp.one('Teste Um'), '150.00/0/0/0/150.00/f', 'nothing spent: all of it left');

select pg_temp.sign_in('dead');
select is_empty($$ select * from public.category_limits $$, 'not a member: reads none');
select is_empty($$ select * from public.limits_overview() $$, 'not a member: no row of the overview');
select throws_ok($$ insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id('c3'), 5) $$, null, null, 'not a member: sets none');
with set_ as (update public.category_limits set monthly_limit = 1 returning 1) select is((select count(*)::integer from set_), 0, 'not a member: changes none');
with gone as (delete from public.category_limits returning 1) select is((select count(*)::integer from gone), 0, 'not a member: takes none away');

-- The limit goes with its category.
select pg_temp.sign_in('a1');
insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id('c2'), 10);
reset role;
delete from public.categories where id = pg_temp.id('c2');
select is((select count(*)::integer from public.category_limits), 1, 'a category deleted takes its limit with it, and no other');
set local role authenticated;

-- 2. The overview of the current month. "Today" is the last day that counts as spent; tomorrow may be of the next month.
delete from public.category_limits;
insert into public.category_limits (category_id, monthly_limit) values
  (pg_temp.id('c1'), 100), (pg_temp.id('c3'), 300), (pg_temp.id('c4'), 50), (pg_temp.id('c5'), 80);
select pg_temp.pay('a', public.finance_today(), 40);
select pg_temp.pay('b', pg_temp.month(0), 20.50);
select pg_temp.pay('devolvido', public.finance_today(), -10.25);
select pg_temp.pay('de outro mês', pg_temp.month(0) - 1, 999);
select pg_temp.pay('do mês que vem', pg_temp.month(-1), 999);
select pg_temp.pay('sem teto', public.finance_today(), 999, 'c6');
select pg_temp.pay('entrada', public.finance_today(), 999, 'd1', 'income');
select pg_temp.pay('c', public.finance_today(), 300, 'c3');
select pg_temp.pay('d', public.finance_today(), 50.01, 'c4');
select is(pg_temp.one('Teste Um'), '100.00/50.25/3/0/49.75/f', 'not reached: what was spent, a refund taken off it, and nothing of another month or of an income');
select is(pg_temp.one('Teste Três'), '300.00/300.00/1/0/0.00/f', 'reached to the cent: nothing left, and not passed');
select is(pg_temp.one('Teste Quatro'), '50.00/50.01/1/0/-0.01/t', 'passed by a cent');
select is(pg_temp.one('Teste Cinco'), '80.00/0/0/0/80.00/f', 'nothing spent');
select results_eq($$ select category from public.limits_overview() $$, array['Teste Quatro', 'Teste Três', 'Teste Um', 'Teste Cinco'], 'the most used first; a category without a limit is not there');
select results_eq($$ select * from public.limits_overview(null) $$, $$ select * from public.limits_overview(public.finance_today()) $$, 'any day of the month stands for it');
insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id('c6'), 1000000);
delete from public.transactions where description = 'sem teto';
select results_eq($$ select category from public.limits_overview() where spent = 0 $$, array['Teste Cinco', 'Teste Seis'], 'used as much as each other: by name');

-- What is still to come in the current month: on its last day there is none.
select pg_temp.pay('por vir', pg_temp.month(-1) - 1, 70, 'c5') where pg_temp.month(-1) - 1 > public.finance_today();
select is(pg_temp.one('Teste Cinco'), case when pg_temp.month(-1) - 1 > public.finance_today() then '80.00/0/0/70.00/10.00/f' else '80.00/0/0/0/80.00/f' end, 'still to come this month: apart from what was spent, and taken off what is left');

-- Another month: one that has ended, and one that has not begun, with the instalments of a purchase.
select pg_temp.pay('antes', pg_temp.month(2) + 4, 33.33, 'c3');
select pg_temp.pay('antes', pg_temp.month(2) + 9, 300, 'c3');
select is(pg_temp.one('Teste Três', pg_temp.month(2)), '300.00/333.33/2/0/-33.33/t', 'a month that has ended: all of it is spent, against the limit of today');
select is(pg_temp.one('Teste Três', pg_temp.month(2) + 20), '300.00/333.33/2/0/-33.33/t', 'and any of its days stands for it');
select is(pg_temp.one('Teste Três', pg_temp.month(3)), '300.00/0/0/0/300.00/f', 'a month with nothing');
select lives_ok($$ select public.add_transaction('expense', public.finance_today(), 'Compra Teste', 60, pg_temp.id('c5'), 'credit_card', 3, false) $$, 'a purchase in three instalments');
select is(pg_temp.one('Teste Cinco', pg_temp.month(-1)), '80.00/0/0/60.00/20.00/f', 'a month that has not begun: its instalment is to come, and nothing is spent');
select pg_temp.pay('mais uma', pg_temp.month(-1) + 3, 20.01, 'c5');
select is(pg_temp.one('Teste Cinco', pg_temp.month(-1)), '80.00/0/0/80.01/-0.01/t', 'what is to come alone passes it');
select is(pg_temp.one('Teste Um', pg_temp.month(-1)), '100.00/0/0/999.00/-899.00/t', 'the month after the current one, from its first day');
select results_eq($$ select category from public.limits_overview(pg_temp.month(-1)) limit 2 $$, array['Teste Um', 'Teste Cinco'], 'its own order');
select pg_temp.sign_in('b2');
select is((select count(*)::integer from public.limits_overview()), 5, 'the other member sees every row');
select pg_temp.sign_in('a1');

-- 3. The costs whose price changed.
select is_empty($$ select * from public.recurring_changes() $$, 'no recurring cost: no row');
select pg_temp.cost(n) from unnest(array['Sobe', 'Desce', 'Varia', 'Antiga', 'Uma só', 'Igual', '  Clube da CASA ', 'Limite', 'Fora', 'Devolve', 'Depois', 'Nunca']) n;
select pg_temp.cost('Parada', false);

select pg_temp.pay('Sobe', pg_temp.month(n) + 4, case when n <= 1 then 129.90 else 119.90 end, 'c6') from generate_series(1, 5) n;
select is(pg_temp.change('Sobe'), (pg_temp.month(1) + 4) || '/119.90/129.90/10.00/up', 'a steady price that went up last month');
select pg_temp.pay('Desce', pg_temp.month(n), 55.90, 'c6') from generate_series(1, 4) n;
select pg_temp.pay('Desce', public.finance_today(), 44.90, 'c6');
select is(pg_temp.change('Desce'), public.finance_today() || '/55.90/44.90/-11.00/down', 'one that went down this month, by its first payment');
select pg_temp.pay('Varia', pg_temp.month(n), 100 + n, 'c6') from generate_series(0, 6) n;
select is(pg_temp.change('Varia'), null, 'a bill that varies every month is not one');
select pg_temp.pay('Antiga', pg_temp.month(n) + 1, case when n <= 4 then 30 else 20 end, 'c6') from generate_series(1, 8) n;
select is(pg_temp.change('Antiga'), null, 'a change of four months ago is over');
select pg_temp.pay('Uma só', pg_temp.month(2), 20, 'c6');
select pg_temp.pay('Uma só', pg_temp.month(1), 25, 'c6');
select is(pg_temp.change('Uma só'), null, 'after a single payment there was no steady price');
select pg_temp.pay('Igual', pg_temp.month(n), 15, 'c6') from generate_series(0, 6) n;
select is(pg_temp.change('Igual'), null, 'one that never changed');
select pg_temp.pay(case n % 2 when 0 then 'clube da casa' else '  CLUBE DA CASA' end, pg_temp.month(n), case when n <= 1 then 12 else 10 end, 'c6') from generate_series(0, 4) n;
select is(pg_temp.change('  Clube da CASA '), pg_temp.month(1) || '/10.00/12.00/2.00/up', 'the name in other capitals and with spaces; the day is of the first payment at the new price');
select pg_temp.pay('Limite', pg_temp.month(n), case when n <= 2 then 9 else 8 end, 'c6') from generate_series(0, 5) n;
select is(pg_temp.change('Limite'), pg_temp.month(2) || '/8.00/9.00/1.00/up', 'the first day of the second month before the current one still counts');
select pg_temp.pay('Fora', pg_temp.month(2) - 1, 9, 'c6');
select pg_temp.pay('Fora', pg_temp.month(n), 8, 'c6') from generate_series(3, 5) n;
select is(pg_temp.change('Fora'), null, 'the day before it does not');
select pg_temp.pay('Parada', pg_temp.month(n), case when n = 0 then 9 else 8 end, 'c6') from generate_series(0, 4) n;
select is(pg_temp.change('Parada'), null, 'a paused one is never there');
select pg_temp.pay('Depois', pg_temp.month(n), 70, 'c6') from generate_series(0, 4) n;
select pg_temp.pay('Depois', public.finance_today() + 1, 75, 'c6');
select is(pg_temp.change('Depois'), null, 'a price still to come has not changed yet');
select pg_temp.pay('Devolve', pg_temp.month(n), 60, 'c6') from generate_series(1, 4) n;
select pg_temp.pay('Devolve', public.finance_today(), -60, 'c6');
select is(pg_temp.change('Devolve'), null, 'a refund is no price');
select pg_temp.pay('Sobe', public.finance_today(), -119.90, 'c6');
select pg_temp.pay('Sobe', pg_temp.month(0), 5000, 'd1', 'income');
select is(pg_temp.change('Sobe'), (pg_temp.month(1) + 4) || '/119.90/129.90/10.00/up', 'nor does it, or an income of that name, change a mark');
select results_eq($$ select name from public.recurring_changes() $$, array['Desce', 'Sobe', '  Clube da CASA ', 'Limite'], 'the latest change first');
select pg_temp.sign_in('b2');
select is((select count(*)::integer from public.recurring_changes()), 4, 'the other member sees the same');
select pg_temp.sign_in('dead');
select is_empty($$ select * from public.recurring_changes() $$, 'not a member: no row');

-- 4. Who may run what.
reset role;
select ok(not has_function_privilege('anon', 'public.limits_overview(date)', 'execute') and not has_function_privilege('anon', 'public.recurring_changes()', 'execute'), 'anon: neither function');
select ok(has_function_privilege('authenticated', 'public.limits_overview(date)', 'execute') and has_function_privilege('authenticated', 'public.recurring_changes()', 'execute'), 'signed in: both');
select ok(not has_function_privilege('authenticated', 'public.category_limits_check()', 'execute'), 'the check of the table is run by nobody');
set local role anon;
select throws_ok($$ select * from public.category_limits $$, '42501', null, 'anon: the table is refused');
select throws_ok($$ select * from public.limits_overview() $$, '42501', null, 'anon: refused');

select * from finish();
rollback;
