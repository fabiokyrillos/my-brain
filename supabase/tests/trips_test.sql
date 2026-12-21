-- Trips and the countries and states visited (migration 20261221203703_phase5a_trips.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(45);

create temp table t on commit drop as select public.finance_today() as today;
grant select on t to authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste');
-- In supabase/seed.sql too: the test does not depend on it.
insert into public.countries (code, name, flag) values
  ('BR', 'Brasil', '🇧🇷'), ('PT', 'Portugal', '🇵🇹'), ('ES', 'Espanha', '🇪🇸'), ('JP', 'Japão', '🇯🇵'), ('CL', 'Chile', '🇨🇱')
on conflict (code) do nothing;

-- As the member, under RLS.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);

-- Cities.
insert into public.cities (id, name, country_code, state_code) values
  ('00000000-0000-0000-0000-0000000000c1', 'Cidade Um', 'PT', null),
  ('00000000-0000-0000-0000-0000000000c2', 'Cidade Dois', 'ES', null),
  ('00000000-0000-0000-0000-0000000000c3', 'Cidade Tres', 'BR', 'PE'),
  ('00000000-0000-0000-0000-0000000000c4', 'Cidade Quatro', 'JP', null),
  ('00000000-0000-0000-0000-0000000000c5', 'Cidade Cinco', 'PT', null);
select throws_ok($$insert into public.cities (name, country_code) values (' cidade UM ', 'PT')$$, '23505', null,
  'cities: one per name and country, case and spaces ignored');
select lives_ok($$insert into public.cities (name, country_code) values ('Cidade Um', 'ES')$$, 'cities: the same name in another country');
select throws_ok($$insert into public.cities (name, country_code, state_code) values ('Cidade Seis', 'PT', 'PE')$$, '23514', null,
  'cities: a state only in Brazil');
select throws_ok($$insert into public.cities (name, country_code) values ('Cidade Sete', 'ZZ')$$, '23503', null,
  'cities: the country is one of the list');

-- trips_overview.
insert into public.trips (id, title) values
  ('00000000-0000-0000-0000-000000000001', 'Teste passada'),
  ('00000000-0000-0000-0000-000000000002', 'Teste mais antiga'),
  ('00000000-0000-0000-0000-000000000003', 'Teste agora'),
  ('00000000-0000-0000-0000-000000000004', 'Teste amanha'),
  ('00000000-0000-0000-0000-000000000005', 'Teste depois'),
  ('00000000-0000-0000-0000-000000000006', 'Teste sem datas');
insert into public.trip_stops (trip_id, city_id, starts_on, ends_on)
select s.trip::uuid, s.city::uuid, today + s.a, today + s.b
  from t, (values
    -- Past: three stops written out of order, two in one country, one inside another, one city twice.
    ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c2', -25, -21),
    ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', -30, -26),
    ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c5', -28, -28),
    ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', -20, -20),
    ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c1', -400, -399),
    ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000c3', 0, 2),
    ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000000c4', 1, 1),
    ('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-0000000000c4', 40, 49)
  ) as s (trip, city, a, b);
insert into public.trip_bookings (trip_id, kind, title, starts_at, ends_at) values
  ('00000000-0000-0000-0000-000000000005', 'flight', 'Voo teste', '2030-01-02 08:30', '2030-01-02 11:05'),
  ('00000000-0000-0000-0000-000000000005', 'lodging', 'Hotel teste', null, null);
insert into public.trip_checklist_items (trip_id, title, category, position, is_done, done_by, done_at) values
  ('00000000-0000-0000-0000-000000000001', 'Item um', 'Grupo A', 1, true, auth.uid(), now()),
  ('00000000-0000-0000-0000-000000000001', 'Item dois', 'Grupo A', 2, false, null, null),
  ('00000000-0000-0000-0000-000000000001', 'Item tres', 'Grupo B', 3, true, auth.uid(), now()),
  ('00000000-0000-0000-0000-000000000001', 'Item quatro', 'Grupo C', 4, false, null, null),
  ('00000000-0000-0000-0000-000000000001', 'Item cinco', null, 5, false, null, null);

select results_eq($$select title from public.trips_overview()$$,
  $$values ('Teste agora'), ('Teste amanha'), ('Teste depois'), ('Teste passada'), ('Teste mais antiga'), ('Teste sem datas')$$,
  'overview: ongoing, upcoming by date, past newest first, undated');
