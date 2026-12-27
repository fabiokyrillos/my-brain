-- A year beside another (migration 20261227160620_phase54_year_analysis.sql), on invented rows, with a day of the check's own.
-- Run against the local stack: npx supabase test db
begin;
select plan(65);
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
  ('00000000-0000-0000-0000-000000000003', 'expense', 'Teste Casa'),
  ('00000000-0000-0000-0000-000000000004', 'expense', 'Teste Saúde'),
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

-- Some keys of an object in one line: '12.50 | 3 | -'.
create function pg_temp.line(a jsonb, variadic keys text[]) returns text language sql as $$
  select string_agg(coalesce(case when jsonb_typeof(a -> k) = 'number' then trim_scale((a ->> k)::numeric)::text else a ->> k end, '-'), ' | ' order by i) from unnest(keys) with ordinality u(k, i)
$$;
-- One month of the answer, by its number.
create function pg_temp.month(y integer, o integer, n integer) returns jsonb language sql as $$ select public.year_analysis(y, o) -> 'months' -> (n - 1) $$;
-- The numbers of the months that are compared, by the mark of each month and by the list.
create function pg_temp.marked(y integer, o integer) returns text language sql as $$
  select string_agg(extract(month from (m ->> 'month')::date)::text, ',' order by m ->> 'month') filter (where (m ->> 'compared')::boolean) from jsonb_array_elements(public.year_analysis(y, o) -> 'months') m
$$;
create function pg_temp.listed(y integer, o integer) returns text language sql as $$ select string_agg(n, ',' order by n::integer) from jsonb_array_elements_text(public.year_analysis(y, o) -> 'compared' -> 'months') n $$;
create function pg_temp.states(y integer, o integer) returns text language sql as $$ select string_agg(m ->> 'state', ' ' order by m ->> 'month') from jsonb_array_elements(public.year_analysis(y, o) -> 'months') m $$;
create function pg_temp.total(d1 date, d2 date, k text) returns numeric language sql as $$ select coalesce(sum(t.total), 0) from public.finance_totals(p_from => d1, p_to => d2, p_kind => k, p_group => 'total') t $$;
create function pg_temp.items(d1 date, d2 date) returns bigint language sql as $$
  select coalesce(sum(t.items), 0) from (values ('expense'), ('income')) k(k) cross join lateral public.finance_totals(p_from => d1, p_to => d2, p_kind => k.k, p_group => 'total') t
$$;
create function pg_temp.last_of(d date) returns date language sql as $$ select (d + interval '1 month - 1 day')::date $$;
-- The months whose eight figures are not those of finance_totals for the same days: none, when all is well.
create function pg_temp.astray(y integer, o integer) returns bigint language sql as $$
  select count(*) from generate_series(1, 12) g
  cross join lateral (select make_date(y, g, 1) as a, make_date(o, g, 1) as b, pg_temp.month(y, o, g) as m) x
  where (x.m ->> 'month')::date is distinct from x.a
    or (x.m ->> 'spent')::numeric is distinct from pg_temp.total(x.a, pg_temp.last_of(x.a), 'expense')
    or (x.m ->> 'received')::numeric is distinct from pg_temp.total(x.a, pg_temp.last_of(x.a), 'income')
    or (x.m ->> 'left')::numeric is distinct from pg_temp.total(x.a, pg_temp.last_of(x.a), 'income') - pg_temp.total(x.a, pg_temp.last_of(x.a), 'expense')
    or (x.m ->> 'items')::bigint is distinct from pg_temp.items(x.a, pg_temp.last_of(x.a))
    or (x.m ->> 'other_spent')::numeric is distinct from pg_temp.total(x.b, pg_temp.last_of(x.b), 'expense')
    or (x.m ->> 'other_received')::numeric is distinct from pg_temp.total(x.b, pg_temp.last_of(x.b), 'income')
    or (x.m ->> 'other_left')::numeric is distinct from pg_temp.total(x.b, pg_temp.last_of(x.b), 'income') - pg_temp.total(x.b, pg_temp.last_of(x.b), 'expense')
    or (x.m ->> 'other_items')::bigint is distinct from pg_temp.items(x.b, pg_temp.last_of(x.b))
