-- A year in figures (migration 20261224142116_phase24_year_review.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(40);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bia Teste');
insert into public.countries (code, name, flag) values ('PT', 'Portugal', '🇵🇹') on conflict (code) do nothing;
insert into public.categories (kind, name) values ('expense', 'Viagens') on conflict do nothing;
insert into public.categories (id, kind, name)
select ('00000000-0000-0000-0000-0000000000c' || n)::uuid, 'expense', 'Teste ' || n from generate_series(1, 6) n;
insert into public.categories (id, kind, name) values ('00000000-0000-0000-0000-0000000000d1', 'income', 'Teste Entrada');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
-- What the function gives of one part, in the order of `place`.
create function pg_temp.part(y integer, p text) returns table (place integer, label text, amount numeric, items integer, day date) language sql as $$
  select r.place, r.label, r.amount, r.items, r.day from public.year_review(y) r where r.part = p order by r.place
$$;

set local role authenticated;
select pg_temp.sign_in('a1');

-- Nothing at all.
select results_eq($$select part, place, label, amount, items, day from public.year_review(2024) order by part$$,
  $$values ('received', 1, null::text, 0::numeric, 0, null::date), ('spent', 1, null, 0, 0, null), ('spent_before', 1, null, 0, 0, null), ('trips', 1, null, 0, 0, null)$$,
  'an empty year: four zeros, and no row of a list');
select results_eq($$select part, amount, items from public.year_review(null) order by part$$,
  $$values ('received', 0::numeric, 0), ('spent', 0, 0), ('spent_before', 0, 0), ('trips', 0, 0)$$, 'a null year: the same, and no error');

-- 2024, single purchases. The categories 1 to 6 add up to 600, 300, 300, 200, 100 and 50; "Teste 2" and "Teste 3" tie.
insert into public.transactions (id, kind, occurred_on, description, amount, category_id, payment_method) values
  (pg_temp.id(1), 'expense', '2024-01-01', 'Loja A', 600.00, '00000000-0000-0000-0000-0000000000c1', 'pix'),
  (pg_temp.id(2), 'expense', '2024-02-10', 'Feira', 100.00, '00000000-0000-0000-0000-0000000000c2', 'pix'),
  (pg_temp.id(3), 'expense', '2024-02-10', 'feira ', 100.00, '00000000-0000-0000-0000-0000000000c2', 'cash'),
  (pg_temp.id(4), 'expense', '2024-03-05', ' FEIRA', 100.00, '00000000-0000-0000-0000-0000000000c2', 'pix'),
  (pg_temp.id(5), 'expense', '2024-03-06', 'Feira', 300.00, '00000000-0000-0000-0000-0000000000c3', 'pix'),
  (pg_temp.id(6), 'expense', '2024-04-10', 'Padaria', 80.00, '00000000-0000-0000-0000-0000000000c4', 'pix'),
  (pg_temp.id(7), 'expense', '2024-04-11', 'Padaria', 120.00, '00000000-0000-0000-0000-0000000000c4', 'pix'),
  (pg_temp.id(8), 'expense', '2024-05-10', 'Banca', 50.00, '00000000-0000-0000-0000-0000000000c5', 'pix'),
  (pg_temp.id(9), 'expense', '2024-05-11', 'Banca', 50.00, '00000000-0000-0000-0000-0000000000c5', 'pix'),
  (pg_temp.id(10), 'expense', '2024-12-31', 'Açaí', 25.00, '00000000-0000-0000-0000-0000000000c6', 'pix'),
  (pg_temp.id(11), 'expense', '2024-12-31', 'Açaí', 25.00, '00000000-0000-0000-0000-0000000000c6', 'pix'),
  -- Either side of the year.
  (pg_temp.id(12), 'expense', '2023-12-31', 'Loja A', 7.77, '00000000-0000-0000-0000-0000000000c1', 'pix'),
  (pg_temp.id(13), 'expense', '2025-01-01', 'Loja A', 8.88, '00000000-0000-0000-0000-0000000000c1', 'pix');
insert into public.transactions (kind, occurred_on, description, amount, category_id, counterparty) values
  ('income', '2024-01-05', 'Aula', 100.10, '00000000-0000-0000-0000-0000000000d1', 'Rio'),
  ('income', '2024-02-05', 'Aula', 100.10, '00000000-0000-0000-0000-0000000000d1', ' rio '),
  ('income', '2024-03-05', 'Aula', 100.10, '00000000-0000-0000-0000-0000000000d1', 'Rio'),
  ('income', '2024-03-06', 'Aula', 300.30, '00000000-0000-0000-0000-0000000000d1', 'Mar'),
  ('income', '2024-03-07', 'Aula', 50.00, '00000000-0000-0000-0000-0000000000d1', 'Sol'),
  ('income', '2024-03-08', 'Aula', 40.00, '00000000-0000-0000-0000-0000000000d1', 'Lua'),
  ('income', '2024-03-09', 'Aula', 30.00, '00000000-0000-0000-0000-0000000000d1', 'Céu'),
  ('income', '2024-03-10', 'Aula', 20.00, '00000000-0000-0000-0000-0000000000d1', 'Sul'),
  ('income', '2024-03-11', 'Aula', 900.00, '00000000-0000-0000-0000-0000000000d1', null),
  ('income', '2024-03-12', 'Aula', 900.00, '00000000-0000-0000-0000-0000000000d1', '  '),
  ('income', '2023-12-31', 'Aula', 5.00, '00000000-0000-0000-0000-0000000000d1', 'Rio');

select results_eq($$select amount, items from pg_temp.part(2024, 'spent')$$,
  $$select total, items::integer from public.finance_totals('2024-01-01', '2024-12-31', 'total', 'expense')$$, 'spent: that of finance_totals');
select results_eq($$select amount, items from pg_temp.part(2024, 'spent')$$, $$values (1550.00::numeric, 11)$$, 'spent: the first and the last day are in, the days beside them are not');
select results_eq($$select amount, items from pg_temp.part(2024, 'received')$$,
  $$select total, items::integer from public.finance_totals('2024-01-01', '2024-12-31', 'total', 'income')$$, 'received: that of finance_totals');
select results_eq($$select amount, items from pg_temp.part(2024, 'spent_before')$$, $$values (7.77::numeric, 1)$$, 'spent_before: the year before, no income in it');

select results_eq($$select label, amount, items, day from pg_temp.part(2024, 'month_high')$$, $$values ('2024-01', 600.00::numeric, 1, '2024-01-01'::date)$$, 'month_high: the month with most');
select results_eq($$select label, amount, items, day from pg_temp.part(2024, 'month_low')$$, $$values ('2024-12', 50.00::numeric, 2, '2024-12-01'::date)$$, 'month_low: the one with least of those that have expenses');
select results_eq($$select label, amount, items, day from pg_temp.part(2024, 'day_high')$$, $$values (null::text, 600.00::numeric, 1, '2024-01-01'::date)$$, 'day_high: the day with most');

select results_eq($$select label, amount, items from pg_temp.part(2024, 'category')$$,
  $$values ('Teste 1', 600.00::numeric, 1), ('Teste 2', 300.00, 3), ('Teste 3', 300.00, 1), ('Teste 4', 200.00, 2), ('Teste 5', 100.00, 2)$$,
  'category: five, from the largest; two of one total stand by name');
select results_eq($$select label, amount, items from pg_temp.part(2024, 'category')$$,
  $$select label, total, items::integer from public.finance_totals('2024-01-01', '2024-12-31', 'category', 'expense') limit 5$$, 'category: those of finance_totals');
select results_eq($$select place, label, items, amount from pg_temp.part(2024, 'place')$$,
  $$values (1, 'Feira', 4, 600.00::numeric), (2, 'Padaria', 2, 200.00), (3, 'Banca', 2, 100.00), (4, 'Açaí', 2, 50.00), (5, 'Loja A', 1, 600.00)$$,
  'place: by how many, then by how much; capitals and outer spaces apart are one, in the spelling used most');
select results_eq($$select label, amount, items, day from pg_temp.part(2024, 'purchase')$$,
  $$values ('Loja A', 600.00::numeric, 1, '2024-01-01'::date), ('Feira', 300.00, 1, '2024-03-06'), ('Padaria', 120.00, 1, '2024-04-11'),
           ('Feira', 100.00, 1, '2024-02-10'), ('feira ', 100.00, 1, '2024-02-10')$$,
  'purchase: five, from the largest; of one amount the earliest day, and of one day always in the same order');
select results_eq($$select label, amount, items from pg_temp.part(2024, 'payer')$$,
  $$values ('Mar', 300.30::numeric, 1), ('Rio', 300.30, 3), ('Sol', 50.00, 1), ('Lua', 40.00, 1), ('Céu', 30.00, 1)$$,
  'payer: five, from the largest, ties by name; capitals and spaces are one; an income with no payer is of nobody');

-- Two with the same count and the same total: by their name, every time.
insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method) values
  ('expense', '2024-06-01', 'Zinco', 25.00, '00000000-0000-0000-0000-0000000000c6', 'pix'),
  ('expense', '2024-06-02', 'Zinco', 25.00, '00000000-0000-0000-0000-0000000000c6', 'pix');
