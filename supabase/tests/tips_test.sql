-- The tips of a city, their photos and its cover (migrations 20261221215625_phase5b_tips.sql and 20261222170949_phase8c_covers.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(50);
-- Supabase refuses a delete from SQL; allowed in this transaction only, to try the policy the Storage API goes through.
set local storage.allow_delete_query = 'true';

create temp table t on commit drop as select public.finance_today() as today;
grant select on t to authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bruno Teste');
insert into public.countries (code, name, flag) values ('BR', 'Brasil', '🇧🇷'), ('PT', 'Portugal', '🇵🇹') on conflict (code) do nothing;
-- The old app's bucket exists only on the hosted project.
insert into storage.buckets (id, name, public) values ('tip-photos', 'tip-photos', false) on conflict (id) do nothing;
insert into storage.objects (bucket_id, name) values ('tip-photos', 'old/a.jpg');

select results_eq(
  $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'city-tip-photos'$$,
  $$values (false, 5242880::bigint, '{image/jpeg,image/png,image/webp}'::text[])$$, 'bucket: private, 5 MB, images only');

-- As the first member, under RLS.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);

-- Cities of one name.
insert into public.cities (id, name, country_code, state_code) values
  ('00000000-0000-0000-0000-0000000000c1', 'Cidade Um', 'PT', null),
  ('00000000-0000-0000-0000-0000000000c2', 'Cidade Dois', 'BR', 'PE'),
  ('00000000-0000-0000-0000-0000000000c3', 'Cidade Tres', 'PT', null),
  ('00000000-0000-0000-0000-0000000000c4', 'Cidade Quatro', 'PT', null),
  ('00000000-0000-0000-0000-0000000000c5', 'Cidade Cinco', 'PT', null);
select lives_ok($$insert into public.cities (id, name, country_code, state_code) values ('00000000-0000-0000-0000-0000000000c6', 'Cidade Dois', 'BR', 'BA')$$,
  'cities: one name in two states');
select throws_ok($$insert into public.cities (name, country_code, state_code) values (' cidade DOIS ', 'BR', 'PE')$$, '23505', null,
  'refused: one name twice in one state');
select throws_ok($$insert into public.cities (name, country_code) values ('CIDADE um', 'PT')$$, '23505', null,
  'refused: one name twice in a country without states');

-- Stops: c1 past and today and ahead twice; c2 ahead, sooner; c3 past only; the others none.
insert into public.trips (id, title) values ('00000000-0000-0000-0000-000000000001', 'Teste viagem');
insert into public.trip_stops (trip_id, city_id, starts_on, ends_on)
select '00000000-0000-0000-0000-000000000001', s.city::uuid, today + s.a, today + s.b
  from t, (values
    ('00000000-0000-0000-0000-0000000000c1', -30, -28),
    ('00000000-0000-0000-0000-0000000000c1', 0, 3),
    ('00000000-0000-0000-0000-0000000000c1', 20, 22),
    ('00000000-0000-0000-0000-0000000000c1', 40, 42),
    ('00000000-0000-0000-0000-0000000000c2', 1, 5),
    ('00000000-0000-0000-0000-0000000000c3', -90, -80)) as s (city, a, b);
select lives_ok($$insert into public.trip_bookings (trip_id, kind, title, starts_at, ends_at)
  values ('00000000-0000-0000-0000-000000000001', 'flight', 'Voo teste', '2030-01-02 18:00', '2030-01-02 09:00')$$,
  'a booking that lands, in local time, before it leaves');

-- Tips: five in c1, one in c3, three in c5.
insert into public.city_tips (id, city_id, title, status, must_see) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000c1', 'beta', 'want', false),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000c1', 'Alfa', 'want', false),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-0000000000c1', 'Zeta', 'want', true),
  ('00000000-0000-0000-0000-0000000000d4', '00000000-0000-0000-0000-0000000000c1', 'Antes', 'done', true),
  ('00000000-0000-0000-0000-0000000000d5', '00000000-0000-0000-0000-0000000000c1', 'Abre', 'done', false),
  ('00000000-0000-0000-0000-0000000000d6', '00000000-0000-0000-0000-0000000000c3', 'Uma', 'done', false);
insert into public.city_tips (city_id, title) select '00000000-0000-0000-0000-0000000000c5', 'Dica ' || n from generate_series(1, 3) n;
select results_eq($$select distinct source, created_by, categories, status from public.city_tips where title = 'Dica 1'$$,
  $$values ('app', '00000000-0000-0000-0000-0000000000a1'::uuid, '{}'::text[], 'want')$$, 'a tip: the defaults');
