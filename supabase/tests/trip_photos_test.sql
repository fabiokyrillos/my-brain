-- The album of a trip (migration 20261230054039_phase65_trip_photos.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(34);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b2', 'Beto Teste');
insert into public.trips (id, title) values
  ('00000000-0000-0000-0000-000000000001', 'Teste um'),
  ('00000000-0000-0000-0000-000000000002', 'Teste dois');
-- The photo `n` of a trip, as the app names its files.
create function pg_temp.add_photo(trip text, n text) returns void language sql as
$$ insert into public.trip_photos (trip_id, path, thumb_path, size_bytes) values (trip::uuid, 'viagens/' || trip || '/' || n || '.jpg', 'viagens/' || trip || '/' || n || '-320.jpg', 1000) $$;

-- One member sends, and the other sees it.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
select lives_ok($$select pg_temp.add_photo('00000000-0000-0000-0000-000000000001', 'a')$$, 'one member adds a photo');
select is((select created_by from public.trip_photos), '00000000-0000-0000-0000-0000000000a1'::uuid, 'and it is said who');
select is((select bucket || ' ' || mime_type from public.trip_photos), 'city-tip-photos image/jpeg', 'in the bucket of the tips');

select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000b2", "role": "authenticated"}', true);
select is((select count(*)::int from public.trip_photos), 1, 'the other member sees it');

-- What a row may say.
select throws_ok($$insert into public.trip_photos (trip_id, path, thumb_path) values ('00000000-0000-0000-0000-000000000001', 'viagens/00000000-0000-0000-0000-000000000002/x.jpg', 'viagens/00000000-0000-0000-0000-000000000001/x-320.jpg')$$,
  '23514', null, 'a file in the folder of another trip is refused');
select throws_ok($$insert into public.trip_photos (trip_id, path, thumb_path) values ('00000000-0000-0000-0000-000000000001', 'viagens/00000000-0000-0000-0000-000000000001/x.jpg', 'viagens/00000000-0000-0000-0000-000000000002/x-320.jpg')$$,
  '23514', null, 'and so is a small copy there');
select throws_ok($$insert into public.trip_photos (trip_id, path, thumb_path) values ('00000000-0000-0000-0000-000000000001', 'covers/viagens/00000000-0000-0000-0000-000000000001/x.jpg', 'viagens/00000000-0000-0000-0000-000000000001/x-320.jpg')$$,
  '23514', null, 'the file of a cover is refused');
select throws_ok($$insert into public.trip_photos (trip_id, bucket, path, thumb_path) values ('00000000-0000-0000-0000-000000000001', 'place-photos', 'viagens/00000000-0000-0000-0000-000000000001/x.jpg', 'viagens/00000000-0000-0000-0000-000000000001/x-320.jpg')$$,
  '23514', null, 'another bucket is refused');
select throws_ok($$select pg_temp.add_photo('00000000-0000-0000-0000-000000000001', 'a')$$, '23505', null, 'one file is of one photo');
select throws_ok($$insert into public.trip_photos (trip_id, path, thumb_path, size_bytes) values ('00000000-0000-0000-0000-000000000001', 'viagens/00000000-0000-0000-0000-000000000001/y.jpg', 'viagens/00000000-0000-0000-0000-000000000001/y-320.jpg', 0)$$,
  '23514', null, 'an empty file is refused');
select throws_ok($$select pg_temp.add_photo('00000000-0000-0000-0000-000000000009', 'a')$$, '23503', null, 'a trip that is not there has no photos');

-- Only the caption can be changed, by either of them.
select lives_ok($$update public.trip_photos set caption = 'A praia'$$, 'the other member writes a caption');
select is((select caption from public.trip_photos), 'A praia', 'and it is kept');
select throws_ok($$update public.trip_photos set caption = ''$$, '23514', null, 'an empty caption is refused');
select throws_ok($$update public.trip_photos set caption = repeat('a', 301)$$, '23514', null, 'and one that is too long');
select throws_ok($$update public.trip_photos set path = path || 'x'$$, '42501', null, 'a path is never changed');
select throws_ok($$update public.trip_photos set trip_id = '00000000-0000-0000-0000-000000000002'$$, '42501', null, 'nor the trip');
select throws_ok($$update public.trip_photos set created_at = now()$$, '42501', null, 'nor when it was sent');

-- Thirty in a trip, whoever sends.
select lives_ok($$select pg_temp.add_photo('00000000-0000-0000-0000-000000000001', 'n' || n) from generate_series(2, 30) n$$, 'thirty go in');
select throws_ok($$select pg_temp.add_photo('00000000-0000-0000-0000-000000000001', 'n31')$$, '23514', 'a trip has at most 30 photos', 'the next one is refused');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
select throws_ok($$select pg_temp.add_photo('00000000-0000-0000-0000-000000000001', 'n32')$$, '23514', 'a trip has at most 30 photos', 'to the other member too');
select is((select count(*)::int from public.trip_photos), 30, 'and there are thirty');
-- As far as one session can say it: who sends holds the lock of that trip until the end, and the next one waits for it.
select is((select count(*)::int from pg_locks where locktype = 'advisory' and pid = pg_backend_pid() and granted
    and ((classid::bigint << 32) | objid::bigint) = hashtextextended('trip_photos:00000000-0000-0000-0000-000000000001', 0)), 1, 'two at once wait for each other');
select lives_ok($$select pg_temp.add_photo('00000000-0000-0000-0000-000000000002', 'a')$$, 'another trip has its own room');
select lives_ok($$delete from public.trip_photos where created_by = '00000000-0000-0000-0000-0000000000b2' and path like '%/n30.jpg'$$, 'a member deletes the photo of the other');
select lives_ok($$select pg_temp.add_photo('00000000-0000-0000-0000-000000000001', 'n33')$$, 'and there is room again');

-- Who is no member.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is((select count(*)::int from public.trip_photos), 0, 'who is no member sees nothing');
select throws_ok($$select pg_temp.add_photo('00000000-0000-0000-0000-000000000002', 'z')$$, '42501', null, 'adds nothing');
update public.trip_photos set caption = 'não';
delete from public.trip_photos;
reset role;
select is((select count(*)::int from public.trip_photos where caption is distinct from 'não'), 31, 'and changes and deletes nothing');
set local role anon;
select throws_ok($$select count(*) from public.trip_photos$$, '42501', null, 'anon is refused');
select throws_ok($$delete from public.trip_photos$$, '42501', null, 'also to delete');
reset role;

-- With its trip.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
select lives_ok($$delete from public.trips where id = '00000000-0000-0000-0000-000000000001'$$, 'a trip with an album is deleted');
select is((select count(*)::int from public.trip_photos where trip_id = '00000000-0000-0000-0000-000000000001'), 0, 'and its rows go');
select is((select count(*)::int from public.trip_photos), 1, 'those of the other stay');

select * from finish();
rollback;
