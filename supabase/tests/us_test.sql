-- Moments and places (migration 20261221172317_phase4b_us.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(47);

create temp table t on commit drop as select public.finance_today() as today;
grant select on t to authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bruno Teste');

-- As the first member, under RLS.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);

-- moment_counts. Every row is written now: only happened_on puts it in 1991 or 1992.
insert into public.moments (title, happened_on, marked_by, in_pot_at) values
  ('Teste um', '1991-01-01', '00000000-0000-0000-0000-0000000000a1', now()),
  ('Teste dois', '1991-12-31', '00000000-0000-0000-0000-0000000000a1', null),
  ('Teste tres', '1991-06-10', '00000000-0000-0000-0000-0000000000a1', null),
  ('Teste quatro', '1991-06-11', '00000000-0000-0000-0000-0000000000a2', null),
  ('Teste cinco', '1991-06-12', null, null),
  ('Teste seis', '1992-01-01', null, null);
select results_eq(
  $$select * from public.moment_counts(1991)$$,
  $$values ('Ana Teste', 3, 1), ('Bruno Teste', 1, 0), ('Casal', 1, 0)$$,
  'counts: each member and the couple, with the jar, both ends of the year included');
select results_eq($$select * from public.moment_counts(1992)$$, $$values ('Casal', 1, 0)$$,
  'counts: the year is the one it happened in, not the one it was written in');
select is_empty($$select * from public.moment_counts(1993)$$, 'counts: a year with no moment');

-- draw_moment.
select results_eq($$select title, happened_on, marked_by_name from public.draw_moment(1991)$$,
  $$values ('Teste um', '1991-01-01'::date, 'Ana Teste')$$, 'draw: only what is in the jar');
select is_empty($$select * from public.draw_moment(1992)$$, 'draw: an empty jar');
select results_eq($$select title, marked_by_name from public.draw_moment(1992, false)$$,
  $$values ('Teste seis', 'Casal')$$, 'draw: any moment when asked');
select is((select count(*) from public.draw_moment(1991, false)), 1::bigint, 'draw: one at a time');

-- add_place_visit: a new place.
create temp table v1 on commit drop as
  select * from public.add_place_visit(
    p_place_name => '  Teste Cantina ', p_neighborhood => 'Centro', p_kind => 'bar', p_cuisines => '{Italiana,Massas}',
    p_visited_on => (select today - 10 from t), p_rating => 4, p_notes => '  ', p_companions => 'Carla Teste',
    p_items => '[{"name": " Prato Teste ", "rating": 5, "notes": "bom"}, {"name": "  "}, {"rating": 3}, {"name": "Doce Teste", "rating": ""}]',
    p_source => 'whatsapp');
select results_eq($$select v1.place, place_created, visited_on - today from v1, t$$, $$values ('Teste Cantina', true, -10)$$,
  'visit: a new place is created, its name trimmed');
select results_eq(
  $$select kind, cuisines, neighborhood, wants_to_go, created_by from public.places where id = (select place_id from v1)$$,
  $$values ('bar', '{Italiana,Massas}'::text[], 'Centro', false, '00000000-0000-0000-0000-0000000000a1'::uuid)$$,
  'visit: the new place keeps its kind, cuisines and neighbourhood');
select results_eq($$select rating, notes, companions, source from public.place_visits where id = (select visit_id from v1)$$,
  $$values (4.0, null::text, 'Carla Teste', 'whatsapp')$$, 'visit: its own fields, an empty note left out');
select results_eq(
  $$select name, rating, notes from public.visit_items where visit_id = (select visit_id from v1) order by name$$,
  $$values ('Doce Teste', null::numeric, null::text), ('Prato Teste', 5.0, 'bom')$$,
  'visit: its dishes, those with an empty name skipped');

-- An existing place, by name with other letter case, then by id.
create temp table v2 on commit drop as
  select * from public.add_place_visit(p_place_name => 'TESTE cantina', p_rating => 4.5);
