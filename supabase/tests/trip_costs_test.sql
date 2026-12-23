-- What a trip cost (migration 20261223114910_phase12_trips_access.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(38);

create temp table t on commit drop as select public.finance_today() as today;
grant select on t to authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste');
insert into public.countries (code, name, flag) values ('PT', 'Portugal', '🇵🇹') on conflict (code) do nothing;
insert into public.categories (kind, name) values ('expense', 'Viagens'), ('income', 'Viagens') on conflict do nothing;
insert into public.categories (kind, name) values ('expense', 'Outra Teste');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);

insert into public.cities (id, name, country_code) values ('00000000-0000-0000-0000-0000000000c1', 'Cidade Um', 'PT');
insert into public.trips (id, title) values
  ('00000000-0000-0000-0000-000000000001', 'Teste passada'),
  ('00000000-0000-0000-0000-000000000002', 'Teste seguinte'),
  ('00000000-0000-0000-0000-000000000003', 'Teste sem datas'),
  ('00000000-0000-0000-0000-000000000004', 'Teste sem compras');
-- The first trip has two stops with two days between them; the second one begins on its last day.
insert into public.trip_stops (id, trip_id, city_id, starts_on, ends_on)
select s.id::uuid, s.trip::uuid, '00000000-0000-0000-0000-0000000000c1', today + s.a, today + s.b
  from t, (values
    ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000001', -40, -36),
    ('00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-000000000001', -33, -30),
    ('00000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000002', -30, -25),
    ('00000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-000000000004', 90, 95)
  ) as s (id, trip, a, b);

-- The id of a purchase by its description, and what the function says of it.
create function pg_temp.buy(what text, days integer, amount numeric, installments integer default null, category text default 'Viagens', kind text default 'expense') returns uuid
language sql as $$
  select a.transaction_id
  from public.add_transaction(kind, (select today + days from t), what, amount,
    (select c.id from public.categories c where c.kind = $6 and c.name = category),
    case when kind = 'income' then null when installments is null then 'pix' else 'credit_card' end, installments, installments is not null) a
  order by a.on_date limit 1
$$;
create temp table b on commit drop as
  select v.what, pg_temp.buy(v.what, v.days, v.amount, v.n, v.category, v.kind) as id
    from (values
      ('Primeiro dia', -40, 10.10, null::integer, 'Viagens', 'expense'),
      ('Entre as paradas', -35, 20.20, null, 'Viagens', 'expense'),
      ('Dia dos dois', -30, 30.30, null, 'Viagens', 'expense'),
      ('Ultimo dia', -25, 5.05, null, 'Viagens', 'expense'),
      ('Vespera', -41, 7.07, null, 'Viagens', 'expense'),
      ('Passagem', -100, 1000.00, 10, 'Viagens', 'expense'),
      ('Durante em tres', -34, 100.00, 3, 'Viagens', 'expense'),
      ('Outra categoria', -34, 50.00, null, 'Outra Teste', 'expense'),
      ('Reembolso', -34, 9.99, null, 'Viagens', 'income')
    ) v (what, days, amount, n, category, kind);
create function pg_temp.of(what text) returns uuid language sql as $$ select b.id from b where b.what = $1 $$;

-- trip_purchases: which are listed, and of which trip.
select results_eq($$select description, how, trip_id from public.trip_purchases() order by description$$,
  $$values ('Dia dos dois', 'dates', '00000000-0000-0000-0000-000000000001'::uuid),
           ('Durante em tres', 'dates', '00000000-0000-0000-0000-000000000001'),
           ('Entre as paradas', 'dates', '00000000-0000-0000-0000-000000000001'),
           ('Passagem', null, null),
           ('Primeiro dia', 'dates', '00000000-0000-0000-0000-000000000001'),
           ('Ultimo dia', 'dates', '00000000-0000-0000-0000-000000000002'),
           ('Vespera', null, null)$$,
  'purchases: of the trip whose days hold the first one, both ends in and the days between stops too; a day of two trips is of the one that began first; no other category, no income');