select results_eq($$select label from pg_temp.part(2024, 'place') where items = 2$$, $$values ('Padaria'), ('Banca'), ('Açaí'), ('Zinco')$$, 'place: a tie in both stands by name');
select is((select label from pg_temp.part(2024, 'category') where place = 5), 'Teste 5', 'category: of two that tie for the fifth place, the first by name');
select results_eq($$select label, items from pg_temp.part(2024, 'month_low')$$, $$values ('2024-06', 2)$$, 'month_low: of two months of one total, the first');
delete from public.transactions where description = 'Zinco';

-- A purchase in instalments across two years: whole in the year it was first paid, by its months in the totals.
select lives_ok($$select public.add_transaction('expense', '2024-11-15', 'Geladeira', 1000.00, '00000000-0000-0000-0000-0000000000c6', 'credit_card', 10, true)$$, 'a purchase in ten, from November');
select results_eq($$select label, amount, items, day from pg_temp.part(2024, 'purchase') where place = 1$$, $$values ('Geladeira', 1000.00::numeric, 10, '2024-11-15'::date)$$, 'purchase: whole, with its first day');
select is_empty($$select 1 from pg_temp.part(2025, 'purchase') where label = 'Geladeira'$$, 'purchase: not of the year it goes on in');
select results_eq($$select label, items, amount from pg_temp.part(2025, 'place')$$, $$values ('Geladeira', 1, 800.00::numeric), ('Loja A', 1, 8.88)$$, 'place: eight instalments of the year are one purchase, with what fell in it');
select results_eq($$select amount, items from pg_temp.part(2024, 'spent')$$,
  $$select total, items::integer from public.finance_totals('2024-01-01', '2024-12-31', 'total', 'expense')$$, 'spent: only the instalments of the year');
