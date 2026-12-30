-- What each city of a trip cost (migration 20261230152248_phase66_trip_city_costs.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(55);

create temp table t on commit drop as select public.finance_today() as today;
grant select on t to authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste');
insert into public.countries (code, name, flag) values ('PT', 'Portugal', '🇵🇹') on conflict (code) do nothing;
insert into public.categories (kind, name) values ('expense', 'Viagens') on conflict do nothing;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);

create function pg_temp.trip(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.city(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-0000000000c' || n)::uuid $$;

insert into public.cities (id, name, country_code) select pg_temp.city(n), 'Cidade ' || n, 'PT' from generate_series(1, 4) n;
insert into public.trips (id, title) select pg_temp.trip(n), 'Teste ' || n from generate_series(1, 5) n;
-- 1: one city. 2: two that share a day. 3: a city in two stops, with two days of none between them and the other. 4: no dates. 5: a hundred and more.
insert into public.trip_stops (trip_id, city_id, starts_on, ends_on)
select pg_temp.trip(s.trip), pg_temp.city(s.city), today + s.a, today + s.b
  from t, (values (1, 1, -200, -196), (2, 1, -100, -97), (2, 2, -97, -94), (3, 1, -60, -58), (3, 3, -58, -55), (3, 1, -52, -50), (5, 1, -20, -18), (5, 2, -18, -16)) as s (trip, city, a, b);

create function pg_temp.buy(what text, days integer, amount numeric, installments integer default null) returns uuid
language sql as $$
  select a.transaction_id
  from public.add_transaction('expense', (select today + days from t), what, amount,
    (select c.id from public.categories c where c.kind = 'expense' and c.name = 'Viagens'),
    case when installments is null then 'pix' else 'credit_card' end, installments, installments is not null) a
  order by a.on_date limit 1
$$;
create temp table b on commit drop as
  select v.what, pg_temp.buy(v.what, v.days, v.amount, v.n) as id
    from (values
      ('Uma so', -198, 11.11, null::integer),
      ('Passagem', -150, 1000.00, 10),
      ('Primeira', -99, 20.20, null),
      ('Troca', -97, 30.30, null),
      ('Troca em tres', -97, 100.00, 3),
      ('Segunda', -95, 5.05, null),
      ('Ida', -60, 7.07, null),
      ('Meio', -58, 8.08, null),
      ('Entre as paradas', -53, 9.09, null),
      ('Volta', -51, 3.03, null),
      ('De nenhuma', -300, 2.02, null)
    ) v (what, days, amount, n);
create function pg_temp.of(what text) returns uuid language sql as $$ select b.id from b where b.what = $1 $$;
create function pg_temp.ids(variadic what text[]) returns uuid[] language sql as $$ select array_agg(b.id) from b where b.what = any ($1) $$;
-- What a purchase is of, in words: its part, its city, and whether a person said it.
create function pg_temp.part(trip integer, what text) returns text language sql as $$
  select p.part || coalesce(' ' || right(p.city_id::text, 1), '') || case when p.chosen then ' said' else '' end
  from public.trip_purchase_parts(pg_temp.trip(trip)) p where p.transaction_id = pg_temp.of(what)
$$;
create function pg_temp.adds_up(trip integer) returns boolean language sql as $$
  select (select sum(c.total) || ' ' || sum(c.purchases) from public.trip_city_spend(pg_temp.trip(trip)) c)
       = (select s.total || ' ' || s.purchases from public.trip_spend() s where s.trip_id = pg_temp.trip(trip))
$$;
create function pg_temp.said() returns bigint language sql as $$ select count(*) from public.transactions where trip_city_id is not null or trip_whole $$;

-- Before the trip: given to it by hand.
select is(public.set_purchase_trip(pg_temp.of('Passagem'), pg_temp.trip(2)), 10, 'a purchase before the trip is given to it');

-- By the day.
select is(pg_temp.part(1, 'Uma so'), 'city 1', 'day: a trip of one city');
select is(pg_temp.part(2, 'Primeira'), 'city 1', 'day: of one city alone');
select is(pg_temp.part(2, 'Segunda'), 'city 2', 'day: of the other');
select is(pg_temp.part(2, 'Troca'), 'open', 'day: of two cities, it waits');
select is(pg_temp.part(2, 'Passagem'), 'whole', 'day: before the trip, it is of all of it');
select is(pg_temp.part(3, 'Ida'), 'city 1', 'day: the first stop of a city of two');
select is(pg_temp.part(3, 'Volta'), 'city 1', 'day: and the second one');
select is(pg_temp.part(3, 'Entre as paradas'), 'whole', 'day: between two stops, it is of no city');
select is((select cities from public.trip_purchase_parts(pg_temp.trip(2)) where transaction_id = pg_temp.of('Troca')), array[pg_temp.city(1), pg_temp.city(2)], 'day: the cities of it, the one that began first before');
select is((select cities from public.trip_purchase_parts(pg_temp.trip(2)) where transaction_id = pg_temp.of('Passagem')), '{}'::uuid[], 'day: none, before the trip');
select ok(pg_temp.adds_up(1), 'sum: one city');
select ok(pg_temp.adds_up(2), 'sum: two that share a day, with a purchase before the trip');
select ok(pg_temp.adds_up(3), 'sum: a city in two stops');
select results_eq($$select part, city_id, total, purchases, by_hand from public.trip_city_spend(pg_temp.trip(2))$$,
  $$values ('city', pg_temp.city(1), 20.20::numeric, 1, 0), ('city', pg_temp.city(2), 5.05, 1, 0), ('open', null, 130.30, 2, 0), ('whole', null, 1000.00, 1, 0)$$, 'sum: each part, the instalments whole');
select results_eq($$select part, city_id, total, purchases from public.trip_city_spend(pg_temp.trip(3))$$,
  $$values ('city', pg_temp.city(1), 10.10::numeric, 2), ('open', null, 8.08, 1), ('whole', null, 9.09, 1)$$, 'sum: a city of two stops is one part');
select is_empty($$select 1 from public.trip_city_spend(pg_temp.trip(4))$$, 'sum: nothing bought, no part');

-- By hand.
select is(public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Troca'), pg_temp.city(2)), 1, 'said: a city');
select is(pg_temp.part(2, 'Troca'), 'city 2 said', 'said: it is of that one');
select is(public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Primeira'), pg_temp.city(2)), 1, 'said: a city that is not that of its day');
select is(pg_temp.part(2, 'Primeira'), 'city 2 said', 'said: what a person says wins');
select is(public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Segunda', 'Troca'), p_whole => true), 2, 'said: two of the whole trip');
select is(pg_temp.part(2, 'Segunda') || ', ' || pg_temp.part(2, 'Troca'), 'whole said, whole said', 'said: they are of no city');
select is((select by_hand from public.trip_city_spend(pg_temp.trip(2)) where part = 'whole'), 2, 'said: how many were');
select ok(pg_temp.adds_up(2), 'said: the parts still add up');
select is(public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Primeira', 'Segunda', 'Troca')), 3, 'neither: three at once');
select is(pg_temp.part(2, 'Primeira') || ', ' || pg_temp.part(2, 'Segunda') || ', ' || pg_temp.part(2, 'Troca'), 'city 1, city 2, open', 'neither: the day says it again');
select is(pg_temp.said(), 0::bigint, 'neither: nothing is left of it');

-- A purchase in instalments.
select is(public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Passagem', 'Troca em tres'), pg_temp.city(1)), 2, 'plan: two purchases');
select is((select count(*) from public.transactions where trip_city_id = pg_temp.city(1)), 13::bigint, 'plan: every instalment of both is written');
select is(pg_temp.part(2, 'Passagem'), 'city 1 said', 'plan: a purchase before the trip may be of a city');
select ok(pg_temp.adds_up(2), 'plan: the parts add up');
select is(public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Passagem', 'Troca em tres'), p_whole => true), 2, 'plan: of the whole trip');
select is((select count(*) from public.transactions where trip_whole and trip_city_id is null), 13::bigint, 'plan: every instalment says so, and no city');
select is(public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Passagem', 'Troca em tres')), 2, 'plan: neither');

-- What is refused writes nothing.
select throws_ok($$select public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Primeira'), pg_temp.city(3))$$, 'P0002', 'the city is not in the trip', 'refused: a city of another trip');
select throws_ok($$select public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Primeira', 'Ida'), pg_temp.city(1))$$, 'P0002', 'a purchase is not in the trip', 'refused: a purchase of another trip, with one of this');
select throws_ok($$select public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('De nenhuma'), pg_temp.city(1))$$, 'P0002', 'a purchase is not in the trip', 'refused: a purchase of no trip');
select throws_ok($$select public.set_purchases_part(pg_temp.trip(2), '{}', pg_temp.city(1))$$, '22023', 'between 1 and 200 purchases', 'refused: none');
select throws_ok($$select public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Primeira') || (select array_agg(gen_random_uuid()) from generate_series(1, 200)), pg_temp.city(1))$$, '22023', 'between 1 and 200 purchases', 'refused: 201');
select throws_ok($$select public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Primeira'), pg_temp.city(1), true)$$, '22023', 'a city or the whole trip, not both', 'refused: both');
select is(pg_temp.said(), 0::bigint, 'refused: nothing was written');

-- Two hundred at once.
create temp table many on commit drop as select pg_temp.buy('Muitas ' || n, -18, 1.01) as id from generate_series(1, 200) n;
select is(public.set_purchases_part(pg_temp.trip(5), (select array_agg(id) from many), pg_temp.city(2)), 200, 'two hundred at once');
select ok(pg_temp.adds_up(5), 'two hundred: the parts add up');

-- Another trip, or none, forgets it.
select is(public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Passagem', 'Primeira'), pg_temp.city(1)), 2, 'forget: two are said');
select is(public.set_purchase_trip(pg_temp.of('Passagem'), pg_temp.trip(3)), 10, 'forget: one goes to a trip that has that city too');
select is(pg_temp.part(3, 'Passagem'), 'whole', 'forget: there nobody has said it');
select is(public.set_purchase_no_trip(pg_temp.of('Primeira')), 1, 'forget: the other is of no trip');
select is((select count(*) from public.transactions where (trip_city_id is not null or trip_whole) and description in ('Passagem', 'Primeira')), 0::bigint, 'forget: nothing is left in any instalment');

-- A city that left the trip says nothing.
select public.set_purchases_part(pg_temp.trip(2), pg_temp.ids('Segunda'), pg_temp.city(1));
delete from public.trip_stops where trip_id = pg_temp.trip(2) and city_id = pg_temp.city(1);
select is(pg_temp.part(2, 'Segunda'), 'city 2', 'a stop deleted: its city says nothing, and the day does');

-- An account that is not a member, and nobody at all.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is_empty('select 1 from public.trip_purchase_parts(pg_temp.trip(5))', 'non-member: no purchase');
select is_empty('select 1 from public.trip_city_spend(pg_temp.trip(5))', 'non-member: no part');
reset role;
set local role anon;
select throws_ok($$select 1 from public.trip_purchase_parts('00000000-0000-0000-0000-000000000005')$$, '42501', null, 'not signed in: no purchase');
select throws_ok($$select 1 from public.trip_city_spend('00000000-0000-0000-0000-000000000005')$$, '42501', null, 'not signed in: no part');
select throws_ok($$select public.set_purchases_part('00000000-0000-0000-0000-000000000005', '{}')$$, '42501', null, 'not signed in: says nothing');
reset role;

select * from finish();
rollback;