select results_eq($$select description from public.trip_purchases()$$,
  $$values ('Ultimo dia'), ('Dia dos dois'), ('Durante em tres'), ('Entre as paradas'), ('Primeiro dia'), ('Vespera'), ('Passagem')$$, 'purchases: newest first');
select results_eq(
  $$select total, installments, paid = (select sum(x.amount) from public.transactions x, t where x.installment_plan_id = p.plan_id and x.occurred_on <= today),
           installments_paid = (select count(*) from public.transactions x, t where x.installment_plan_id = p.plan_id and x.occurred_on <= today)::integer,
           first_on = (select today - 100 from t), transaction_id = pg_temp.of('Passagem'), purchase_id = plan_id
      from public.trip_purchases() p where description = 'Passagem'$$,
  $$values (1000.00::numeric, 10, true, true, true, true, true)$$, 'purchases: ten instalments are one, whole, with what has come due, by its first day');
select results_eq($$select total, paid, installments, installments_paid, plan_id, purchase_id = transaction_id from public.trip_purchases() where description = 'Vespera'$$,
  $$values (7.07::numeric, 7.07::numeric, 1, 1, null::uuid, true)$$, 'purchases: one paid at once');

-- trip_spend, against sums made here from the rows themselves.
create function pg_temp.spend(trip integer) returns text language sql as $$
  select total || ' ' || paid || ' ' || purchases || ' ' || by_hand from public.trip_spend() where trip_id = ('00000000-0000-0000-0000-00000000000' || trip)::uuid
$$;
select is(pg_temp.spend(1),
  (select sum(x.amount) || ' ' || sum(x.amount) filter (where x.occurred_on <= today) || ' 4 0' from public.transactions x, t
    where x.description in ('Primeiro dia', 'Entre as paradas', 'Dia dos dois', 'Durante em tres')),
  'spend: the purchases of its days, the one in three instalments whole');
select is((select total from public.trip_spend() where trip_id = '00000000-0000-0000-0000-000000000001'), 160.60, 'spend: the same, by hand');
select is(pg_temp.spend(2), '5.05 5.05 1 0', 'spend: the trip that follows has only what is not of the first');
select is(pg_temp.spend(4), null, 'spend: a trip with no purchase has no row');

-- set_purchase_trip: a plan, whole.
select is(public.set_purchase_trip(pg_temp.of('Passagem'), '00000000-0000-0000-0000-000000000001'), 10, 'set: an instalment takes its whole plan');
select is((select count(*) from public.transactions where trip_id = '00000000-0000-0000-0000-000000000001'), 10::bigint, 'set: every instalment is of the trip');
select is((select how from public.trip_purchases() where description = 'Passagem'), 'linked', 'purchases: given by hand');
select is((select total || ' ' || purchases || ' ' || by_hand from public.trip_spend() where trip_id = '00000000-0000-0000-0000-000000000001'), '1160.60 5 1', 'spend: the plan counts once and whole');
select is(public.set_purchase_trip((select id from public.transactions where installment_plan_id is not null and description = 'Passagem' order by occurred_on desc limit 1), null), 10,
  'set: any instalment takes the plan back');
select is((select how from public.trip_purchases() where description = 'Passagem'), null, 'purchases: of no trip again');
select is(pg_temp.spend(1), (select sum(x.amount) || ' ' || sum(x.amount) filter (where x.occurred_on <= today) || ' 4 0' from public.transactions x, t
    where x.description in ('Primeiro dia', 'Entre as paradas', 'Dia dos dois', 'Durante em tres')), 'spend: as it was');

-- What a trip's days hold, given by hand to another one, is of that other one only.
select is(public.set_purchase_trip(pg_temp.of('Primeiro dia'), '00000000-0000-0000-0000-000000000003'), 1, 'set: a single purchase, to a trip with no dates');
select results_eq($$select trip_id, how from public.trip_purchases() where description = 'Primeiro dia'$$,
  $$values ('00000000-0000-0000-0000-000000000003'::uuid, 'linked')$$, 'purchases: by hand wins over the dates');