$$;
-- so_far, and the same three out of year_review.
create function pg_temp.so_far(y integer, o integer) returns text language sql as $$ select pg_temp.line(public.year_analysis(y, o) -> 'so_far', 'spent', 'received', 'left') $$;
create function pg_temp.reviewed(y integer) returns text language sql as $$
  select concat_ws(' | ', trim_scale(s), trim_scale(r), trim_scale(r - s)) from (select sum(amount) filter (where part = 'spent') as s, sum(amount) filter (where part = 'received') as r from public.year_review(y)) x
$$;
-- The compared months: their sums, and the same out of finance_totals, month by month.
create function pg_temp.compared(y integer, o integer) returns text language sql as $$
  select pg_temp.line(public.year_analysis(y, o) -> 'compared', 'spent', 'received', 'left', 'other_spent', 'other_received', 'other_left', 'left_diff')
$$;
create function pg_temp.summed(y integer, o integer) returns text language sql as $$
  select concat_ws(' | ', trim_scale(s), trim_scale(r), trim_scale(r - s), trim_scale(os), trim_scale(ors), trim_scale(ors - os), trim_scale((r - s) - (ors - os)))
  from (select sum(pg_temp.total(d.a, pg_temp.last_of(d.a), 'expense')) as s, sum(pg_temp.total(d.a, pg_temp.last_of(d.a), 'income')) as r,
               sum(pg_temp.total(d.b, pg_temp.last_of(d.b), 'expense')) as os, sum(pg_temp.total(d.b, pg_temp.last_of(d.b), 'income')) as ors
        from jsonb_array_elements_text(public.year_analysis(y, o) -> 'compared' -> 'months') n cross join lateral (select make_date(y, n::integer, 1) as a, make_date(o, n::integer, 1) as b) d) x
$$;
create function pg_temp.categories(y integer, o integer) returns text language sql as $$
  select string_agg(pg_temp.line(c, 'category', 'before', 'after', 'diff'), ' / ' order by i) from jsonb_array_elements(public.year_analysis(y, o) -> 'categories') with ordinality x(c, i)
$$;
-- Spent in the compared months of both years: by the categories, and by `compared`.
create function pg_temp.by_category(y integer, o integer) returns text language sql as $$
  select concat_ws(' | ', trim_scale(sum((c ->> 'after')::numeric)), trim_scale(sum((c ->> 'before')::numeric)), trim_scale(sum((c ->> 'diff')::numeric))) from jsonb_array_elements(public.year_analysis(y, o) -> 'categories') c
$$;
create function pg_temp.by_month(y integer, o integer) returns text language sql as $$
  select concat_ws(' | ', trim_scale((c ->> 'spent')::numeric), trim_scale((c ->> 'other_spent')::numeric), trim_scale((c ->> 'spent')::numeric - (c ->> 'other_spent')::numeric)) from (select public.year_analysis(y, o) -> 'compared' as c) x
$$;
create function pg_temp.usual(y integer default 2031, o integer default 2030) returns jsonb language sql as $$ select public.year_analysis(y, o) -> 'usual' $$;

-- 0. Who may run it, and with what.
select ok(has_function_privilege('authenticated', 'public.year_analysis(integer, integer)', 'execute'), 'a signed-in account may run it');
select ok(not has_function_privilege('anon', 'public.year_analysis(integer, integer)', 'execute'), 'anon may not');
select ok((select not p.prosecdef and p.provolatile = 's' from pg_proc p where p.oid = 'public.year_analysis(integer, integer)'::regprocedure), 'it reads as who calls it, and writes nothing');
set local role anon;
select throws_ok($$select public.year_analysis(2031, 2030)$$, '42501', null, 'anon is refused');
reset role;
set local role authenticated;
select pg_temp.sign_in('dead');
select throws_ok($$select public.year_analysis(2031, 2030)$$, '42501', 'not a member of this household', 'an account that is not a member is refused');
select pg_temp.sign_in('a1');
select throws_ok($$select public.year_analysis(2031, 2031)$$, '22023', 'two different years', 'the same year twice: refused');
select throws_ok($$select public.year_analysis(null, 2030)$$, '22023', 'two different years', 'no year: refused');
select throws_ok($$select public.year_analysis(2031, null)$$, '22023', 'two different years', 'no other year: refused');
select throws_ok($$select public.year_analysis(1899, 2030)$$, '22023', 'two different years', 'a year too early: refused');
select throws_ok($$select public.year_analysis(2031, 2200)$$, '22023', 'two different years', 'another too late: refused');
select pg_temp.until('2031-04-30');