select results_eq($$select v2.place_id = v1.place_id, v2.place, v2.place_created, v2.visited_on = t.today from v1, v2, t$$,
  $$values (true, 'Teste Cantina', false, true)$$, 'visit: the place is found with other letter case; today by default');
select is((select place_created from public.add_place_visit(p_place_id => (select place_id from v1), p_visited_on => (select today - 1 from t))),
  false, 'visit: the place by its id, no rating');

-- Two places of one name.
select is((select place_created from public.add_place_visit(p_place_name => 'Teste Cantina', p_neighborhood => 'Praia', p_rating => 2)),
  true, 'visit: the same name in another neighbourhood is another place');
select throws_ok($$select public.add_place_visit(p_place_name => 'teste cantina')$$,
  'P0001', 'more than one place is called teste cantina; say the neighbourhood', 'refused: two places and no neighbourhood');
select is((select place_id from public.add_place_visit(p_place_name => 'teste cantina', p_neighborhood => ' CENTRO ', p_visited_on => (select today - 20 from t), p_rating => 4.5)),
  (select place_id from v1), 'visit: the neighbourhood tells them apart');
select throws_ok($$insert into public.places (name, neighborhood) values ('teste CANTINA', 'praia')$$,
  '23505', null, 'refused: a second place with that name and neighbourhood');

-- Quero ir.
insert into public.places (name, kind, cuisines, wants_to_go) values ('Teste Desejo', 'restaurant', '{Japonesa}', true);
select results_eq($$select name, visits, last_visited_on, average_rating from public.places_overview(p_wishlist => true) where name like 'Teste%'$$,
  $$values ('Teste Desejo', 0, null::date, null::numeric)$$, 'overview: a place to go has no figures');
select is((select place_created from public.add_place_visit(p_place_name => 'Teste Desejo', p_visited_on => (select today - 3 from t))),
  false, 'visit: a place to go is not created again');
select is_empty($$select * from public.places_overview(p_wishlist => true) where name like 'Teste%'$$, 'visit: the place left Quero ir');

-- Refused, and nothing written.
create temp table before on commit drop as
  select (select count(*) from public.places) + (select count(*) from public.place_visits) + (select count(*) from public.visit_items) as n;
select throws_ok($$select public.add_place_visit(p_place_name => 'Teste Novo', p_visited_on => (select today + 1 from t))$$,
  'P0001', 'a visit cannot be in the future', 'refused: a day to come');
select throws_ok($$select public.add_place_visit(p_place_name => 'Teste Novo', p_rating => 5.5)$$, '23514', null, 'refused: a rating over 5');
select throws_ok($$select public.add_place_visit(p_place_name => 'Teste Novo', p_rating => 0.5)$$, '23514', null, 'refused: a rating under 1');
select throws_ok(
  $$select public.add_place_visit(p_place_name => 'Teste Novo', p_items => '[{"name": "Prato certo"}, {"name": "Prato errado", "rating": 6}]')$$,
  '23514', null, 'refused: a dish rated over 5');
select throws_ok($$select public.add_place_visit(p_place_name => '  ')$$, 'P0001', 'a visit needs a place', 'refused: no place');
select throws_ok($$select public.add_place_visit(p_place_id => '00000000-0000-0000-0000-0000000000ff')$$,
  'P0001', 'place not found', 'refused: a place that does not exist');
select is(
  (select count(*) from public.places) + (select count(*) from public.place_visits) + (select count(*) from public.visit_items),
  (select n from before), 'refused: nothing written, not even the place');

-- places_overview. Teste Cantina (Centro): 4, 4.5, 4.5 and one visit with no rating.
select results_eq(
  $$select visits, last_visited_on - today, average_rating, has_pin from public.places_overview('Centro'), t where name = 'Teste Cantina'$$,
  $$values (4, 0, 4.3, false)$$, 'overview: visits, the last one, and the average of the rated ones with one decimal');
