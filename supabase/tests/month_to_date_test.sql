-- The current month against the same days of others (migration 20261227005039_phase51_month_to_date.sql), on invented rows, with a day of the check's own.
-- Run against the local stack: npx supabase test db
begin;
select plan(43);
-- The day is what each check says it is.
create function pg_temp.day_is(d date) returns void language plpgsql as $$
begin execute format('create or replace function public.finance_today() returns date language sql stable set search_path = '''' as %L', format('select date %L', d)); end $$;
select pg_temp.day_is('2031-05-17');

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b1', 'Bruno Teste');
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-000000000001', 'expense', 'Teste Mercado'),
  ('00000000-0000-0000-0000-000000000002', 'expense', 'Teste Lazer'),
  ('00000000-0000-0000-0000-000000000009', 'income', 'Teste Entrada');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.spent(on_day date, amount numeric, cat integer default 1) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method) values ('expense', on_day, 'Gasto Teste', amount, pg_temp.id(cat), 'pix')
$$;
create function pg_temp.came(on_day date, amount numeric) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id) values ('income', on_day, 'Entrada Teste', amount, pg_temp.id(9))
$$;
create function pg_temp.until(d date) returns void language sql as $$ update public.finance_settings set records_complete_until = d, updated_by = auth.uid() $$;
create function pg_temp.clear() returns void language sql as $$ delete from public.transactions $$;
-- Another month of the answer, `last_month` or `last_year`: its days, its two sums, and whether it is known.
create function pg_temp.of(which text, m date default public.finance_today()) returns text language sql as $$
  select concat_ws(' ', x ->> 'from', x ->> 'to', (x ->> 'spent')::numeric(12, 2), (x ->> 'received')::numeric(12, 2), x ->> 'known') from (select public.month_to_date(m) -> which as x) a
$$;
create function pg_temp.known() returns text language sql as $$ select (a -> 'last_month' ->> 'known') || ' ' || (a -> 'last_year' ->> 'known') from (select public.month_to_date(public.finance_today()) as a) x $$;
-- The six sums, and the same six as finance_totals has them for the days that the answer names.
create function pg_temp.six() returns text language sql as $$
  select concat_ws(' ', (a ->> 'spent')::numeric(12, 2), (a ->> 'received')::numeric(12, 2), (a -> 'last_month' ->> 'spent')::numeric(12, 2), (a -> 'last_month' ->> 'received')::numeric(12, 2),
    (a -> 'last_year' ->> 'spent')::numeric(12, 2), (a -> 'last_year' ->> 'received')::numeric(12, 2)) from (select public.month_to_date(public.finance_today()) as a) x
$$;
create function pg_temp.total(d1 date, d2 date, k text) returns numeric language sql as $$ select coalesce(sum(t.total), 0)::numeric(12, 2) from public.finance_totals(p_from => d1, p_to => d2, p_kind => k, p_group => 'total') t $$;
create function pg_temp.six_of_totals() returns text language sql as $$
  select string_agg(pg_temp.total(d.a, d.z, k.k)::text, ' ' order by d.i, k.i)
  from (select public.month_to_date(public.finance_today()) as a) x
  cross join lateral (values (1, (x.a ->> 'month')::date, (x.a ->> 'today')::date), (2, (x.a -> 'last_month' ->> 'from')::date, (x.a -> 'last_month' ->> 'to')::date), (3, (x.a -> 'last_year' ->> 'from')::date, (x.a -> 'last_year' ->> 'to')::date)) d(i, a, z)
  cross join (values (1, 'expense'), (2, 'income')) k(i, k)
$$;

-- 0. Who may run it.
select ok(has_function_privilege('authenticated', 'public.month_to_date(date)', 'execute'), 'a signed-in account may run it');
select ok(not has_function_privilege('anon', 'public.month_to_date(date)', 'execute'), 'anon may not');
select ok((select not p.prosecdef and p.provolatile = 's' from pg_proc p where p.oid = 'public.month_to_date(date)'::regprocedure), 'it reads as who calls it, and writes nothing');
set local role anon;
select throws_ok($$select public.month_to_date('2031-05-01')$$, '42501', null, 'anon is refused');
reset role;
set local role authenticated;
select pg_temp.sign_in('dead');
select throws_ok($$select public.month_to_date('2031-05-01')$$, '42501', 'not a member of this household', 'an account that is not a member is refused');
select throws_ok($$select public.month_to_date(null)$$, '42501', 'not a member of this household', 'also with no month');
select pg_temp.sign_in('a1');
select throws_ok($$select public.month_to_date(null)$$, '22023', 'which month', 'no month: refused');

-- 1. Nothing at all.
select pg_temp.until('2031-04-30');
select is(public.month_to_date('2031-05-31'), '{"month": "2031-05-01", "state": "current", "today": "2031-05-17", "day": 17, "spent": 0, "received": 0,
  "last_month": {"from": "2031-04-01", "to": "2031-04-17", "spent": 0, "received": 0, "known": false},
  "last_year": {"from": "2030-05-01", "to": "2030-05-17", "spent": 0, "received": 0, "known": false}}'::jsonb, 'with no transaction: zeros, and neither month is known; by any day of the month');

-- 2. The edges of the days: the last one of each window is counted and the next is not, as is the one before the first.
select pg_temp.spent('2031-05-01', 1), pg_temp.spent('2031-05-17', 20, 2), pg_temp.spent('2031-05-18', 300), pg_temp.spent('2031-05-31', 300), pg_temp.spent('2031-06-01', 300),
  pg_temp.spent('2031-04-01', 2), pg_temp.spent('2031-04-17', 40), pg_temp.spent('2031-04-18', 500), pg_temp.spent('2031-04-30', 500), pg_temp.spent('2031-03-31', 500),
  pg_temp.spent('2030-05-01', 3), pg_temp.spent('2030-05-17', 60, 2), pg_temp.spent('2030-05-18', 700), pg_temp.spent('2030-04-30', 700), pg_temp.spent('2030-06-01', 700);
select pg_temp.came('2031-05-01', 0.1), pg_temp.came('2031-05-17', 0.02), pg_temp.came('2031-05-18', 9), pg_temp.came('2031-04-01', 0.3), pg_temp.came('2031-04-17', 0.04), pg_temp.came('2031-04-18', 9),
  pg_temp.came('2030-05-01', 0.5), pg_temp.came('2030-05-17', 0.06), pg_temp.came('2030-05-18', 9), pg_temp.came('2030-04-30', 9);
select is((public.month_to_date('2031-05-01') ->> 'spent')::numeric, 21::numeric, 'spent: today counted, tomorrow not');
select is((public.month_to_date('2031-05-01') ->> 'received')::numeric, 0.12, 'received: the same');
select is(pg_temp.of('last_month'), '2031-04-01 2031-04-17 42.00 0.34 true', 'the month before: day 17 counted, day 18 not');
select is(pg_temp.of('last_year'), '2030-05-01 2030-05-17 63.00 0.56 true', 'and a year before');
select is(pg_temp.six(), pg_temp.six_of_totals(), 'the six sums are those of finance_totals');
select is(public.month_to_date('2031-05-01'), public.month_to_date('2031-05-31'), 'any day of the month is the month');
select pg_temp.sign_in('b1');
select is(pg_temp.six(), '21.00 0.12 42.00 0.34 63.00 0.56', 'the other member reads the same');
select pg_temp.sign_in('a1');

-- 3. A month that is over, and one to come: its name, its state and the day, and nothing else.
select is(public.month_to_date('2031-04-10'), '{"month": "2031-04-01", "state": "past", "today": "2031-05-17", "day": null, "spent": null, "received": null, "last_month": null, "last_year": null}'::jsonb, 'a month that is over');
select is(public.month_to_date('2031-06-10'), '{"month": "2031-06-01", "state": "ahead", "today": "2031-05-17", "day": null, "spent": null, "received": null, "last_month": null, "last_year": null}'::jsonb, 'a month to come');
select is(public.month_to_date('2030-05-17') ->> 'state', 'past', 'the same month of another year is over');

-- 4. Known: whole inside the records.
select is(pg_temp.known(), 'true true', 'both are');
select pg_temp.until('2031-03-31');
select is(pg_temp.known(), 'false true', 'records complete until the month before that one');
select is(pg_temp.of('last_month'), '2031-04-01 2031-04-17 42.00 0.34 false', 'its sums are still given');
select pg_temp.until('2030-05-31');
select is(pg_temp.known(), 'false true', 'until the end of the month of a year before');
select pg_temp.until('2030-04-30');
select is(pg_temp.known(), 'false false', 'and until the month before that');
select pg_temp.until('2031-05-31');
select is(pg_temp.known(), 'true true', 'records complete past today change nothing');
delete from public.transactions where occurred_on < '2030-05-02';
select is(pg_temp.known(), 'true true', 'the month of the first transaction is known, though it is not of its first day');
delete from public.transactions where occurred_on < '2030-06-01';
select is(pg_temp.known(), 'true false', 'a month before the first transaction is not');
select is(pg_temp.of('last_year'), '2030-05-01 2030-05-17 0.00 0.00 false', 'and has nothing');
delete from public.transactions where occurred_on < '2031-05-01';
select is(pg_temp.known(), 'false false', 'with only the current month, neither is');

-- 5. The length of the months.
reset role;
select pg_temp.clear(), pg_temp.day_is('2031-05-01');
select pg_temp.spent('2031-05-01', 5), pg_temp.spent('2031-05-02', 90), pg_temp.spent('2031-04-01', 6), pg_temp.spent('2031-04-02', 90), pg_temp.spent('2030-05-01', 7), pg_temp.spent('2030-05-02', 90), pg_temp.spent('2030-04-30', 90);
set local role authenticated;
select is((public.month_to_date('2031-05-20') ->> 'day')::integer, 1, 'the first day of a month');
select is(pg_temp.six(), '5.00 0.00 6.00 0.00 7.00 0.00', 'has one day on each side');
select is(pg_temp.of('last_month') || ' | ' || pg_temp.of('last_year'), '2031-04-01 2031-04-01 6.00 0.00 true | 2030-05-01 2030-05-01 7.00 0.00 true', 'which begin and end on day 1');
select is(pg_temp.six(), pg_temp.six_of_totals(), 'as finance_totals has them');

reset role;
select pg_temp.clear(), pg_temp.day_is('2031-05-31');
select pg_temp.spent('2031-05-31', 5), pg_temp.spent('2031-04-30', 6), pg_temp.spent('2030-05-31', 7), pg_temp.spent('2030-05-30', 1), pg_temp.spent('2031-03-31', 90), pg_temp.spent('2031-06-01', 90);
set local role authenticated;
select is(pg_temp.of('last_month'), '2031-04-01 2031-04-30 6.00 0.00 true', 'the 31st against a month of 30: all of it, and nothing of this one');
select is(pg_temp.of('last_year'), '2030-05-01 2030-05-31 8.00 0.00 true', 'and against 31 days of the same month');
select is(pg_temp.six(), pg_temp.six_of_totals(), 'as finance_totals has them');

reset role;
select pg_temp.clear(), pg_temp.until('2032-03-31'), pg_temp.day_is('2032-03-31');
select pg_temp.spent('2032-03-31', 5), pg_temp.spent('2032-03-01', 5), pg_temp.spent('2032-02-29', 6), pg_temp.spent('2032-02-28', 1), pg_temp.spent('2031-03-31', 7), pg_temp.spent('2032-01-31', 90);
set local role authenticated;
select is(pg_temp.of('last_month'), '2032-02-01 2032-02-29 7.00 0.00 true', 'the 31st of March against February of a leap year');
select is(pg_temp.six(), pg_temp.six_of_totals(), 'as finance_totals has them');

reset role;
select pg_temp.clear(), pg_temp.day_is('2031-03-31');
select pg_temp.spent('2031-03-31', 5), pg_temp.spent('2031-02-28', 6), pg_temp.spent('2031-03-01', 1), pg_temp.spent('2030-03-31', 7), pg_temp.spent('2031-01-31', 90);
set local role authenticated;
select is(pg_temp.of('last_month'), '2031-02-01 2031-02-28 6.00 0.00 true', 'and of a common one');
select is(pg_temp.six(), pg_temp.six_of_totals(), 'as finance_totals has them');

reset role;
select pg_temp.clear(), pg_temp.day_is('2032-02-29');
select pg_temp.spent('2032-02-29', 5), pg_temp.spent('2032-01-29', 6), pg_temp.spent('2032-01-30', 90), pg_temp.spent('2031-02-28', 7), pg_temp.spent('2031-03-01', 90);
set local role authenticated;
select is(pg_temp.of('last_month') || ' | ' || pg_temp.of('last_year'), '2032-01-01 2032-01-29 6.00 0.00 true | 2031-02-01 2031-02-28 7.00 0.00 true', 'the 29th of February: 29 days of January, and 28 of February a year before');

reset role;
select pg_temp.clear(), pg_temp.day_is('2032-01-15');
select pg_temp.spent('2032-01-15', 5), pg_temp.spent('2031-12-15', 6), pg_temp.spent('2031-12-16', 90), pg_temp.spent('2031-01-15', 7), pg_temp.spent('2031-01-16', 90);
set local role authenticated;
select is(pg_temp.of('last_month') || ' | ' || pg_temp.of('last_year'), '2031-12-01 2031-12-15 6.00 0.00 true | 2031-01-01 2031-01-15 7.00 0.00 true', 'January against December of the year before');

-- 6. The kinds are never mixed, and money that went back is a sum as any other.
reset role;
select pg_temp.clear(), pg_temp.day_is('2031-05-17');
select pg_temp.came('2031-05-03', 1000), pg_temp.came('2031-04-03', 900), pg_temp.spent('2031-05-04', 100.01), pg_temp.spent('2031-05-04', 0.02, 2), pg_temp.spent('2030-05-04', 33.33);
set local role authenticated;
select is(pg_temp.six(), '100.03 1000.00 0.00 900.00 33.33 0.00', 'expenses and incomes apart, over every category, to the cent');
select is(pg_temp.six(), pg_temp.six_of_totals(), 'as finance_totals has them');

select * from finish();
rollback;