select is(pg_temp.spend(3), '10.10 10.10 1 1', 'spend: a trip with no dates has what was given by hand');
select is((select total from public.trip_spend() where trip_id = '00000000-0000-0000-0000-000000000001'), 150.50, 'spend: and the trip of those days no longer has it');
select is(public.set_purchase_trip(pg_temp.of('Primeiro dia'), null), 1, 'set: taken back');
select is((select how from public.trip_purchases() where description = 'Primeiro dia'), 'dates', 'purchases: and it is by the dates again');

-- Another category, given by hand.
select is(public.set_purchase_trip(pg_temp.of('Outra categoria'), '00000000-0000-0000-0000-000000000002'), 1, 'set: a purchase of another category');
select results_eq($$select category, how from public.trip_purchases() where description = 'Outra categoria'$$, $$values ('Outra Teste', 'linked')$$, 'purchases: it is listed then');
select is(pg_temp.spend(2), '55.05 55.05 2 1', 'spend: and counts');

-- What is refused.
select throws_ok($$select public.set_purchase_trip(pg_temp.of('Reembolso'), '00000000-0000-0000-0000-000000000001')$$, '22023', null, 'set: an income is of no trip');
select throws_ok($$select public.set_purchase_trip(pg_temp.of('Vespera'), '00000000-0000-0000-0000-00000000ffff')$$, 'P0002', 'trip not found', 'set: a trip that does not exist');
select throws_ok($$select public.set_purchase_trip('00000000-0000-0000-0000-00000000ffff', '00000000-0000-0000-0000-000000000001')$$, 'P0002', 'transaction not found', 'set: a purchase that does not exist');
select is((select how from public.trip_purchases() where description = 'Vespera'), null, 'set: a refusal changes nothing');

-- The days of a trip change: what is there by its dates follows them, what was given by hand stays.
select is(public.set_purchase_trip(pg_temp.of('Passagem'), '00000000-0000-0000-0000-000000000001'), 10, 'set: the plan, to the first trip');
update public.trip_stops set starts_on = (select today - 41 from t), ends_on = (select today - 41 from t) where id = '00000000-0000-0000-0000-0000000000f1';
delete from public.trip_stops where id = '00000000-0000-0000-0000-0000000000f2';
select results_eq($$select description, how from public.trip_purchases() where trip_id = '00000000-0000-0000-0000-000000000001' order by 1$$,
  $$values ('Passagem', 'linked'), ('Vespera', 'dates')$$, 'purchases: they follow the new days, and the one by hand stays');
select is((select trip_id from public.trip_purchases() where description = 'Dia dos dois'), '00000000-0000-0000-0000-000000000002'::uuid, 'purchases: the day of the two is now of the second');

-- A trip deleted: its purchases stay, of no trip.
delete from public.trips where id = '00000000-0000-0000-0000-000000000001';
select results_eq($$select description, trip_id, how, total from public.trip_purchases() where description in ('Passagem', 'Vespera') order by 1$$,
  $$values ('Passagem', null::uuid, null, 1000.00::numeric), ('Vespera', null, null, 7.07)$$, 'a trip deleted: its purchases are of none, with their amounts');
select is((select count(*) from public.transactions where description = 'Passagem' and trip_id is null), 10::bigint, 'a trip deleted: no instalment goes with it');

-- An account that is not a member, and nobody at all.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is_empty('select 1 from public.trip_purchases()', 'non-member: no purchase');
select is_empty('select 1 from public.trip_spend()', 'non-member: no cost');
select throws_ok($$select public.set_purchase_trip(pg_temp.of('Vespera'), null)$$, 'P0002', 'transaction not found', 'non-member: changes nothing');
reset role;
set local role anon;
select throws_ok('select 1 from public.trip_purchases()', '42501', null, 'not signed in: no purchase');
select throws_ok('select 1 from public.trip_spend()', '42501', null, 'not signed in: no cost');
reset role;

select * from finish();
rollback;
