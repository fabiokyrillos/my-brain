-- One payer or one description by itself (migration 20261223171111_phase16_explore.sql): the two filters of
-- finance_list and finance_totals, on invented rows. Run against the local stack: npx supabase test db
begin;
select plan(46);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste');
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Teste Um'),
  ('00000000-0000-0000-0000-0000000000d1', 'income', 'Teste Entrada'),
  ('00000000-0000-0000-0000-0000000000d2', 'income', 'Teste Outra');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;

set local role authenticated;
select pg_temp.sign_in('a1');

-- "Rio" is a payer, is inside the name of another ("Rio Claro") and inside a description. Two have no payer, one of them
-- only spaces. One income is still to come.
insert into public.transactions (id, kind, occurred_on, description, amount, category_id, payment_method, counterparty) values
  (pg_temp.id(1), 'income', '2025-01-10', 'Aula', 100.10, '00000000-0000-0000-0000-0000000000d1', 'pix', 'RIO'),
  (pg_temp.id(2), 'income', '2025-02-10', 'Aula', 200.20, '00000000-0000-0000-0000-0000000000d1', null, ' rio '),
  (pg_temp.id(3), 'income', '2025-02-11', 'Oficina', 30.03, '00000000-0000-0000-0000-0000000000d2', 'pix', 'Rio'),
  (pg_temp.id(4), 'income', '2025-03-10', 'Aula', 400.40, '00000000-0000-0000-0000-0000000000d1', 'pix', 'Rio Claro'),
  (pg_temp.id(5), 'income', '2025-03-11', 'Aula no Rio', 50.05, '00000000-0000-0000-0000-0000000000d1', null, 'Mar'),
  (pg_temp.id(6), 'income', '2025-03-12', 'Aula', 6.06, '00000000-0000-0000-0000-0000000000d1', null, null),
  (pg_temp.id(7), 'income', '2025-03-13', 'aula', 7.07, '00000000-0000-0000-0000-0000000000d1', null, '  '),
  (pg_temp.id(8), 'expense', '2025-03-14', 'Aula', 8.08, '00000000-0000-0000-0000-0000000000c1', 'pix', null),
  (pg_temp.id(9), 'expense', '2025-03-15', 'Rio', 9.09, '00000000-0000-0000-0000-0000000000c1', 'cash', null),
  (pg_temp.id(10), 'income', public.finance_today() + 5, 'Aula', 10.10, '00000000-0000-0000-0000-0000000000d1', null, 'Rio');

-- The list: who paid.
create function pg_temp.listed(kind text default null, who text default null, what text default null, query text default null, category text default null, method text default null, future boolean default false, first date default '2025-01-01', last date default '2025-12-31') returns text
language sql as $$
  select coalesce(string_agg(right(l.id::text, 2)::integer::text, ' ' order by l.occurred_on, l.id), '')
  from public.finance_list(first, last, kind, category, method, query, future, 100, p_counterparty => who, p_description => what) l
