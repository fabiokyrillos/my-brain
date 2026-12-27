-- The total of each day of a list (migration 20261227131205_phase53_finance_days.sql), on invented rows, with a day of the check's own.
-- Run against the local stack: npx supabase test db
begin;
select plan(56);
create or replace function public.finance_today() returns date language sql stable set search_path = '' as $$ select date '2031-05-17' $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b1', 'Bruno Teste');
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Teste Um'),
  ('00000000-0000-0000-0000-0000000000c2', 'expense', 'Teste Dois'),
  ('00000000-0000-0000-0000-0000000000d1', 'income', 'Teste Entrada'),
  -- One name in both kinds.
  ('00000000-0000-0000-0000-0000000000d2', 'income', 'Teste Um');
insert into public.subcategories (id, category_id, name) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'Teste Parte');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;

set local role authenticated;
select pg_temp.sign_in('a1');
insert into public.transactions (kind, occurred_on, description, amount, category_id, subcategory_id, payment_method, counterparty) values
  ('expense', '2030-12-31', 'Feira Azul', 4.40, '00000000-0000-0000-0000-0000000000c1', null, 'pix', null),
  ('expense', '2031-05-01', 'Feira Azul', 10.10, '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'pix', null),
  ('expense', '2031-05-01', 'Feira Azul Clara', 20.20, '00000000-0000-0000-0000-0000000000c1', null, 'credit_card', null),
  -- A day with both kinds.
  ('expense', '2031-05-05', 'Livro', 0.10, '00000000-0000-0000-0000-0000000000c2', null, 'cash', null),
  ('expense', '2031-05-05', 'Livro', 0.20, '00000000-0000-0000-0000-0000000000c2', null, 'cash', null),
  ('income', '2031-05-05', 'Aula', 1000.00, '00000000-0000-0000-0000-0000000000d1', null, 'pix', ' Rio '),
  ('income', '2031-05-05', 'Aula', 200.50, '00000000-0000-0000-0000-0000000000d1', null, null, null),
  -- Only received.
  ('income', '2031-05-09', 'Venda azul', 70.00, '00000000-0000-0000-0000-0000000000d2', null, 'pix', 'rio'),
  -- What came back is less spent, and may leave a day at zero.
  ('expense', '2031-05-10', 'Livro', 30.00, '00000000-0000-0000-0000-0000000000c2', null, 'credit_card', null),
  ('expense', '2031-05-10', 'Livro devolvido', -30.00, '00000000-0000-0000-0000-0000000000c2', null, 'credit_card', null),
  -- Today, and what is to come.
  ('expense', '2031-05-17', 'Pão 100%', 7.00, '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'cash', null),
  ('expense', '2031-05-18', 'Curso', 90.00, '00000000-0000-0000-0000-0000000000c2', null, 'credit_card', null),
  ('income', '2031-05-31', 'Aula', 55.00, '00000000-0000-0000-0000-0000000000d1', null, 'pix', 'Rio');

-- The days that the function gives, in its order: "2031-05-05 0.30 1200.50 4".
create function pg_temp.days(first date default '2031-05-01', last date default '2031-05-31', kind text default null, category text default null, method text default null, query text default null, future boolean default false, who text default null, what text default null, sub text default null) returns text
language sql as $$
  select coalesce(string_agg(concat_ws(' ', d.day, d.spent::numeric(12, 2), d.received::numeric(12, 2), d.items), ', ' order by d.n), '')
  from public.finance_days(first, last, kind, category, method, query, future, who, what, sub) with ordinality as d (day, spent, received, items, n)
$$;
-- The sums of the days, and the same of finance_totals with the same arguments: what was spent, what was received, and how many.
create function pg_temp.agrees(first date default '2031-05-01', last date default '2031-05-31', kind text default null, category text default null, method text default null, query text default null, future boolean default false, who text default null, what text default null, sub text default null) returns boolean
language sql as $$
  with d as (select coalesce(sum(x.spent), 0) as spent, coalesce(sum(x.received), 0) as received, coalesce(sum(x.items), 0) as items from public.finance_days(first, last, kind, category, method, query, future, who, what, sub) x),
  t as (
    select coalesce(sum(x.total) filter (where k.k = 'expense'), 0) as spent, coalesce(sum(x.total) filter (where k.k = 'income'), 0) as received, coalesce(sum(x.items), 0) as items
    from (values ('expense'), ('income')) k(k)
    cross join lateral public.finance_totals(p_from => first, p_to => last, p_kind => k.k, p_group => 'total', p_category => category, p_method => method, p_query => query, p_include_future => future, p_counterparty => who, p_description => what, p_subcategory => sub) x
    where kind is null or k.k = kind
  )
  select (d.spent, d.received, d.items) = (t.spent, t.received, t.items) from d, t
$$;
-- And each day by itself is what finance_list lists of it.
create function pg_temp.listed(first date default '2031-05-01', last date default '2031-05-31', kind text default null, category text default null, method text default null, query text default null, future boolean default false, who text default null, what text default null, sub text default null) returns text
language sql as $$
  select coalesce(string_agg(concat_ws(' ', x.day, x.spent, x.received, x.items), ', ' order by x.day desc), '')
  from (
    select l.occurred_on as day, coalesce(sum(l.amount) filter (where l.kind = 'expense'), 0)::numeric(12, 2) as spent, coalesce(sum(l.amount) filter (where l.kind = 'income'), 0)::numeric(12, 2) as received, count(*) as items
    from public.finance_list(first, last, kind, category, method, query, future, 100, who, what, sub) l group by 1
  ) x
$$;

-- 0. Who may run it.
select ok(has_function_privilege('authenticated', 'public.finance_days(date, date, text, text, text, text, boolean, text, text, text)', 'execute'), 'a signed-in account may run it');
select ok(not has_function_privilege('anon', 'public.finance_days(date, date, text, text, text, text, boolean, text, text, text)', 'execute'), 'anon may not');
select ok((select not p.prosecdef and p.provolatile = 's' from pg_proc p where p.oid = 'public.finance_days(date, date, text, text, text, text, boolean, text, text, text)'::regprocedure), 'it reads as who calls it, and writes nothing');

-- 1. A month with no filter: its days that have something, the newest first, until today.
select is(pg_temp.days(), '2031-05-17 7.00 0.00 1, 2031-05-10 0.00 0.00 2, 2031-05-09 0.00 70.00 1, 2031-05-05 0.30 1200.50 4, 2031-05-01 30.30 0.00 2', 'the days, the newest first; a day with both kinds; one at zero that has something; none of a day with nothing');
select is(pg_temp.days(), pg_temp.listed(), 'each day is what finance_list lists of it');
select ok(pg_temp.agrees(), 'and their sums are those of finance_totals');
select is((select count(*) from public.finance_days('2031-05-02', '2031-05-04')), 0::bigint, 'days with nothing: no row');
select is(pg_temp.days('2031-05-05', '2031-05-09'), '2031-05-09 0.00 70.00 1, 2031-05-05 0.30 1200.50 4', 'the first and the last day are counted');
select is(pg_temp.days('2031-05-05', '2031-05-05'), '2031-05-05 0.30 1200.50 4', 'a day alone');
select is(pg_temp.days(null, null), '2031-05-17 7.00 0.00 1, 2031-05-10 0.00 0.00 2, 2031-05-09 0.00 70.00 1, 2031-05-05 0.30 1200.50 4, 2031-05-01 30.30 0.00 2, 2030-12-31 4.40 0.00 1', 'with no dates: every day until today, of another year too');
select ok(pg_temp.agrees(null, null), 'as finance_totals has them');

-- 2. What is after today.
select is(pg_temp.days('2031-05-18', '2031-05-31'), '', 'after today: nothing, unless it is asked for');
select is(pg_temp.days('2031-05-18', '2031-05-31', future => true), '2031-05-31 0.00 55.00 1, 2031-05-18 90.00 0.00 1', 'asked for: the days to come');
select is(pg_temp.days(future => true), '2031-05-31 0.00 55.00 1, 2031-05-18 90.00 0.00 1, ' || pg_temp.days(), 'and the whole month, with them first');
select is(pg_temp.days(future => true), pg_temp.listed(future => true), 'as finance_list lists them');
select ok(pg_temp.agrees(future => true), 'as finance_totals has them');

-- 3. Each filter alone.
select is(pg_temp.days(kind => 'expense'), '2031-05-17 7.00 0.00 1, 2031-05-10 0.00 0.00 2, 2031-05-05 0.30 0.00 2, 2031-05-01 30.30 0.00 2', 'only what was spent');
select ok(pg_temp.agrees(kind => 'expense'), 'as finance_totals');
select is(pg_temp.days(kind => 'income'), '2031-05-09 0.00 70.00 1, 2031-05-05 0.00 1200.50 2', 'only what was received');
select ok(pg_temp.agrees(kind => 'income'), 'as finance_totals');
select is(pg_temp.days(category => 'teste um'), '2031-05-17 7.00 0.00 1, 2031-05-09 0.00 70.00 1, 2031-05-01 30.30 0.00 2', 'a category, whatever its capitals, of both kinds');
select ok(pg_temp.agrees(category => 'teste um'), 'as finance_totals');
select is(pg_temp.days(method => 'pix'), '2031-05-09 0.00 70.00 1, 2031-05-05 0.00 1000.00 1, 2031-05-01 10.10 0.00 1', 'a way of paying');
select ok(pg_temp.agrees(method => 'pix'), 'as finance_totals');
select is(pg_temp.days(query => 'azul'), '2031-05-09 0.00 70.00 1, 2031-05-01 30.30 0.00 2', 'a search in the description');
select ok(pg_temp.agrees(query => 'azul'), 'as finance_totals');
select is(pg_temp.days(query => 'RIO'), '2031-05-09 0.00 70.00 1, 2031-05-05 0.00 1000.00 1', 'and in who paid');
select ok(pg_temp.agrees(query => 'RIO'), 'as finance_totals');
select is(pg_temp.days(query => '100\%'), '2031-05-17 7.00 0.00 1', 'a percent sign, written as the app writes it, is itself');
select is(pg_temp.days(query => 'nada disso'), '', 'a search that finds nothing: no day');
select is(pg_temp.days(who => 'RIO'), '2031-05-09 0.00 70.00 1, 2031-05-05 0.00 1000.00 1', 'who paid, whatever the capitals and the spaces around');
select ok(pg_temp.agrees(who => 'RIO'), 'as finance_totals');
select is(pg_temp.days(kind => 'income', who => ''), '2031-05-05 0.00 200.50 1', 'the incomes with no payer');
select ok(pg_temp.agrees(kind => 'income', who => ''), 'as finance_totals');
select is(pg_temp.days(what => 'Feira Azul'), '2031-05-01 10.10 0.00 1', 'a description, exact');
select ok(pg_temp.agrees(what => 'Feira Azul'), 'as finance_totals');
select is(pg_temp.days(what => 'feira azul'), '', 'its capitals too');
select is(pg_temp.days(sub => ' TESTE parte '), '2031-05-17 7.00 0.00 1, 2031-05-01 10.10 0.00 1', 'a subcategory');
select ok(pg_temp.agrees(sub => ' TESTE parte '), 'as finance_totals');
select is(pg_temp.days(kind => 'expense', category => 'Teste Um', sub => ''), '2031-05-01 20.20 0.00 1', 'what has no subcategory');
select ok(pg_temp.agrees(kind => 'expense', category => 'Teste Um', sub => ''), 'as finance_totals');

-- 4. Several together.
select is(pg_temp.days(kind => 'expense', category => 'Teste Um', method => 'pix', query => 'feira', sub => 'Teste Parte'), '2031-05-01 10.10 0.00 1', 'five filters at once');
select ok(pg_temp.agrees(kind => 'expense', category => 'Teste Um', method => 'pix', query => 'feira', sub => 'Teste Parte'), 'as finance_totals');
select is(pg_temp.days(kind => 'income', method => 'pix', who => 'rio', what => 'Aula', future => true), '2031-05-31 0.00 55.00 1, 2031-05-05 0.00 1000.00 1', 'and of the incomes, with what is to come');
select ok(pg_temp.agrees(kind => 'income', method => 'pix', who => 'rio', what => 'Aula', future => true), 'as finance_totals');
select is(pg_temp.days(category => 'Teste Dois', method => 'credit_card', future => true), pg_temp.listed(category => 'Teste Dois', method => 'credit_card', future => true), 'as finance_list lists them');
select is(pg_temp.days(kind => 'income', category => 'Teste Dois'), '', 'filters that let nothing through: no day');
select ok(pg_temp.agrees(kind => 'income', category => 'Teste Dois'), 'and finance_totals has nothing either');

-- 5. Who reads.
select pg_temp.sign_in('b1');
select is(pg_temp.days('2031-05-05', '2031-05-05'), '2031-05-05 0.30 1200.50 4', 'the other member reads the same');
select pg_temp.sign_in('dead');
select is(pg_temp.days(null, null, future => true), '', 'an account of no member of the household sees no row of it');
reset role;
set local role anon;
select throws_ok($$select * from public.finance_days('2031-05-01', '2031-05-31')$$, '42501', null, 'anon is refused');
reset role;

-- 6. More days than a page of the list has rows: none is left out.
set local role authenticated;
select pg_temp.sign_in('a1');
insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method)
select 'expense', date '2029-01-01' + n, 'Muitos', 1.01, '00000000-0000-0000-0000-0000000000c1', 'pix' from generate_series(0, 299) n, generate_series(1, 2);
select is((select count(*) from public.finance_days('2029-01-01', '2029-12-31')), 300::bigint, 'three hundred days');
select is((select array_agg(distinct (spent, items)::text) from public.finance_days('2029-01-01', '2029-12-31')), array['(2.02,2)'], 'each whole');
select ok(pg_temp.agrees('2029-01-01', '2029-12-31'), 'as finance_totals has them');
select ok((select bool_and(day < before) from (select day, lag(day) over () as before from public.finance_days(null, null, p_include_future => true)) x where before is not null), 'always from the newest to the oldest');
select is((select sum(items) from public.finance_days(null, null, p_include_future => true)), (select count(*) from public.transactions)::numeric, 'every transaction is in one day, and in one only');

select * from finish();
rollback;