select is((select amount from pg_temp.part(2024, 'spent')), 1750.00, 'spent: two of the ten');
select results_eq($$select amount, items from pg_temp.part(2025, 'spent_before')$$, $$select amount, items from pg_temp.part(2024, 'spent')$$, 'spent_before: what the year before says of itself');

-- The year under way. One expense in each month so far, the current month the smallest; and one still to come.
create temp table t on commit drop as select public.finance_today() as today, extract(year from public.finance_today())::integer as y;
insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method)
select 'expense', m::date, 'Mensal', 1000 + extract(month from m), '00000000-0000-0000-0000-0000000000c1', 'pix'
  from t, generate_series(make_date(y, 1, 1), today, interval '1 month') m where date_trunc('month', m) < date_trunc('month', today);
insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method)
select 'expense', today, 'Hoje', 1.00, '00000000-0000-0000-0000-0000000000c1', 'pix' from t;
insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method)
select 'expense', today + 1, 'Adiante', 99999.00, '00000000-0000-0000-0000-0000000000c1', 'pix' from t;
select is((select label from pg_temp.part((select y from t), 'month_low')),
  (select case when extract(day from today + 1) = 1 then to_char(today, 'YYYY-MM') when extract(month from today) > 1 then y || '-01' end from t),
  'month_low: never the month that has not ended');
select results_eq($$select amount, items from pg_temp.part((select y from t), 'spent')$$,
  $$select total, items::integer from t, lateral public.finance_totals(make_date(y, 1, 1), make_date(y, 12, 31), 'total', 'expense')$$, 'spent: of the year under way, until today');
select is_empty($$select 1 from public.year_review((select y from t)) r where r.label = 'Adiante' or r.amount >= 99999$$, 'nothing of what is still to come is in a figure');
select results_eq($$select part, amount, items from public.year_review((select y + 1 from t)) where part <> 'spent_before' order by 1$$,
  $$values ('received', 0::numeric, 0), ('spent', 0, 0), ('trips', 0, 0)$$, 'a year not begun: nothing');

