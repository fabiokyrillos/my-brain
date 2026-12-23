-- What comes every month (migration 20261223211826_phase19_recurring.sql), on invented rows. The months are told from
-- the current one, so that the tests hold on any day. Run against the local stack: npx supabase test db
begin;
select plan(46);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bia Teste');
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Teste Um'),
  ('00000000-0000-0000-0000-0000000000d1', 'income', 'Teste Entrada');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
-- A day of the month that is n months before the current one.
create function pg_temp.day(n integer, d integer default 10) returns date language sql stable as $$
  select (date_trunc('month', public.finance_today()) - make_interval(months => n))::date + d - 1
$$;
create function pg_temp.pay(what text, on_day date, amount numeric, kind text default 'expense') returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method)
  values (kind, on_day, what, amount, case kind when 'expense' then '00000000-0000-0000-0000-0000000000c1'::uuid else '00000000-0000-0000-0000-0000000000d1'::uuid end, 'pix')
$$;
create function pg_temp.cost(what text, day integer default null, active boolean default true) returns void language sql as $$
  insert into public.recurring_costs (name, category_id, due_day, amount_kind, payment_method, is_active)
  values (what, '00000000-0000-0000-0000-0000000000c1', day, 'fixed', 'pix', active)
$$;
-- "counted/paid/average" of one, and its latest and its current month.
create function pg_temp.months(what text, n integer default 12) returns text language sql stable as $$
  select concat_ws('/', o.months_counted, o.months_paid, coalesce(o.average::text, '-')) from public.recurring_overview(n) o where o.name = what
$$;
create function pg_temp.latest(what text) returns text language sql stable as $$
  select coalesce(o.last_amount::text, '-') || ' ' || coalesce(o.last_on::text, '-') from public.recurring_overview() o where o.name = what
$$;
create function pg_temp.now_has(what text) returns text language sql stable as $$
  select coalesce(o.this_month::text, '-') || ' ' || o.this_month_items from public.recurring_overview() o where o.name = what
$$;

set local role authenticated;
select pg_temp.sign_in('a1');

-- Nothing yet.
select is_empty($$ select * from public.recurring_overview() $$, 'no recurring cost: no row');
select results_eq($$ select active, monthly_average, paid_this_month, this_month from public.recurring_totals() $$, $$ values (0, 0::numeric, 0, 0::numeric) $$, 'no recurring cost: one row of zeros');

-- Every month of the last fourteen, and the current one.
select pg_temp.cost('Sempre', 20);
select pg_temp.pay('Sempre', pg_temp.day(n), 100 + n) from generate_series(1, 14) n;
select is(pg_temp.months('Sempre'), '12/12/106.50', 'twelve months counted, whatever came before them');
select is(pg_temp.months('Sempre', 3), '3/3/102.00', 'p_months: three');
select is(pg_temp.months('Sempre', 1), '1/1/101.00', 'p_months: one, the month before the current one');
select is(pg_temp.months('Sempre', 0), '1/1/101.00', 'p_months: never under one');
select is(pg_temp.months('Sempre', -5), '1/1/101.00', 'p_months: a negative one is one');
select is(pg_temp.months('Sempre', null), '12/12/106.50', 'p_months: none given is twelve');
select is(pg_temp.months('Sempre', 24), '14/14/107.50', 'p_months: from the first month, when there are fewer');
select is(pg_temp.latest('Sempre'), '101.00 ' || pg_temp.day(1), 'the latest transaction');
select is(pg_temp.now_has('Sempre'), '- 0', 'nothing in the current month');

-- Thirty months: held to twenty-four.
select pg_temp.cost('Antiga', 1);
select pg_temp.pay('Antiga', pg_temp.day(n), 10) from generate_series(1, 30) n;
select is(pg_temp.months('Antiga', 24), '24/24/10.00', 'p_months: twenty-four');
select is(pg_temp.months('Antiga', 99), '24/24/10.00', 'p_months: never over twenty-four');

-- Started three months ago; one of them has two transactions, and its average is of the month, not of each.
select pg_temp.cost('Nova conta', 5);
select pg_temp.pay('Nova conta', pg_temp.day(3), 30);
select pg_temp.pay('Nova conta', pg_temp.day(2), 30);
select pg_temp.pay('Nova conta', pg_temp.day(2, 11), 15);
select pg_temp.pay('Nova conta', pg_temp.day(1), 25.01);
select is(pg_temp.months('Nova conta'), '3/3/33.34', 'counted from its first month; the average is by month, to the cent');

-- Two months missing: the average is of the months that have it.
select pg_temp.cost('Falhou', 5);
select pg_temp.pay('Falhou', pg_temp.day(n), 60) from unnest(array[1, 3, 4, 6]) n;
select is(pg_temp.months('Falhou'), '6/4/60.00', 'months missing: counted, not paid, and out of the average');
select is(pg_temp.months('Falhou', 2), '2/1/60.00', 'months missing: only those of p_months');

-- Its first month is before all that is counted, and nothing since.
select pg_temp.cost('Parou', 6);
select pg_temp.pay('Parou', pg_temp.day(20), 70);
select is(pg_temp.months('Parou'), '12/0/-', 'nothing in the months counted: all missing, no average');
select is(pg_temp.latest('Parou'), '70.00 ' || pg_temp.day(20), 'its latest transaction is still told');

-- Only the current month, up to today.
select pg_temp.cost('Estreia', 7);
select pg_temp.pay('Estreia', public.finance_today(), 40);
select pg_temp.pay('Estreia', public.finance_today(), 2.50);
select pg_temp.pay('Estreia', public.finance_today() + 1, 999);
select is(pg_temp.months('Estreia'), '0/0/-', 'begun in the current month: no month counted, no average');
select is(pg_temp.now_has('Estreia'), '42.50 2', 'the current month: what it adds up to and how many, up to today');
select ok(pg_temp.latest('Estreia') in ('40.00 ' || public.finance_today(), '2.50 ' || public.finance_today()), 'the latest is never one still to come');

