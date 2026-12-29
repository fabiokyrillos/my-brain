-- The photo of a trip (migration 20261229124657_phase62_trip_cover.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(23);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b2', 'Beto Teste');
insert into public.countries (code, name, flag) values ('PT', 'Portugal', '🇵🇹') on conflict (code) do nothing;
insert into public.cities (id, name, country_code) values ('00000000-0000-0000-0000-0000000000c1', 'Cidade Um', 'PT');
insert into public.trips (id, title) values
  ('00000000-0000-0000-0000-000000000001', 'Teste um'),
  ('00000000-0000-0000-0000-000000000002', 'Teste dois');
insert into public.trip_stops (trip_id, city_id, starts_on, ends_on)
values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', public.finance_today() + 5, public.finance_today() + 7);

-- Each member sets, reads and clears.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
-- What trips_overview says before any trip has a photo.
create temp table asked on commit drop as select to_jsonb(o) as trip from public.trips_overview() o;
select is((select count(*)::int from asked), 2, 'trips_overview: both trips');

select lives_ok($$update public.trips set cover_path = 'covers/viagens/' || id || '/a.jpg', cover_thumb_path = 'covers/viagens/' || id || '/a-480.jpg' where title = 'Teste um'$$,
  'one member gives a trip its photo');
select is((select cover_path from public.trips where title = 'Teste um'), 'covers/viagens/00000000-0000-0000-0000-000000000001/a.jpg', 'and reads it');
select is((select cover_path from public.trips where title = 'Teste dois'), null, 'the other trip has none');
select set_eq($$select to_jsonb(o) from public.trips_overview() o$$, $$select trip from asked$$, 'trips_overview gives what it gave');
select lives_ok($$update public.trips set title = 'Teste um outro' where title = 'Teste um'$$, 'a trip with a photo is renamed');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000b2", "role": "authenticated"}', true);
select is((select cover_thumb_path from public.trips where id = '00000000-0000-0000-0000-000000000001'),
  'covers/viagens/00000000-0000-0000-0000-000000000001/a-480.jpg', 'the other member reads it');
select lives_ok($$update public.trips set cover_path = 'covers/viagens/' || id || '/b.jpg', cover_thumb_path = 'covers/viagens/' || id || '/b-480.jpg' where id = '00000000-0000-0000-0000-000000000001'$$,
  'and changes it');
select lives_ok($$update public.trips set cover_path = null, cover_thumb_path = null where id = '00000000-0000-0000-0000-000000000001'$$, 'and takes it away');
select is((select cover_path from public.trips where id = '00000000-0000-0000-0000-000000000001'), null, 'it is gone');

-- What a pair may be.
select throws_ok($$update public.trips set cover_path = 'covers/viagens/' || id || '/a.jpg' where title = 'Teste dois'$$, '23514', null, 'half a pair: the photo alone is refused');
select throws_ok($$update public.trips set cover_thumb_path = 'covers/viagens/' || id || '/a-480.jpg' where title = 'Teste dois'$$, '23514', null, 'half a pair: the small copy alone is refused');
select throws_ok($$update public.trips set cover_path = 'covers/viagens/00000000-0000-0000-0000-000000000001/a.jpg', cover_thumb_path = 'covers/viagens/00000000-0000-0000-0000-000000000001/a-480.jpg' where title = 'Teste dois'$$,
  '23514', null, 'the path of another trip is refused');
select throws_ok($$update public.trips set cover_path = 'covers/viagens/' || id || '/a.jpg', cover_thumb_path = 'covers/viagens/00000000-0000-0000-0000-000000000001/a-480.jpg' where title = 'Teste dois'$$,
  '23514', null, 'and so is its small copy alone');
select throws_ok($$update public.trips set cover_path = 'covers/a.jpg', cover_thumb_path = 'covers/a-480.jpg' where title = 'Teste dois'$$, '23514', null, 'a path elsewhere is refused');
select throws_ok($$update public.trips set cover_path = 'tips/covers/viagens/' || id || '/a.jpg', cover_thumb_path = 'tips/covers/viagens/' || id || '/a-480.jpg' where title = 'Teste dois'$$,
  '23514', null, 'and one that only ends well');
select throws_ok($$update public.trips set cover_path = '', cover_thumb_path = '' where title = 'Teste dois'$$, '23514', null, 'an empty one is refused');
select lives_ok($$update public.trips set cover_path = 'covers/viagens/' || id || '/c.jpg', cover_thumb_path = 'covers/viagens/' || id || '/c-480.jpg' where title = 'Teste dois'$$,
  'a trip with no stop has a photo too');

-- Who is no member.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is((select count(*)::int from public.trips), 0, 'who is no member reads no trip');
update public.trips set cover_path = null, cover_thumb_path = null;
reset role;
select is((select cover_path from public.trips where title = 'Teste dois'), 'covers/viagens/00000000-0000-0000-0000-000000000002/c.jpg', 'and takes no photo away');

set local role anon;
select set_config('request.jwt.claims', '{"role": "anon"}', true);
select throws_ok($$select cover_path from public.trips$$, '42501', null, 'anon reads none');
select throws_ok($$update public.trips set cover_path = null, cover_thumb_path = null$$, '42501', null, 'and changes none');

reset role;
delete from public.trips where title = 'Teste dois';
select is((select count(*)::int from public.trips where title = 'Teste dois'), 0, 'a trip with a photo is deleted');

select * from finish();
rollback;