-- Trips: of the year they begin in, with what trip_spend says.
insert into public.cities (id, name, country_code) values ('00000000-0000-0000-0000-0000000000f0', 'Cidade Um', 'PT');
insert into public.trips (id, title) values
  (pg_temp.id(101), 'Teste virada'), (pg_temp.id(102), 'Teste cara'), (pg_temp.id(103), 'Teste igual B'), (pg_temp.id(104), 'Teste igual A'),
  (pg_temp.id(105), 'Teste sem compras'), (pg_temp.id(106), 'Teste sem datas');
insert into public.trip_stops (trip_id, city_id, starts_on, ends_on) values
  (pg_temp.id(101), '00000000-0000-0000-0000-0000000000f0', '2021-12-28', '2022-01-04'),
  (pg_temp.id(102), '00000000-0000-0000-0000-0000000000f0', '2022-05-10', '2022-05-12'),
  (pg_temp.id(102), '00000000-0000-0000-0000-0000000000f0', '2022-05-02', '2022-05-10'),
  (pg_temp.id(103), '00000000-0000-0000-0000-0000000000f0', '2022-08-01', '2022-08-05'),
  (pg_temp.id(104), '00000000-0000-0000-0000-0000000000f0', '2022-07-01', '2022-07-05'),
  (pg_temp.id(105), '00000000-0000-0000-0000-0000000000f0', '2022-10-01', '2022-10-05');
insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method)
select 'expense', v.d::date, 'Passeio', v.a, c.id, 'pix' from public.categories c,
  (values ('2022-01-02', 500.00), ('2022-05-03', 70.00), ('2022-05-11', 30.50), ('2022-08-02', 40.00), ('2022-07-02', 40.00)) v (d, a)
 where c.kind = 'expense' and c.name = 'Viagens';
select results_eq($$select place, label, amount, items, day from pg_temp.part(2022, 'trip')$$,
  $$values (1, 'Teste cara', 100.50::numeric, 2, '2022-05-02'::date), (2, 'Teste igual A', 40.00, 1, '2022-07-01'), (3, 'Teste igual B', 40.00, 1, '2022-08-01')$$,
  'trip: those that cost, from the dearest, by their first stop; one of the same cost, the earlier first; the one begun the year before is not here');
select results_eq($$select amount, items from pg_temp.part(2022, 'trip')$$,
  $$select s.total, s.purchases::integer from public.trip_spend() s where s.trip_id in (pg_temp.id(102), pg_temp.id(103), pg_temp.id(104)) order by s.total desc, s.trip_id desc$$, 'trip: the figures of trip_spend');
select results_eq($$select amount, items from pg_temp.part(2022, 'trips')$$, $$values (180.50::numeric, 4)$$, 'trips: how many began, one with no purchase too, and what they cost');
select results_eq($$select label, amount from pg_temp.part(2021, 'trip')$$, $$values ('Teste virada', 500.00::numeric)$$, 'trip: in the year it began, whole');
delete from public.transactions where description = 'Passeio' and occurred_on < '2022-12-31';
select results_eq($$select amount, items from pg_temp.part(2022, 'trips')$$, $$values (0::numeric, 4)$$, 'trips: with no purchase, only how many');
select is_empty($$select 1 from pg_temp.part(2022, 'trip')$$, 'trip: and no row');

-- Who may run it, and what each reads.
create temp table seen on commit drop as select * from public.year_review(2024);
select pg_temp.sign_in('a2');
select results_eq('select * from public.year_review(2024) order by 1, 2', 'select * from seen order by 1, 2', 'the member who launched nothing reads the same');
select pg_temp.sign_in('dead');
select is((select count(*)::integer from public.year_review(2024)), 4, 'non-member: no row of a list');
select is((select sum(amount) + sum(items) from public.year_review(2024)), 0::numeric, 'non-member: only zeros');
select ok(not (select p.prosecdef from pg_proc p where p.oid = 'public.year_review(integer)'::regprocedure), 'it reads as who asks');
select ok(has_function_privilege('service_role', 'public.year_review(integer)', 'execute'), 'service_role: may run it');
set local role anon;
select throws_ok('select 1 from public.year_review(2024)', '42501', null, 'not signed in: may not');
reset role;

select * from finish();
rollback;