-- 1. Nothing at all.
select is(pg_temp.line(public.year_analysis(2031, 2030), 'year', 'other', 'today', 'compared', 'categories', 'usual'), '2031 | 2030 | 2031-05-17 | - | [] | -', 'no transaction: nothing compared, no category, nothing usual');
select is(pg_temp.so_far(2031, 2030), '0 | 0 | 0', 'no transaction: three zeros');
select is(jsonb_array_length(public.year_analysis(2031, 2030) -> 'months'), 12, 'no transaction: twelve months all the same');
select is(pg_temp.astray(2031, 2030), 0::bigint, 'no transaction: each month is nothing, as in finance_totals');

-- 2. 2031 beside 2030. January and March are known in both years; February has nothing in 2031, April nothing in 2030;
--    May is under way; June and after are still to come, though June has something launched already. 2029 is another year.
select pg_temp.spent('2031-01-01', 100.10), pg_temp.spent('2031-01-31', 200.20, 2), pg_temp.came('2031-01-05', 1000.01),
       pg_temp.spent('2031-03-03', 50.05), pg_temp.spent('2031-03-31', 70.07, 3), pg_temp.came('2031-03-31', 900.09),
       pg_temp.spent('2031-04-10', 33.33), pg_temp.came('2031-04-11', 800.00),
       pg_temp.spent('2031-05-17', 44.44), pg_temp.came('2031-05-02', 700.70), pg_temp.spent('2031-05-18', 5000.00), pg_temp.spent('2031-06-10', 6000.00),
       pg_temp.spent('2030-01-15', 300.30), pg_temp.came('2030-01-31', 950.95), pg_temp.spent('2030-02-15', 11.11), pg_temp.came('2030-02-16', 22.22),
       pg_temp.spent('2030-03-01', 20.02), pg_temp.spent('2030-03-15', 90.09, 4), pg_temp.came('2030-03-31', 880.88),
       pg_temp.spent('2030-05-01', 10.10), pg_temp.spent('2030-05-30', 20.20), pg_temp.spent('2030-06-01', 30.30), pg_temp.came('2030-12-31', 5.05), pg_temp.spent('2029-12-31', 9999.00);
select is(pg_temp.so_far(2031, 2030), '498.19 | 3400.8 | 2902.61', 'so far: until today, and nothing after');
select is(pg_temp.so_far(2031, 2030), pg_temp.reviewed(2031), 'so far: that of year_review');
select is(pg_temp.so_far(2030, 2031), pg_temp.reviewed(2030), 'so far, of a year that is over: that of year_review');
select is(pg_temp.astray(2031, 2030), 0::bigint, 'each month of both years: that of finance_totals');
select is(pg_temp.line(pg_temp.month(2031, 2030, 1), 'month', 'spent', 'received', 'left', 'items', 'other_spent', 'other_received', 'other_left', 'other_items'),
  '2031-01-01 | 300.3 | 1000.01 | 699.71 | 3 | 300.3 | 950.95 | 650.65 | 2', 'January: the first and the last day are in');
select is(pg_temp.line(pg_temp.month(2031, 2030, 5), 'spent', 'received', 'items', 'other_spent', 'other_items'), '44.44 | 700.7 | 2 | 30.3 | 2', 'May: until today in this year, whole in the other');
select is(pg_temp.line(pg_temp.month(2031, 2030, 6), 'spent', 'received', 'left', 'items', 'other_spent'), '0 | 0 | 0 | 0 | 30.3', 'June: what is launched ahead is not in, and the other year has it');
select is(pg_temp.states(2031, 2030), 'past past past past current ahead ahead ahead ahead ahead ahead ahead', 'the state of each month of the year under way');
select is(pg_temp.states(2030, 2031), 'past past past past past past past past past past past past', 'of a year that is over: all of them');
select is(pg_temp.states(2032, 2031), 'ahead ahead ahead ahead ahead ahead ahead ahead ahead ahead ahead ahead', 'of a year to come: none is over');