select throws_ok($$insert into public.city_tips (city_id, title, status) values ('00000000-0000-0000-0000-0000000000c1', 'x', 'maybe')$$, '23514', null, 'refused: an unknown status');
select throws_ok($$insert into public.city_tips (city_id, title, cost) values ('00000000-0000-0000-0000-0000000000c1', 'x', 'free')$$, '23514', null, 'refused: an unknown cost');
select throws_ok($$insert into public.city_tips (city_id, title) values ('00000000-0000-0000-0000-0000000000ff', 'x')$$, '23503', null, 'refused: a city that does not exist');

-- Photos, one of each kind.
insert into public.tip_photos (tip_id, path, thumb_path, bought) values
  ('00000000-0000-0000-0000-0000000000d1', 'tips/d1/a.jpg', 'tips/d1/a-320.jpg', true),
  ('00000000-0000-0000-0000-0000000000d1', 'tips/d1/b.jpg', 'tips/d1/b-320.jpg', false),
  ('00000000-0000-0000-0000-0000000000d5', 'tips/d5/a.jpg', 'tips/d5/a-320.jpg', true);
select lives_ok($$insert into public.tip_photos (tip_id, bucket, path, source) values ('00000000-0000-0000-0000-0000000000d1', 'tip-photos', 'old/a.jpg', 'casa')$$,
  'a photo: an old one, with its file here');
select lives_ok($$insert into public.tip_photos (tip_id, bucket, path, legacy_url, source) values ('00000000-0000-0000-0000-0000000000d3', null, null, 'https://example.com/a.jpg', 'casa')$$,
  'a photo: an old one, with only an address');
select throws_ok($$insert into public.tip_photos (tip_id, bucket, path) values ('00000000-0000-0000-0000-0000000000d1', null, null)$$, '23514', null, 'refused: neither a file nor an address');
select throws_ok($$insert into public.tip_photos (tip_id, path) values ('00000000-0000-0000-0000-0000000000d1', null)$$, '23514', null, 'refused: a bucket with no file');
select throws_ok($$insert into public.tip_photos (tip_id, path) values ('00000000-0000-0000-0000-0000000000d2', 'tips/d1/a.jpg')$$, '23505', null, 'refused: one file in two rows');
select throws_ok($$update public.tip_photos set legacy_url = null where legacy_url is not null$$, '23514', null, 'refused: an address cleared before there is a file');

-- cities_overview.
select results_eq($$select name || coalesce(' ' || state_code, '') from public.cities_overview()$$,
  $$values ('Cidade Dois PE'), ('Cidade Um'), ('Cidade Cinco'), ('Cidade Tres'), ('Cidade Dois BA'), ('Cidade Quatro')$$,
  'overview: the next visits first, the soonest at the top; then the most tips; then the name');
select results_eq($$select stops, last_visit_on - today, next_visit_on - today, tips, tips_want, tips_done, photos from public.cities_overview(), t where name = 'Cidade Um'$$,
  $$values (4, 0, 20, 5, 3, 2, 5)$$, 'overview: the last visit is the last stop that started, today included; the next is the soonest ahead');
select results_eq($$select stops, last_visit_on, next_visit_on - today, tips, photos from public.cities_overview(), t where name = 'Cidade Dois' and state_code = 'PE'$$,
  $$values (1, null::date, 1, 0, 0)$$, 'overview: a city only ahead');
select results_eq($$select last_visit_on - today, next_visit_on, tips_want, tips_done, country, flag from public.cities_overview(), t where name = 'Cidade Tres'$$,
  $$values (-90, null::date, 0, 1, 'Portugal', '🇵🇹')$$, 'overview: a city only in the past');
select results_eq($$select stops, last_visit_on, next_visit_on, tips_want from public.cities_overview() where name = 'Cidade Cinco'$$,
  $$values (0, null::date, null::date, 3)$$, 'overview: a city with no stop');

-- city_tips_overview.
select results_eq($$select title, photos, photos_bought from public.city_tips_overview('00000000-0000-0000-0000-0000000000c1')$$,
  $$values ('Zeta', 1, 0), ('Alfa', 0, 0), ('beta', 3, 1), ('Antes', 0, 0), ('Abre', 1, 1)$$,
  'tips: to do first, the must-sees first, then by title, case ignored; both photo counts');
select is_empty($$select 1 from public.city_tips_overview('00000000-0000-0000-0000-0000000000c4')$$, 'tips: none in a city without any');

-- Storage, as the member.
select lives_ok($$insert into storage.objects (bucket_id, name) values ('city-tip-photos', 'tips/d1/a.jpg')$$, 'storage: a member adds a file');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('tip-photos', 'old/b.jpg')$$, '42501', null, 'storage: nobody adds to the old bucket');

-- A signed-in user who is not a member.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is((select count(*) from public.city_tips) + (select count(*) from public.tip_photos) + (select count(*) from public.cities_overview())
        + (select count(*) from public.city_tips_overview('00000000-0000-0000-0000-0000000000c1')), 0::bigint, 'non-member: sees nothing');
