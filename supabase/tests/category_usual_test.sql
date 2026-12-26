-- What is usual for each category (migration 20261226185301_phase49_category_usual.sql), on invented rows, with a day of the check's own.
-- Run against the local stack: npx supabase test db
begin;
select plan(47);
create or replace function public.finance_today() returns date language sql stable set search_path = '' as $$ select date '2031-05-17' $$;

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
  ('00000000-0000-0000-0000-000000000004', 'expense', 'Teste Nada'),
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
-- The row of one category in a month, and the names of all of them, in their order.
create function pg_temp.of(cat integer, m date default '2031-05-01') returns jsonb language sql as $$
  select x from jsonb_array_elements(public.category_usual(m) -> 'rows') x where (x ->> 'category_id')::uuid = pg_temp.id(cat)
$$;
create function pg_temp.usual(cat integer default 1, m date default '2031-05-01') returns numeric language sql as $$ select (pg_temp.of(cat, m) ->> 'usual')::numeric $$;
create function pg_temp.names(m date default '2031-05-01') returns text language sql as $$
  select coalesce(string_agg(x ->> 'category', ' | ' order by i), '-') from jsonb_array_elements(public.category_usual(m) -> 'rows') with ordinality u(x, i)
$$;

-- 0. Who may run it.
select ok(has_function_privilege('authenticated', 'public.category_usual(date)', 'execute'), 'a signed-in account may run it');
select ok(not has_function_privilege('anon', 'public.category_usual(date)', 'execute'), 'anon may not');
select ok((select not p.prosecdef and p.provolatile = 's' from pg_proc p where p.oid = 'public.category_usual(date)'::regprocedure), 'it reads as who calls it, and writes nothing');
set local role anon;
select throws_ok($$select public.category_usual('2031-05-01')$$, '42501', null, 'anon is refused');
reset role;
set local role authenticated;
select pg_temp.sign_in('dead');
select throws_ok($$select public.category_usual('2031-05-01')$$, '42501', 'not a member of this household', 'an account that is not a member is refused');
select pg_temp.sign_in('a1');
select throws_ok($$select public.category_usual(null)$$, '22023', 'which month', 'no month: refused');

-- 1. Nothing at all.
select pg_temp.until('2031-04-30');
select is(public.category_usual('2031-03-20'), '{"month": "2031-03-01", "state": "past", "usual_months": [], "rows": []}'::jsonb, 'a past month with nothing, by any day of it');
select is(public.category_usual('2031-05-31'), '{"month": "2031-05-01", "state": "current", "usual_months": [], "rows": []}'::jsonb, 'the current month with nothing');
select is(public.category_usual('2031-06-01'), '{"month": "2031-06-01", "state": "ahead", "usual_months": [], "rows": []}'::jsonb, 'a month to come with nothing');

-- 2. The median, by how many settled months there are.
select pg_temp.spent('2031-04-10', 300), pg_temp.spent('2031-03-10', 100), pg_temp.spent('2031-05-02', 50);
select is(public.category_usual('2031-05-01') -> 'usual_months', '["2031-03", "2031-04"]'::jsonb, 'two settled months, and the current one is none');
select is(pg_temp.of(1), jsonb_build_object('category_id', pg_temp.id(1), 'category', 'Teste Mercado', 'spent', 50, 'to_come', 0, 'usual', null, 'over_usual', null), 'with two there is no usual, nor how much over it: every key');
select pg_temp.spent('2031-02-10', 200.01);
select is(pg_temp.usual(), 200.01, 'three: the one in the middle');
select pg_temp.spent('2030-12-10', 1000);
select is(pg_temp.usual(), 200.01, 'five, one of them with nothing, which counts as zero: 0, 100, 200.01, 300, 1000');
select pg_temp.spent('2030-11-10', 250.02);
select is(pg_temp.usual(), 225.02, 'six: the mean of the two in the middle, to the cent (200.01 and 250.02)');
select is(jsonb_array_length(public.category_usual('2031-05-01') -> 'usual_months'), 6, 'which are six');
select pg_temp.spent('2030-10-10', 9999), pg_temp.spent('2030-09-10', 9999);
select is(pg_temp.usual(), 225.02, 'and never a seventh');
select pg_temp.spent('2031-04-20', 5, 2), pg_temp.spent('2031-05-03', 7, 2);
select is(pg_temp.of(2), jsonb_build_object('category_id', pg_temp.id(2), 'category', 'Teste Lazer', 'spent', 7, 'to_come', 0, 'usual', 0, 'over_usual', 7), 'a category that began in the last of them: its usual is zero, which is not none');
select is(pg_temp.usual(1, '2030-10-01'), 225.02, 'another month is read against the same usual');
select is(pg_temp.usual(1, '2031-08-01'), 225.02, 'and so is one to come');
select pg_temp.until('2031-02-28');
select is(public.category_usual('2031-05-01') -> 'usual_months', '["2030-09", "2030-10", "2030-11", "2030-12", "2031-01", "2031-02"]'::jsonb, 'records complete until February: no later month is settled');
select pg_temp.until('2031-12-31');
select is(public.category_usual('2031-05-01') -> 'usual_months' ->> 5, '2031-04', 'complete until December: the current month still is not');
select pg_temp.until('2031-04-30');
select pg_temp.clear();