-- 3. Which months are compared, and why another is not.
select is(pg_temp.marked(2031, 2030), '1,3', 'compared: January and March, not in a row');
select is(pg_temp.listed(2031, 2030), '1,3', 'and the list says the same');
select is(pg_temp.month(2031, 2030, 2) ->> 'compared', 'false', 'February: nothing in this year');
select is(pg_temp.month(2031, 2030, 4) ->> 'compared', 'false', 'April: nothing in the other year');
select is(pg_temp.month(2031, 2030, 5) ->> 'compared', 'false', 'May: not over');
select is(pg_temp.compared(2031, 2030), '420.42 | 1900.1 | 1479.68 | 410.41 | 1831.83 | 1421.42 | 58.26', 'the sums are of those two months alone');
select is(pg_temp.compared(2031, 2030), pg_temp.summed(2031, 2030), 'and those of finance_totals');
select is(pg_temp.compared(2030, 2031), '410.41 | 1831.83 | 1421.42 | 420.42 | 1900.1 | 1479.68 | -58.26', 'the other way round: the same months, and the difference turned');
select is(pg_temp.marked(2030, 2031), '1,3', 'the other way round: the same months');
select pg_temp.until('2031-02-28');
select is(pg_temp.marked(2031, 2030), '1', 'March: over, with records in both, but after the day until which the records are complete');
select is(pg_temp.marked(2030, 2031), '1', 'the same with that month in the other year');
select is(pg_temp.compared(2031, 2030), pg_temp.summed(2031, 2030), 'one month alone: its own sums');
select pg_temp.until('2031-03-31');
select is(pg_temp.marked(2031, 2030), '1,3', 'March again, once that day is its last');
select pg_temp.until('2029-12-31');
select is(pg_temp.line(public.year_analysis(2031, 2030), 'compared', 'categories'), '- | []', 'no month compared: null, and no category');
select pg_temp.until('2031-12-31');
select is(pg_temp.marked(2031, 2030), '1,3', 'records complete until a day to come: a month under way is still not over');
reset role; select pg_temp.day_is('2031-05-31'); set local role authenticated;
select is(pg_temp.marked(2031, 2030), '1,3', 'the last day of May: May is not over');
select is(pg_temp.month(2031, 2030, 5) ->> 'state', 'current', 'and is the current one');
select is(pg_temp.marked(2030, 2031), '1,3', 'nor is it when it is of the other year');
reset role; select pg_temp.day_is('2031-06-01'); set local role authenticated;
select is(pg_temp.marked(2031, 2030), '1,3,5', 'the day after: it is');
select is(pg_temp.month(2031, 2030, 5) ->> 'state', 'past', 'and is past');
reset role; select pg_temp.day_is('2031-05-17'); set local role authenticated;
select pg_temp.until('2031-04-30');
select pg_temp.spent('2031-02-10', 1.01);
select is(pg_temp.marked(2031, 2030), '1,2,3', 'with something in February: three in a row');
select is(pg_temp.compared(2031, 2030), pg_temp.summed(2031, 2030), 'in a row: the sums of finance_totals');

-- 4. The categories of the compared months.
select is(pg_temp.categories(2031, 2030), 'Teste Lazer | 0 | 200.2 | 200.2 / Teste Casa | 0 | 70.07 | 70.07 / Teste Saúde | 90.09 | 0 | -90.09 / Teste Mercado | 331.43 | 151.16 | -180.27',
  'from the largest rise to the largest fall; with something in one year only, too');