select throws_ok($$insert into public.city_tips (city_id, title) values ('00000000-0000-0000-0000-0000000000c1', 'x')$$, '42501', null, 'non-member: adds no tip');
select throws_ok($$insert into public.tip_photos (tip_id, path) values ('00000000-0000-0000-0000-0000000000d1', 'x')$$, '42501', null, 'non-member: adds no photo');
with a as (update public.city_tips set title = 'x' returning 1), b as (delete from public.tip_photos returning 1)
select is((select count(*) from a) + (select count(*) from b), 0::bigint, 'non-member: changes and deletes nothing');
select is((select count(*) from storage.objects where bucket_id in ('city-tip-photos', 'tip-photos')), 0::bigint, 'storage: a non-member sees no file in either bucket');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('city-tip-photos', 'tips/d1/x.jpg')$$, '42501', null, 'storage: a non-member adds none');
with gone as (delete from storage.objects where bucket_id in ('city-tip-photos', 'tip-photos') returning 1)
select is((select count(*) from gone), 0::bigint, 'storage: a non-member removes none');

-- Signed out.
set local role anon;
select throws_ok($$select 1 from public.city_tips$$, '42501', null, 'signed out: no access to the tips');
select throws_ok($$select 1 from public.tip_photos$$, '42501', null, 'signed out: no access to the photos');
select throws_ok($$select public.cities_overview()$$, '42501', null, 'signed out: no overview');

-- The other member shares everything.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a2", "role": "authenticated"}', true);
with done as (update public.city_tips set status = 'done' where title = 'beta' returning 1)
select is((select count(*) from done), 1::bigint, 'the other member marks a tip as done');
select is((select tips_done from public.cities_overview() where name = 'Cidade Um'), 3, 'and the count follows');
select is((select count(*) from storage.objects where bucket_id in ('city-tip-photos', 'tip-photos')), 2::bigint, 'storage: the other member reads both buckets');
with gone as (delete from storage.objects where bucket_id in ('city-tip-photos', 'tip-photos') returning 1)
select is((select count(*) from gone), 2::bigint, 'storage: and removes from both');

-- The cover of a city.
select throws_ok($$update public.cities set cover_path = 'covers/a.jpg' where name = 'Cidade Um'$$, '23514', null, 'cover: refused without its thumbnail');
select throws_ok($$update public.cities set cover_thumb_path = 'covers/a-480.jpg' where name = 'Cidade Um'$$, '23514', null, 'cover: refused, a thumbnail alone');
select throws_ok($$update public.cities set cover_source_url = 'https://example.test/a' where name = 'Cidade Um'$$, '23514', null, 'cover: refused, a source without a file');
select throws_ok($$update public.cities set cover_path = 'covers/a.jpg', cover_thumb_path = 'covers/a-480.jpg', cover_source_url = 'https://example.test/a' where name = 'Cidade Um'$$,
  '23514', null, 'cover: refused, a source without a credit');
select throws_ok($$update public.cities set cover_source_url = 'https://example.test/a', cover_credit = 'Autor' where name = 'Cidade Um'$$, '23514', null, 'cover: refused, a source and a credit without a file');
select lives_ok($$update public.cities set cover_path = 'covers/a.jpg', cover_thumb_path = 'covers/a-480.jpg' where name = 'Cidade Um'$$, 'cover: a file of a member, without credit');
select lives_ok($$update public.cities set cover_credit = 'Autor', cover_source_url = 'https://example.test/a' where name = 'Cidade Um'$$, 'cover: a file with its credit and source');
select lives_ok($$update public.cities set cover_photo_id = (select p.id from public.tip_photos p join public.city_tips t on t.id = p.tip_id where t.title = 'beta' limit 1) where name = 'Cidade Um'$$,
  'cover: one of the photos of its tips');

-- Deleting.
delete from public.city_tips where title = 'beta';
select results_eq($$select cover_photo_id, cover_path from public.cities where name = 'Cidade Um'$$, $$values (null::uuid, 'covers/a.jpg')$$, 'cover: a photo that is deleted leaves it, and the city stays');
select results_eq($$select tip_id from public.tip_photos order by tip_id$$,
  $$values ('00000000-0000-0000-0000-0000000000d3'::uuid), ('00000000-0000-0000-0000-0000000000d5'::uuid)$$, 'deleting a tip deletes its photos, and only them');
select throws_ok($$delete from public.cities where name = 'Cidade Cinco'$$, '23503', null, 'refused: deleting a city that has a tip');
select lives_ok($$delete from public.cities where name = 'Cidade Quatro'$$, 'a city with no stop and no tip is deleted');

select * from finish();
rollback;