select results_eq($$select status from public.trips_overview()$$,
  $$values ('ongoing'), ('upcoming'), ('upcoming'), ('past'), ('past'), ('undated')$$, 'overview: the status of each');
select results_eq($$select days, days_until from public.trips_overview()$$,
  $$values (3, null::integer), (1, 1), (10, 40), (11, null), (2, null), (null, null)$$,
  'overview: the length with both ends in, and the days left only for one to come');
select results_eq($$select starts_on - today, ends_on - today from public.trips_overview(), t where title = 'Teste passada'$$,
  $$values (-30, -20)$$, 'overview: from the first day of any stop to the last');
select results_eq($$select cities, countries, stops from public.trips_overview() where title = 'Teste passada'$$,
  $$values ('{Cidade Um,Cidade Cinco,Cidade Dois}'::text[], '{Portugal,Espanha}'::text[], 4)$$,
  'overview: cities and countries once each, in order of first day; every stop counted');
select results_eq($$select starts_on, ends_on, cities, countries, stops from public.trips_overview() where title = 'Teste sem datas'$$,
  $$values (null::date, null::date, '{}'::text[], '{}'::text[], 0)$$, 'overview: a trip with no stop');
select results_eq($$select bookings, checklist_total, checklist_done from public.trips_overview() where title in ('Teste passada', 'Teste depois') order by title$$,
  $$values (2, 0, 0), (0, 5, 2)$$, 'overview: bookings, items and items done');
update public.trip_stops set ends_on = (select today from t), starts_on = (select today - 5 from t)
 where trip_id = '00000000-0000-0000-0000-000000000003';
select is((select status from public.trips_overview() where title = 'Teste agora'), 'ongoing', 'overview: the last day is still ongoing');
update public.trip_stops set starts_on = (select today from t), ends_on = (select today + 2 from t)
 where trip_id = '00000000-0000-0000-0000-000000000003';

-- Booking times have no zone: what goes in comes out, whatever the session's zone.
set local time zone 'Asia/Tokyo';
select is((select starts_at::text from public.trip_bookings where title = 'Voo teste'), '2030-01-02 08:30:00', 'bookings: the time as typed');
set local time zone 'UTC';
select lives_ok($$insert into public.trip_bookings (trip_id, title, starts_at, ends_at)
  values ('00000000-0000-0000-0000-000000000005', 'x', '2030-01-02 08:30', '2030-01-02 08:29')$$,
  'bookings: one may land, in local time, before it leaves');

-- visited_overview.
select is_empty($$select 1 from public.visited_overview() where code = 'JP'$$, 'visited: a trip that starts tomorrow marks nothing');
select results_eq($$select kind, code, name, first_on - today, by_trip, marked from public.visited_overview(), t$$,
  $$values ('country', 'BR', 'Brasil', 0, true, false), ('country', 'ES', 'Espanha', -25, true, false),
           ('country', 'PT', 'Portugal', -400, true, false), ('state', 'PE', null, 0, true, false)$$,
  'visited: one that started today marks its country, and its state in Brazil only; the first day of all');
select is((select flag from public.visited_overview() where code = 'PT'), '🇵🇹', 'visited: the flag of a country');
insert into public.visited_marks (kind, code, visited_on) values
  ('country', 'PT', (select today - 900 from t)),
  ('country', 'ES', (select today - 1 from t)),
  ('country', 'BR', null),
  ('country', 'CL', null),
  ('state', 'CE', (select today - 50 from t));
select results_eq($$select code, first_on - today, by_trip, marked from public.visited_overview(), t$$,
  $$values ('BR', 0, true, true), ('CL', null::integer, false, true), ('ES', -25, true, true), ('PT', -900, true, true),
           ('CE', -50, false, true), ('PE', 0, true, false)$$,
  'visited: both ways, the earlier day of the two; a mark with no date');
select throws_ok($$insert into public.visited_marks (kind, code) values ('country', 'CL')$$, '23505', null, 'marks: one per place');
delete from public.visited_marks where code in ('PT', 'CL');
select results_eq($$select code, marked from public.visited_overview() where code in ('PT', 'CL')$$, $$values ('PT', false)$$,
  'visited: without its mark, a place stays only when a trip reached it');

-- copy_trip_checklist.
select is(public.copy_trip_checklist('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', '{Grupo A,Grupo B}'), 3,
  'copy: two groups, and how many came');
