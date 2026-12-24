-- The list in four orders, with pages that skip rows (migration 20261224014920_phase23_list_order.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(65);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste');
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Teste Um'),
  ('00000000-0000-0000-0000-0000000000c2', 'expense', 'Teste Dois'),
  ('00000000-0000-0000-0000-0000000000d1', 'income', 'Teste Entrada');
insert into public.subcategories (id, category_id, name) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'Teste Parte');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;

set local role authenticated;
select pg_temp.sign_in('a1');

-- 1, 2 and 3 have one amount, one day and one moment; 4 has their amount and day, and was made after them; 5 has their
-- amount, on a newer day. 6 is an income between the amounts of the expenses. 9 is still to come.
insert into public.transactions (id, kind, occurred_on, description, amount, category_id, subcategory_id, payment_method, counterparty, created_at) values
  (pg_temp.id(2), 'expense', '2025-02-10', 'Igual', 50.50, '00000000-0000-0000-0000-0000000000c1', null, 'pix', null, '2025-02-10 12:00+00'),
  (pg_temp.id(3), 'expense', '2025-02-10', 'Igual', 50.50, '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'cash', null, '2025-02-10 12:00+00'),
  (pg_temp.id(1), 'expense', '2025-02-10', 'Igual', 50.50, '00000000-0000-0000-0000-0000000000c2', null, 'pix', null, '2025-02-10 12:00+00'),
  (pg_temp.id(4), 'expense', '2025-02-10', 'Outro', 50.50, '00000000-0000-0000-0000-0000000000c1', null, 'pix', null, '2025-02-10 13:00+00'),
  (pg_temp.id(5), 'expense', '2025-02-20', 'Outro', 50.50, '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000e1', 'pix', null, '2025-02-01 12:00+00'),
  (pg_temp.id(6), 'income', '2025-01-05', 'Aula', 75.25, '00000000-0000-0000-0000-0000000000d1', null, 'pix', 'Rio', '2025-01-05 12:00+00'),
  (pg_temp.id(7), 'expense', '2025-01-15', 'Maior', 900.00, '00000000-0000-0000-0000-0000000000c1', null, 'pix', null, '2025-01-15 12:00+00'),
  (pg_temp.id(8), 'expense', '2025-03-01', 'Menor', 9.99, '00000000-0000-0000-0000-0000000000c2', null, 'cash', null, '2025-03-01 12:00+00'),
  (pg_temp.id(9), 'expense', public.finance_today() + 5, 'Adiante', 1000.00, '00000000-0000-0000-0000-0000000000c1', null, 'pix', null, '2025-03-01 12:00+00');

-- The ids, in the order that the function gives them.
create function pg_temp.listed(way text, skip integer default 0, most integer default 100, kind text default null, category text default null, method text default null, query text default null, who text default null, what text default null, sub text default null, first date default '2025-01-01', last date default '2025-12-31', future boolean default false) returns text
language sql as $$
  select coalesce(string_agg(right(l.id::text, 3)::integer::text, ' ' order by l.n), '')
  from public.finance_list(first, last, kind, category, method, query, future, most, who, what, sub, way, skip)
    with ordinality as l (id, occurred_on, kind, description, amount, category, payment_method, counterparty, plan, number, subcategory, n)
$$;

-- Each order, and what tells apart the rows of one place: the newest day, the newest made, the id.
select is(pg_temp.listed('newest'), '8 5 4 1 2 3 7 6', 'newest: by day, then by when it was made, then by id');
select is(pg_temp.listed('oldest'), '6 7 1 2 3 4 5 8', 'oldest: by day, then by when it was made, then by id');
select is(pg_temp.listed('largest'), '7 6 5 4 1 2 3 8', 'largest: an income and an expense by their amount alone; of one amount, the newest day, the newest made, the id');
select is(pg_temp.listed('smallest'), '8 5 4 1 2 3 6 7', 'smallest: the same, the other way; those of one amount stand as in the largest');

-- What is no order, and what is no page.
select is(pg_temp.listed('any'), pg_temp.listed('newest'), 'an unknown order is newest');
select is(pg_temp.listed(''), pg_temp.listed('newest'), 'an empty order is newest');
select is(pg_temp.listed('LARGEST'), pg_temp.listed('newest'), 'an order is written in small letters');
select is(pg_temp.listed(null), pg_temp.listed('newest'), 'no order is newest');
select is(pg_temp.listed('largest', null), pg_temp.listed('largest'), 'no offset is the first row');
select is(pg_temp.listed('largest', -3), pg_temp.listed('largest'), 'a negative offset is the first row');
select is(pg_temp.listed('largest', 8), '', 'past the last row there is none');
select is(pg_temp.listed('largest', 2, 3), '5 4 1', 'a page: after two, three');
select is(pg_temp.listed('largest', 1, null), '6 5 4 1 2 3 8', 'no limit is still twenty');
select is(pg_temp.listed('largest', 0, 0), '7', 'a limit of none is still one');

-- With every filter, each order.
select is(pg_temp.listed(w.way, kind => 'expense'), w.ids, 'one kind, ' || w.way)
  from (values ('newest', '8 5 4 1 2 3 7'), ('oldest', '7 1 2 3 4 5 8'), ('largest', '7 5 4 1 2 3 8'), ('smallest', '8 5 4 1 2 3 7')) w (way, ids);
select is(pg_temp.listed(w.way, category => 'teste um'), w.ids, 'a category, ' || w.way)
  from (values ('newest', '5 4 2 3 7'), ('oldest', '7 2 3 4 5'), ('largest', '7 5 4 2 3'), ('smallest', '5 4 2 3 7')) w (way, ids);
select is(pg_temp.listed(w.way, category => 'Teste Um', sub => 'teste parte'), w.ids, 'a subcategory, ' || w.way)
  from (values ('newest', '5 3'), ('oldest', '3 5'), ('largest', '5 3'), ('smallest', '5 3')) w (way, ids);
select is(pg_temp.listed(w.way, category => 'Teste Um', sub => ''), w.ids, 'no subcategory, ' || w.way)
  from (values ('newest', '4 2 7'), ('oldest', '7 2 4'), ('largest', '7 4 2'), ('smallest', '4 2 7')) w (way, ids);
select is(pg_temp.listed(w.way, method => 'cash'), w.ids, 'a method, ' || w.way)
  from (values ('newest', '8 3'), ('oldest', '3 8'), ('largest', '3 8'), ('smallest', '8 3')) w (way, ids);
select is(pg_temp.listed(w.way, query => 'o'), w.ids, 'a search, which looks at who paid too, ' || w.way)
  from (values ('newest', '8 5 4 7 6'), ('oldest', '6 7 4 5 8'), ('largest', '7 6 5 4 8'), ('smallest', '8 5 4 6 7')) w (way, ids);
select is(pg_temp.listed(w.way, who => 'rio'), '6', 'who paid, ' || w.way) from (values ('oldest'), ('largest'), ('smallest')) w (way);
select is(pg_temp.listed(w.way, what => 'Outro'), w.ids, 'a description, ' || w.way) from (values ('oldest', '4 5'), ('largest', '5 4'), ('smallest', '5 4')) w (way, ids);
select is(pg_temp.listed(w.way, first => '2025-02-10', last => '2025-02-20'), w.ids, 'a period, ' || w.way)
  from (values ('oldest', '1 2 3 4 5'), ('largest', '5 4 1 2 3'), ('smallest', '5 4 1 2 3')) w (way, ids);
select is(pg_temp.listed('largest', last => null), '7 6 5 4 1 2 3 8', 'largest stops at today');
select is(pg_temp.listed('largest', last => null, future => true), '9 7 6 5 4 1 2 3 8', 'largest, with what is still to come');

-- Pages, through many rows: 130 of three amounts and five days, made at one moment, as an import makes them.
insert into public.transactions (id, kind, occurred_on, description, amount, category_id, payment_method, counterparty)
select pg_temp.id(100 + n), case when n % 7 = 0 then 'income' else 'expense' end, date '2024-06-01' + n % 5, 'Lote', 10 + n % 3,
       case when n % 7 = 0 then '00000000-0000-0000-0000-0000000000d1'::uuid else '00000000-0000-0000-0000-0000000000c1' end, 'pix', null
  from generate_series(1, 130) n;
create function pg_temp.pages(way text, size integer) returns text language sql as $$
  select string_agg(pg_temp.listed(way, p * size, size, first => '2024-06-01', last => '2024-06-30'), ' ' order by p) from generate_series(0, 130 / size) p
$$;
select is(pg_temp.pages(w.way, w.size),
    (select string_agg(right(t.id::text, 3)::integer::text, ' ' order by
        case w.way when 'largest' then -t.amount when 'smallest' then t.amount end,
        case w.way when 'oldest' then t.occurred_on - date '2024-01-01' else date '2024-01-01' - t.occurred_on end, t.id)
      from public.transactions t where t.description = 'Lote'),
    'pages of ' || w.size || ', ' || w.way || ': every row once, in the order')
  from (values ('newest', 40), ('oldest', 40), ('largest', 40), ('smallest', 40), ('largest', 7)) w (way, size);
select is((select count(*) from public.finance_list('2024-06-01', '2024-06-30', p_limit => 500, p_order => 'largest')), 100::bigint, 'a hundred at most, whatever is asked');

-- The calls of before: the function of phase 20, written again here, gives the same rows in the same order.
create function pg_temp.before(p_from date, p_to date, p_kind text default null, p_category text default null, p_method text default null, p_query text default null, p_include_future boolean default false, p_limit integer default 20, p_counterparty text default null, p_description text default null, p_subcategory text default null)
returns table (id uuid, occurred_on date, kind text, description text, amount numeric, category text, payment_method text, counterparty text, installment_plan_id uuid, installment_number integer, subcategory text)
language sql stable as $$
  select t.id, t.occurred_on, t.kind, t.description, t.amount, c.name, t.payment_method, t.counterparty, t.installment_plan_id, t.installment_number, s.name
  from public.transactions t join public.categories c on c.id = t.category_id left join public.subcategories s on s.id = t.subcategory_id
  where (p_kind is null or t.kind = p_kind) and (p_from is null or t.occurred_on >= p_from) and (p_to is null or t.occurred_on <= p_to)
    and (p_include_future or t.occurred_on <= public.finance_today())
    and (p_category is null or lower(c.name) = lower(p_category)) and (p_method is null or t.payment_method = p_method)
    and (p_query is null or t.description ilike '%' || p_query || '%' or t.counterparty ilike '%' || p_query || '%')
    and (p_counterparty is null or lower(btrim(coalesce(t.counterparty, ''))) = lower(btrim(p_counterparty)))
    and (p_description is null or t.description = p_description)
    and (p_subcategory is null or lower(coalesce(s.name, '')) = lower(btrim(p_subcategory)))
  order by t.occurred_on desc, t.created_at desc limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;
update public.transactions set created_at = created_at + right(id::text, 3)::integer * interval '1 second';
select results_eq($$select * from public.finance_list('2024-01-01', '2025-12-31')$$, $$select * from pg_temp.before('2024-01-01', '2025-12-31')$$, 'as before: a period, twenty rows');
select results_eq($$select * from public.finance_list(null, null, p_include_future => true, p_limit => 100)$$, $$select * from pg_temp.before(null, null, p_include_future => true, p_limit => 100)$$, 'as before: no period, with what is to come');
select results_eq($$select * from public.finance_list('2024-01-01', '2025-12-31', 'expense', 'teste um', 'pix', 'o', false, 30, null, null, '')$$,
  $$select * from pg_temp.before('2024-01-01', '2025-12-31', 'expense', 'teste um', 'pix', 'o', false, 30, null, null, '')$$, 'as before: the eleven arguments in their places');
select results_eq($$select * from public.finance_list('2025-01-01', '2025-12-31', p_counterparty => 'rio')$$, $$select * from pg_temp.before('2025-01-01', '2025-12-31', p_counterparty => 'rio')$$, 'as before: a payer by its name');

-- One function, of thirteen arguments, for whoever is signed in and is a member.
select results_eq($$select p.pronargs::integer, p.prosecdef from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = 'finance_list'$$, $$values (13, false)$$,
  'one finance_list, of thirteen arguments, run as who calls it: the one with eleven is gone');
select is(has_function_privilege(r.name, 'public.finance_list(date, date, text, text, text, text, boolean, integer, text, text, text, text, integer)', 'execute'), r.may, r.name || ': ' || case when r.may then 'may run it' else 'may not' end)
  from (values ('authenticated', true), ('service_role', true), ('anon', false)) r (name, may);
select pg_temp.sign_in('dead');
select is(pg_temp.listed('largest'), '', 'non-member: nothing, in any order');
set local role anon;
select throws_ok($$select 1 from public.finance_list('2025-01-01', '2025-12-31', p_order => 'largest')$$, '42501', null, 'signed out: no list');

select * from finish();
rollback;