-- 3. The day of today, and what is over the usual.
select pg_temp.spent(d, 100) from (values ('2031-02-05'::date), ('2031-03-05'), ('2031-04-05')) x (d);
select pg_temp.spent('2031-05-17', 60);
select is(pg_temp.of(1) - 'category_id' - 'category', '{"spent": 60, "to_come": 0, "usual": 100, "over_usual": -40}'::jsonb, 'today counts as spent; under the usual it is negative');
select pg_temp.spent('2031-05-18', 40);
select is(pg_temp.of(1) - 'category_id' - 'category', '{"spent": 60, "to_come": 40, "usual": 100, "over_usual": 0}'::jsonb, 'tomorrow is still to come, and both together are equal to it');
select pg_temp.spent('2031-05-31', 0.01);
select is((pg_temp.of(1) ->> 'over_usual')::numeric, 0.01, 'the last day of the month: a cent over it');
select pg_temp.spent('2031-06-01', 500);
select is((pg_temp.of(1) ->> 'over_usual')::numeric, 0.01, 'the first day of the next is not of the month');
select is(pg_temp.of(1, '2031-06-01') - 'category_id' - 'category', '{"spent": 0, "to_come": 500, "usual": 100, "over_usual": 400}'::jsonb, 'a month to come: all of it to come');
select pg_temp.spent('2031-04-30', 33.35);
select is(pg_temp.of(1, '2031-04-01') - 'category_id' - 'category', '{"spent": 133.35, "to_come": 0, "usual": 100, "over_usual": 33.35}'::jsonb, 'a month that is over');
select pg_temp.clear();

-- 4. Which are listed, and in which order.
select pg_temp.spent(d, 100, c) from (values ('2031-02-05'::date), ('2031-03-05'), ('2031-04-05')) x (d), (values (1), (3)) y (c);
select is(pg_temp.names(), 'Teste Casa | Teste Mercado', 'a usual and nothing in the month: listed, by name when they have the same');
select is(pg_temp.of(3) - 'category_id' - 'category', '{"spent": 0, "to_come": 0, "usual": 100, "over_usual": -100}'::jsonb, 'with zeros, and all of the usual under it');
select is(pg_temp.of(4), null, 'neither: not listed');
select pg_temp.spent('2031-04-08', 9, 2);
select is(pg_temp.of(2), null, 'a usual of zero and nothing in the month: not listed');
select pg_temp.spent('2031-05-20', 0.02, 2), pg_temp.spent('2031-05-02', 0.01, 1);
select is(pg_temp.names(), 'Teste Lazer | Teste Mercado | Teste Casa', 'the one with the most in the month first, with what is to come');
select pg_temp.came('2031-05-05', 5000);
select is(pg_temp.names(), 'Teste Lazer | Teste Mercado | Teste Casa', 'what came in is no category of expense');
select pg_temp.clear();