update public.places set latitude = 1, longitude = 2 where name = 'Teste Desejo';
select results_eq($$select has_pin, average_rating from public.places_overview('teste desejo')$$, $$values (true, null::numeric)$$,
  'overview: searched by name, case ignored; a pin; no average without a rating');
select results_eq($$select neighborhood from public.places_overview('prai') where name like 'Teste%'$$, $$values ('Praia')$$,
  'overview: searched by neighbourhood');
select results_eq($$select name from public.places_overview('japon') where name like 'Teste%'$$, $$values ('Teste Desejo')$$,
  'overview: searched by cuisine');
select results_eq($$select neighborhood from public.places_overview(p_kind => 'bar') where name like 'Teste%'$$, $$values ('Centro')$$,
  'overview: filtered by kind');
select is((select count(*) from public.places_overview(p_wishlist => false) where name like 'Teste%'), 3::bigint, 'overview: those not on Quero ir');
select is_empty($$select * from public.places_overview('japon', 'bar', false) where name like 'Teste%'$$, 'overview: the filters add up');
select results_eq($$select name, neighborhood from public.places_overview('  ') where name like 'Teste%' limit 1$$,
  $$values ('Teste Cantina', 'Centro')$$, 'overview: an empty search is no search; the latest visit first');

-- search_visit_items.
select is((select count(*) from public.add_place_visit(p_place_name => 'Teste Desejo', p_visited_on => (select today - 2 from t), p_rating => 3,
  p_items => '[{"name": "prato teste grande", "rating": 3.5}, {"name": "Prato teste sem nota"}]')), 1::bigint, 'visit: with two more dishes');
select results_eq(
  $$select item, item_rating, place, visited_on - today, visit_rating from public.search_visit_items('PRATO TESTE'), t$$,
  $$values ('Prato Teste', 5.0, 'Teste Cantina', -10, 4.0), ('prato teste grande', 3.5, 'Teste Desejo', -2, 3.0),
           ('Prato teste sem nota', null::numeric, 'Teste Desejo', -2, 3.0)$$,
  'dishes: by a word, best first, the unrated last, with the place, the day and the visit''s rating');
select is((select count(*) from public.search_visit_items('prato teste', 1)), 1::bigint, 'dishes: the limit');
select is_empty($$select * from public.search_visit_items('  ')$$, 'dishes: an empty word finds nothing');

-- A signed-in user who is not a member sees and writes nothing.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is(
  (select count(*) from public.moments) + (select count(*) from public.places) + (select count(*) from public.place_visits) +
  (select count(*) from public.visit_items) + (select count(*) from public.places_overview()) +
  (select count(*) from public.moment_counts(1991)) + (select count(*) from public.draw_moment(1991, false)) +
  (select count(*) from public.search_visit_items('teste')),
  0::bigint, 'non-member: sees nothing');
select throws_ok($$insert into public.moments (title, happened_on) values ('X', '1991-01-01')$$, '42501', null, 'non-member: cannot save a moment');
select throws_ok($$select public.add_place_visit(p_place_name => 'Teste X')$$, '42501', null, 'non-member: cannot record a visit');
select throws_ok($$select public.add_place_visit(p_place_id => (select place_id from v1))$$, 'P0001', 'place not found',
  'non-member: cannot record a visit to a place that exists');
with gone as (delete from public.places returning 1)
select is((select count(*) from gone), 0::bigint, 'non-member: deletes nothing');

-- The other member sees and changes the same rows; a place takes its visits and their dishes with it.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a2", "role": "authenticated"}', true);
with done as (update public.moments set in_pot_at = now() where title = 'Teste seis' returning 1)
select is((select count(*) from done), 1::bigint, 'the other member marks the jar');
delete from public.places where id = (select place_id from v1);
select is((select count(*) from public.place_visits where place_id = (select place_id from v1)), 0::bigint, 'deleting a place deletes its visits');
select is((select count(*) from public.visit_items where visit_id = (select visit_id from v1)), 0::bigint, 'and their dishes');

select * from finish();
rollback;