-- Of two on one day, the one written last.
select pg_temp.cost('Duas', 8);
insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method, created_at) values
  ('expense', pg_temp.day(1), 'Duas', 11, '00000000-0000-0000-0000-0000000000c1', 'pix', now()),
  ('expense', pg_temp.day(1), 'Duas', 12, '00000000-0000-0000-0000-0000000000c1', 'pix', now() - interval '1 hour');
select is(pg_temp.latest('Duas'), '11.00 ' || pg_temp.day(1), 'of two on one day, the latest is the one written last');

-- The name is the link: other capitals and spaces around it, on either side; not a longer description, nor an income.
select pg_temp.cost('  Luz da CASA ', 9);
select pg_temp.pay('luz da casa', pg_temp.day(1), 80);
select pg_temp.pay('  LUZ DA CASA  ', pg_temp.day(2), 90);
select pg_temp.pay('Luz da casa nova', pg_temp.day(1), 500);
select pg_temp.pay('Conta: luz da casa', pg_temp.day(3), 500);
select pg_temp.pay('Luz da casa', pg_temp.day(4), 500, 'income');
select is(pg_temp.months('  Luz da CASA '), '2/2/85.00', 'the same name, whatever the capitals and the spaces; no longer description, no income');

-- Never launched.
select pg_temp.cost('Nunca', 10);
select is(pg_temp.months('Nunca'), '0/0/-', 'never launched: nothing counted');
select is(pg_temp.latest('Nunca'), '- -', 'never launched: no latest');
select is(pg_temp.now_has('Nunca'), '- 0', 'never launched: nothing in the current month');

-- Paused, and with no day.
select pg_temp.cost('Pausada', 2, false);
select pg_temp.pay('Pausada', pg_temp.day(1), 1000);
select pg_temp.pay('Pausada', public.finance_today(), 1000);
select pg_temp.cost('Do cartão');
select is(pg_temp.months('Pausada'), '1/1/1000.00', 'a paused one is in the rows');
select results_eq(
  $$ select name from public.recurring_overview() $$,
  array['Antiga', 'Falhou', 'Nova conta', 'Parou', 'Estreia', 'Duas', '  Luz da CASA ', 'Nunca', 'Sempre', 'Do cartão', 'Pausada'],
  'the active ones first, by day, those with no day after them, then the paused');

-- What each row says of itself.
select results_eq(
  $$ select category, category_id, due_day, amount_kind, payment_method, is_active from public.recurring_overview() where name = 'Sempre' $$,
  $$ values ('Teste Um', '00000000-0000-0000-0000-0000000000c1'::uuid, 20, 'fixed', 'pix', true) $$, 'the row says what the cost is');

-- Together: 106.50 + 10 + 33.34 + 60 + 23 + 85, the paused one out.
select is((select active from public.recurring_totals()), 10, 'totals: how many are active');
select is((select monthly_average from public.recurring_totals()), 317.84, 'totals: the averages of the active ones');
select is((select paid_this_month from public.recurring_totals()), 1, 'totals: how many have something in the current month');
select is((select this_month from public.recurring_totals()), 42.50, 'totals: what the current month adds up to');
select is((select monthly_average from public.recurring_totals(1)), 101 + 10 + 25.01 + 60 + 23 + 80, 'totals: p_months goes on to the averages');
select is(
  (select monthly_average from public.recurring_totals()), (select sum(average) from public.recurring_overview() where is_active),
  'totals: the sum of what the rows say');

-- The other member sees the same.
select pg_temp.sign_in('b2');
select is((select count(*)::integer from public.recurring_overview()), 11, 'the other member: every row');
select is((select monthly_average from public.recurring_totals()), 317.84, 'the other member: the same total');

-- Pausing and bringing back.
update public.recurring_costs set is_active = false where name = 'Estreia';
select results_eq($$ select active, paid_this_month, this_month from public.recurring_totals() $$, $$ values (9, 0, 0::numeric) $$, 'paused: out of the totals');
update public.recurring_costs set is_active = true where name = 'Estreia';
select results_eq($$ select active, paid_this_month, this_month from public.recurring_totals() $$, $$ values (10, 1, 42.50) $$, 'brought back: in them again');

-- Deleting one leaves its transactions.
delete from public.recurring_costs where name = 'Sempre';
select is((select count(*)::integer from public.transactions where description = 'Sempre'), 14, 'deleted: its transactions stay');

-- An account that is not a member.
select pg_temp.sign_in('dead');
select is_empty($$ select * from public.recurring_overview() $$, 'not a member: no row');
select results_eq($$ select active, monthly_average, paid_this_month, this_month from public.recurring_totals() $$, $$ values (0, 0::numeric, 0, 0::numeric) $$, 'not a member: nothing in the totals');
select throws_ok($$ insert into public.recurring_costs (name, category_id, payment_method) values ('Intrusa', '00000000-0000-0000-0000-0000000000c1', 'pix') $$, '42501', null, 'not a member: saves nothing');

-- Nobody signed in.
reset role;
select ok(not has_function_privilege('anon', 'public.recurring_overview(integer)', 'execute'), 'anon: not the rows');
select ok(not has_function_privilege('anon', 'public.recurring_totals(integer)', 'execute'), 'anon: not the totals');
set local role anon;
select throws_ok($$ select * from public.recurring_overview() $$, '42501', null, 'anon: refused');

select * from finish();
rollback;