-- 5. The months are those of the usual income.
select is(public.category_usual('2031-05-01') -> 'usual_months', public.month_verdict('2031-05-01') -> 'usual_months', 'the months of month_verdict: none');
select pg_temp.came('2031-03-05', 900), pg_temp.spent('2031-04-05', 10);
select is(public.category_usual('2031-05-01') -> 'usual_months', public.month_verdict('2031-05-01') -> 'usual_months', 'two, the first by what came in');
select pg_temp.came('2029-08-05', 900);
select is(public.category_usual('2031-05-01') -> 'usual_months', public.month_verdict('2031-05-01') -> 'usual_months', 'six of many');
select is(public.category_usual('2030-01-01') -> 'usual_months', public.month_verdict('2030-01-01') -> 'usual_months', 'of a month that is over');
select is(public.category_usual('2031-09-01') -> 'usual_months', public.month_verdict('2031-09-01') -> 'usual_months', 'of one to come');
select pg_temp.until('2031-01-31');
select is(public.category_usual('2031-05-01') -> 'usual_months', public.month_verdict('2031-05-01') -> 'usual_months', 'and with the records complete until another month');
select pg_temp.until('2031-04-30');
select pg_temp.clear();

-- 6. Two years of rows: each month adds up to what was spent in it, and each median is that of the rows.
select pg_temp.spent('2030-01-01'::date + n, round((n * 37 % 991) + (n % 100) / 100.0 + 0.01, 2), 1 + n % 4) from generate_series(0, 729, 1) n where n % 5 <> 3;
create function pg_temp.months() returns setof date language sql as $$ select generate_series(date '2030-01-01', '2031-12-01', interval '1 month')::date $$;
select is((select count(*) from pg_temp.months() m
           where (select sum((x ->> 'spent')::numeric + (x ->> 'to_come')::numeric) from jsonb_array_elements(public.category_usual(m) -> 'rows') x)
             is distinct from (select sum(t.amount) from public.transactions t where t.kind = 'expense' and date_trunc('month', t.occurred_on) = m)), 0::bigint, 'every month of the two years adds up to its expenses');
select is((select count(*) from pg_temp.months() m, jsonb_array_elements(public.category_usual(m) -> 'rows') x
           where (x ->> 'spent')::numeric is distinct from coalesce((select sum(t.amount) from public.transactions t where t.category_id = (x ->> 'category_id')::uuid and date_trunc('month', t.occurred_on) = m and t.occurred_on <= '2031-05-17'), 0)), 0::bigint, 'and each category to its own, until today');
select is((select count(*) from generate_series(1, 4) c
           where pg_temp.usual(c) is distinct from (select round(percentile_cont(0.5) within group (order by s.total)::numeric, 2) from (
             select coalesce(sum(t.amount), 0) as total from generate_series(date '2030-11-01', '2031-04-01', interval '1 month') g
             left join public.transactions t on t.category_id = pg_temp.id(c) and date_trunc('month', t.occurred_on) = g group by g) s)), 0::bigint, 'each usual is the median that the database works out by itself');
select is((select count(*) from pg_temp.months() m, jsonb_array_elements(public.category_usual(m) -> 'rows') x
           where (x ->> 'over_usual')::numeric is distinct from (x ->> 'spent')::numeric + (x ->> 'to_come')::numeric - (x ->> 'usual')::numeric), 0::bigint, 'over_usual is always the one less the other');
select is((select count(*) from pg_temp.months() m, lateral (select array_agg((x ->> 'spent')::numeric + (x ->> 'to_come')::numeric order by i) as given,
             array_agg((x ->> 'spent')::numeric + (x ->> 'to_come')::numeric order by (x ->> 'spent')::numeric + (x ->> 'to_come')::numeric desc) as sorted
             from jsonb_array_elements(public.category_usual(m) -> 'rows') with ordinality u(x, i)) o where o.given is distinct from o.sorted), 0::bigint, 'always from the most to the least');
select is((select string_agg(distinct public.category_usual(m) ->> 'state', ' ' order by public.category_usual(m) ->> 'state') from pg_temp.months() m where m <> '2031-05-01'), 'ahead past', 'the states of the others');
select pg_temp.sign_in('b1');
select is(public.category_usual('2031-05-01') ->> 'state', 'current', 'the other member reads it too');
select is(jsonb_array_length(public.category_usual('2031-05-01') -> 'rows'), 4, 'with the same rows');

select * from finish();
rollback;