select is(pg_temp.by_category(2031, 2030), pg_temp.by_month(2031, 2030), 'their sums are those of the compared months');
select is(pg_temp.by_category(2030, 2031), pg_temp.by_month(2030, 2031), 'and the other way round');
select is((public.year_analysis(2031, 2030) -> 'categories' -> 0 ->> 'category_id')::uuid, pg_temp.id(2), 'each with its id');
select pg_temp.clear();
select pg_temp.spent('2031-01-01', 10, 3), pg_temp.spent('2031-01-01', 10, 2), pg_temp.spent('2031-01-01', 5, 1), pg_temp.spent('2030-01-01', 5, 1), pg_temp.spent('2030-04-01', 77, 4), pg_temp.came('2031-01-01', 8), pg_temp.came('2030-01-01', 9);
select is(pg_temp.categories(2031, 2030), 'Teste Casa | 0 | 10 | 10 / Teste Lazer | 0 | 10 | 10 / Teste Mercado | 5 | 5 | 0', 'a tie goes by the name; the same in both years is there; a month not compared and an income are not');

-- 5. A year with nothing, and the other after or before it.
select is(pg_temp.so_far(2028, 2030), '0 | 0 | 0', 'a year with nothing: zeros');
select is(pg_temp.line(public.year_analysis(2028, 2030), 'compared', 'categories'), '- | []', 'and nothing compared');
select is(pg_temp.astray(2028, 2030), 0::bigint, 'and the months of the other are there');
select is(pg_temp.marked(2030, 2031), pg_temp.marked(2031, 2030), 'the other year after or before: the same months');
select is(pg_temp.astray(2030, 2031), 0::bigint, 'the other year after: each month that of finance_totals');
select is(pg_temp.so_far(2032, 2031), '0 | 0 | 0', 'a year to come: zeros');

-- 6. What is usual: the medians of the last six settled months.
select pg_temp.clear();
select pg_temp.spent('2030-10-05', 9000), pg_temp.came('2030-10-05', 9000),
       pg_temp.spent('2030-11-05', 100.00), pg_temp.came('2030-11-05', 1000.00), pg_temp.spent('2030-12-05', 200.01), pg_temp.came('2030-12-05', 1100.10),
       pg_temp.spent('2031-01-05', 300.04), pg_temp.came('2031-01-05', 1200.21), pg_temp.spent('2031-03-05', 5000.00), pg_temp.came('2031-03-05', 50.00),
       pg_temp.spent('2031-04-05', 250.00), pg_temp.came('2031-04-05', 1300.00), pg_temp.spent('2031-05-05', 8000), pg_temp.came('2031-05-05', 8000);
select is(pg_temp.line(pg_temp.usual(), 'spent', 'received', 'left', 'months'), '225.01 | 1050.05 | 825.04 | ["2030-11", "2030-12", "2031-01", "2031-02", "2031-03", "2031-04"]',
  'six months, February with nothing in it: the median, not the mean; neither October nor May is in');
select is(pg_temp.line(pg_temp.usual(), 'received', 'months'), pg_temp.line(public.month_verdict('2031-05-01'), 'income_usual', 'usual_months'), 'what comes in, and the months: those of month_verdict');
select is((pg_temp.usual() ->> 'spent')::numeric, (select round(percentile_cont(0.5) within group (order by pg_temp.total(g::date, pg_temp.last_of(g::date), 'expense'))::numeric, 2) from generate_series(date '2030-11-01', date '2031-04-01', interval '1 month') g),
  'what is spent: the median of the same months in finance_totals');
select is(pg_temp.usual(2028, 2027), pg_temp.usual(), 'the same for whatever years');
select pg_temp.until('2031-02-28');
select is(pg_temp.line(pg_temp.usual(), 'received', 'months'), pg_temp.line(public.month_verdict('2031-05-01'), 'income_usual', 'usual_months'), 'records complete until February: five months, and still those of month_verdict');
select pg_temp.until('2030-12-31');
select is(pg_temp.line(pg_temp.usual(), 'spent', 'received', 'months'), '200.01 | 1100.1 | ["2030-10", "2030-11", "2030-12"]', 'three settled months are enough');
select pg_temp.until('2030-11-30');
select is(jsonb_typeof(pg_temp.usual()), 'null', 'two are not: null');
select is(jsonb_typeof(public.month_verdict('2031-05-01') -> 'income_usual'), 'null', 'as in month_verdict');

select * from finish();
rollback;