$$;
select is(pg_temp.listed('income', 'Rio'), '1 2 3', 'list: one payer, whatever the capitals and the spaces of the rows');
select is(pg_temp.listed('income', '  rIO '), '1 2 3', 'list: one payer, whatever the capitals and the spaces of what is asked');
select is(pg_temp.listed('income', 'Rio Claro'), '4', 'list: the longer name that holds it is another payer');
select is(pg_temp.listed('income', 'Ri'), '', 'list: a part of a name is nobody');
select is(pg_temp.listed('income', ''), '6 7', 'list: '''' is the incomes with no payer, only spaces too');
select is(pg_temp.listed('income', '   '), '6 7', 'list: only spaces are ''''');
select is(pg_temp.listed(null, ''), '6 7 8 9', 'list: '''' with no kind has the expenses too, which have no payer');
select is(pg_temp.listed('income', null), '1 2 3 4 5 6 7', 'list: no payer asked for, every income');

-- The list: the description.
select is(pg_temp.listed('income', null, 'Aula'), '1 2 4 6', 'list: a description as it is written, not another in small letters nor a longer one');
select is(pg_temp.listed(null, null, 'Aula'), '1 2 4 6 8', 'list: a description, of both kinds');
select is(pg_temp.listed(null, null, 'Aul'), '', 'list: a part of a description is none');
select is(pg_temp.listed(null, null, 'Aul_'), '', 'list: a description is no pattern');
select is(pg_temp.listed(null, null, ''), '', 'list: an empty description is none');

-- The list: together, and with the filters there were.
select is(pg_temp.listed('income', 'rio', 'Aula'), '1 2', 'list: a payer and a description');
select is(pg_temp.listed('income', '', 'Aula'), '6', 'list: no payer and a description');
select is(pg_temp.listed('income', 'rio', null, 'ofic'), '3', 'list: a payer and a search');
select is(pg_temp.listed('income', 'rio', null, null, 'teste entrada'), '1 2', 'list: a payer and a category');
select is(pg_temp.listed('income', 'rio', null, null, null, 'pix'), '1 3', 'list: a payer and a method');
select is(pg_temp.listed('income', 'rio', 'Aula', 'rio', 'Teste Entrada', 'pix'), '1', 'list: all of them');
select is(pg_temp.listed('income', 'rio', null, null, null, null, false, '2025-02-01', '2025-02-10'), '2', 'list: a payer in a period');
select is(pg_temp.listed('income', 'rio', null, null, null, null, false, public.finance_today(), public.finance_today() + 9), '', 'list: a payer stops at today');
select is(pg_temp.listed('income', 'rio', null, null, null, null, true, public.finance_today(), public.finance_today() + 9), '10', 'list: a payer, still to come');
select results_eq(
  $$select id from public.finance_list('2025-01-01', '2025-12-31', 'income', p_limit => 2, p_counterparty => 'rio')$$,
  $$values (pg_temp.id(3)), (pg_temp.id(2))$$,
  'list: a payer, newest first, limited');

-- The totals, with each group.
select results_eq(
  $$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'total', 'income', p_counterparty => 'rio')$$,
  $$values ('total', 330.33::numeric, 3::bigint)$$, 'totals: one payer');
select results_eq(
  $$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'month', 'income', p_counterparty => 'rio')$$,
  $$values ('2025-01', 100.10::numeric, 1::bigint), ('2025-02', 230.23, 2)$$, 'totals: one payer by month');
select results_eq(
  $$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'description', 'income', p_counterparty => 'rio')$$,
  $$values ('Aula', 300.30::numeric, 2::bigint), ('Oficina', 30.03, 1)$$, 'totals: one payer by description');
select results_eq(
  $$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'category', 'income', p_counterparty => 'rio')$$,
  $$values ('Teste Entrada', 300.30::numeric, 2::bigint), ('Teste Outra', 30.03, 1)$$, 'totals: one payer by category');
select results_eq(
  $$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'method', 'income', p_counterparty => 'rio')$$,
  $$values ('none', 200.20::numeric, 1::bigint), ('pix', 130.13, 2)$$, 'totals: one payer by method');
select results_eq(
  $$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'counterparty', 'income', p_counterparty => 'RIO')$$,
  $$values ('Rio', 330.33::numeric, 3::bigint)$$, 'totals: one payer by who paid: itself, as it was written last');
select results_eq(
  $$select total, items from public.finance_totals('2025-01-01', '2025-12-31', 'total', 'income', p_counterparty => '')$$,
  $$values (13.13::numeric, 2::bigint)$$, 'totals: the incomes with no payer');
select results_eq(
  $$select label, total from public.finance_totals('2025-01-01', '2025-12-31', 'counterparty', 'income', p_description => 'Aula')$$,
  $$values ('Rio Claro', 400.40::numeric), ('rio', 300.30), ('', 6.06)$$, 'totals: one description by who paid');
select results_eq(
  $$select total, items from public.finance_totals('2025-01-01', '2025-12-31', 'total', p_description => 'Aula')$$,
  $$values (8.08::numeric, 1::bigint)$$, 'totals: a description, of the expenses when no kind is given');
select results_eq(
  $$select total from public.finance_totals('2025-01-01', '2025-12-31', 'total', 'income', p_counterparty => 'rio', p_description => 'Aula')$$,
  $$values (300.30::numeric)$$, 'totals: a payer and a description');
select results_eq(
  $$select total from public.finance_totals('2025-01-01', '2025-12-31', 'total', 'income', 'teste entrada', 'pix', 'aul', p_counterparty => 'rio', p_description => 'Aula')$$,
  $$values (100.10::numeric)$$, 'totals: with a category, a method and a search');
select results_eq(
  $$select total from public.finance_totals('2025-01-01', null, 'total', 'income', p_include_future => true, p_counterparty => 'rio')$$,
  $$values (340.43::numeric)$$, 'totals: a payer, with what is still to come');
select is_empty($$select 1 from public.finance_totals('2025-01-01', '2025-12-31', 'total', 'income', p_counterparty => 'Ri')$$, 'totals: a part of a name is nobody');
select is(
  (select sum(total) from public.finance_totals('2025-01-01', '2025-12-31', 'counterparty', 'income') g),
  (select sum(t.total) from public.finance_totals('2025-01-01', '2025-12-31', 'counterparty', 'income') g,
    lateral public.finance_totals('2025-01-01', '2025-12-31', 'total', 'income', p_counterparty => g.label) t),
  'totals: the label of each payer, given back as the filter, finds that payer');

-- One function of each name, for whoever is signed in; an account that is not a member, and no account.
select is((select count(*)::integer from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'finance_list'), 1, 'one finance_list');
select is((select count(*)::integer from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'finance_totals'), 1, 'one finance_totals');
select ok(has_function_privilege('service_role', 'public.finance_list(date, date, text, text, text, text, boolean, integer, text, text, text, text, integer)', 'execute'), 'service_role: finance_list');
select ok(has_function_privilege('service_role', 'public.finance_totals(date, date, text, text, text, text, text, boolean, text, text, text)', 'execute'), 'service_role: finance_totals');
select pg_temp.sign_in('dead');
select is(pg_temp.listed('income', 'Rio'), '', 'non-member: no transaction of a payer');
select is(pg_temp.listed('income', ''), '', 'non-member: none without a payer');
select is_empty($$select 1 from public.finance_totals('2025-01-01', '2025-12-31', 'month', 'income', p_description => 'Aula')$$, 'non-member: no total of a description');
set local role anon;
select throws_ok($$select 1 from public.finance_list('2025-01-01', '2025-12-31', p_counterparty => 'Rio')$$, '42501', null, 'signed out: no list');
select throws_ok($$select 1 from public.finance_totals('2025-01-01', '2025-12-31', p_counterparty => 'Rio')$$, '42501', null, 'signed out: no totals');

select * from finish();
rollback;