select results_eq($$select title, category, position from public.trip_checklist_items where trip_id = '00000000-0000-0000-0000-000000000005' order by position$$,
  $$values ('Item um', 'Grupo A', 1), ('Item dois', 'Grupo A', 2), ('Item tres', 'Grupo B', 3)$$, 'copy: the items with their group and order');
select is((select count(*) from public.trip_checklist_items where trip_id = '00000000-0000-0000-0000-000000000005'
            and (is_done or done_by is not null or done_at is not null)), 0::bigint, 'copy: nothing ticked');
select is(public.copy_trip_checklist('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', '{""}'), 1, 'copy: the items with no group');
select is((select title from public.trip_checklist_items where trip_id = '00000000-0000-0000-0000-000000000005' and category is null), 'Item cinco',
  'copy: only those');
select is(public.copy_trip_checklist('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000005', '{}'), 0, 'copy: no group chosen, nothing copied');
insert into public.trip_checklist_items (trip_id, title) values ('00000000-0000-0000-0000-000000000006', ' ITEM um ');
select is(public.copy_trip_checklist('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006'), 4,
  'copy: everything, but a title already there in other letter case');
select is(public.copy_trip_checklist('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006'), 0, 'copy: a second time adds nothing');
select is((select count(*) from public.trip_checklist_items where trip_id = '00000000-0000-0000-0000-000000000001' and is_done), 2::bigint,
  'copy: the trip it came from stays as it was');
select throws_ok($$insert into public.trip_checklist_items (trip_id, title) values ('00000000-0000-0000-0000-000000000006', 'item DOIS')$$, '23505', null,
  'checklist: one item per title in a trip, case ignored');

-- Stops, and what goes with a trip.
select throws_ok($$insert into public.trip_stops (trip_id, city_id, starts_on, ends_on)
  select '00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-0000000000c1', today, today - 1 from t$$, '23514', null,
  'stops: no end before the start');
select throws_ok($$delete from public.cities where id = '00000000-0000-0000-0000-0000000000c4'$$, '23503', null, 'cities: one with a stop is not deleted');
delete from public.trips where id = '00000000-0000-0000-0000-000000000005';
select is((select count(*) from public.trip_stops where trip_id = '00000000-0000-0000-0000-000000000005')
        + (select count(*) from public.trip_bookings where trip_id = '00000000-0000-0000-0000-000000000005')
        + (select count(*) from public.trip_checklist_items where trip_id = '00000000-0000-0000-0000-000000000005'), 0::bigint,
  'trips: the stops, the bookings and the checklist go with it');
select isnt_empty($$select 1 from public.cities where id = '00000000-0000-0000-0000-0000000000c4'$$, 'trips: the city stays');
delete from public.trips where id = '00000000-0000-0000-0000-000000000004';
select lives_ok($$delete from public.cities where id = '00000000-0000-0000-0000-0000000000c4'$$, 'cities: one with no stop is deleted');

-- countries: read by a member, written by nobody.
select isnt_empty($$select 1 from public.countries where code = 'PT'$$, 'countries: a member reads the list');
select throws_ok($$insert into public.countries (code, name) values ('ZZ', 'Teste')$$, '42501', null, 'countries: a member adds none');
select throws_ok($$update public.countries set name = 'Teste'$$, '42501', null, 'countries: a member changes none');
select throws_ok($$delete from public.countries$$, '42501', null, 'countries: a member deletes none');

-- Somebody who is no member.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is((select count(*) from public.countries) + (select count(*) from public.cities) + (select count(*) from public.trips)
        + (select count(*) from public.trip_stops) + (select count(*) from public.trip_bookings)
        + (select count(*) from public.trip_checklist_items) + (select count(*) from public.visited_marks), 0::bigint, 'a non-member sees no row');
select is_empty($$select 1 from public.trips_overview()$$, 'a non-member sees no trip');
select is_empty($$select 1 from public.visited_overview()$$, 'a non-member sees no place visited');
select is(public.copy_trip_checklist('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'), 0, 'a non-member copies nothing');
select throws_ok($$insert into public.trips (title) values ('x')$$, '42501', null, 'a non-member writes no trip');
select throws_ok($$insert into public.visited_marks (kind, code) values ('country', 'CL')$$, '42501', null, 'a non-member marks nothing');

select * from finish();
rollback;
