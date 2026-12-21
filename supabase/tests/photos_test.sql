-- Photos of a visit (migration 20261221185527_phase4c_photos.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(26);
-- Supabase refuses a delete from SQL; allowed in this transaction only, to try the policy the Storage API goes through.
set local storage.allow_delete_query = 'true';

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bruno Teste');

-- The bucket, and what else is open in Storage.
select results_eq(
  $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'place-photos'$$,
  $$values (false, 5242880::bigint, '{image/jpeg,image/png,image/webp}'::text[])$$, 'bucket: private, 5 MB, images only');
select is(
  (select string_agg(cmd || ' ' || roles::text, ', ' order by cmd) from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and policyname like 'place_photos_%'),
  'DELETE {authenticated}, INSERT {authenticated}, SELECT {authenticated}', 'bucket: read, add and remove, for signed-in users only');

-- As the first member, under RLS.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);
create temp table v on commit drop as
  select 1 as n, * from public.add_place_visit(p_place_name => 'Teste Foto', p_neighborhood => 'Centro')
  union all select 2, * from public.add_place_visit(p_place_name => 'Teste Foto', p_neighborhood => 'Centro')
  union all select 3, * from public.add_place_visit(p_place_name => 'Teste Outro');

select lives_ok($$insert into public.visit_photos (visit_id, path, size_bytes)
  select visit_id, 'visits/' || n || '/a.jpg', 1000 from v$$, 'member: adds a photo to each visit');
select results_eq($$select distinct bucket, source, created_by from public.visit_photos$$,
  $$values ('place-photos', 'app', '00000000-0000-0000-0000-0000000000a1'::uuid)$$, 'a photo: the bucket, the source and who added it, by default');
select throws_ok($$insert into public.visit_photos (visit_id, path) select visit_id, 'visits/1/a.jpg' from v where n = 2$$,
  '23505', null, 'refused: one file in two rows');
select lives_ok($$insert into public.visit_photos (visit_id, bucket, path, source) select visit_id, 'experience-photos', 'visits/1/a.jpg', 'casa' from v where n = 1$$,
  'the same path in another bucket is another file');
select throws_ok($$insert into public.visit_photos (visit_id, path, source) select visit_id, 'visits/1/b.jpg', 'web' from v where n = 1$$,
  '23514', null, 'refused: an unknown source');
select throws_ok($$insert into public.visit_photos (visit_id, path, size_bytes) select visit_id, 'visits/1/b.jpg', 0 from v where n = 1$$,
  '23514', null, 'refused: an empty file');
select throws_ok($$insert into public.visit_photos (visit_id, path) values ('00000000-0000-0000-0000-0000000000ff', 'visits/x/b.jpg')$$,
  '23503', null, 'refused: a visit that does not exist');

-- Storage, as the member.
select lives_ok($$insert into storage.objects (bucket_id, name) values ('place-photos', 'visits/1/a.jpg')$$, 'storage: a member adds a file');
select is((select count(*) from storage.objects where bucket_id = 'place-photos' and name = 'visits/1/a.jpg'), 1::bigint, 'storage: and reads it');

-- A signed-in user who is not a member.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is((select count(*) from public.visit_photos), 0::bigint, 'non-member: sees no photo');
select throws_ok($$insert into public.visit_photos (visit_id, path) select visit_id, 'visits/1/c.jpg' from v where n = 1$$,
  '42501', null, 'non-member: cannot add one');
with done as (update public.visit_photos set caption = 'x' returning 1)
select is((select count(*) from done), 0::bigint, 'non-member: changes none');
with gone as (delete from public.visit_photos returning 1)
select is((select count(*) from gone), 0::bigint, 'non-member: deletes none');
select is((select count(*) from storage.objects where bucket_id = 'place-photos'), 0::bigint, 'storage: a non-member sees no file');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('place-photos', 'visits/1/c.jpg')$$, '42501', null,
  'storage: a non-member cannot add one');
with gone as (delete from storage.objects where bucket_id = 'place-photos' returning 1)
select is((select count(*) from gone), 0::bigint, 'storage: a non-member removes none');

-- Signed out.
set local role anon;
select throws_ok($$select 1 from public.visit_photos$$, '42501', null, 'signed out: no access to the table');
select is((select count(*) from storage.objects where bucket_id = 'place-photos'), 0::bigint, 'signed out: no file');

-- The other member shares the photos; they go with their visit and with their place.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a2", "role": "authenticated"}', true);
select is((select count(*) from storage.objects where bucket_id = 'place-photos'), 1::bigint, 'storage: the other member reads the file');
with gone as (delete from storage.objects where bucket_id = 'place-photos' returning 1)
select is((select count(*) from gone), 1::bigint, 'storage: and removes it');
with done as (update public.visit_photos set caption = 'legenda' where visit_id = (select visit_id from v where n = 3) returning 1)
select is((select count(*) from done), 1::bigint, 'the other member writes a caption');
delete from public.place_visits where id = (select visit_id from v where n = 1);
select is((select count(*) from public.visit_photos), 2::bigint, 'deleting a visit deletes its photos, and only them');
delete from public.places where id = (select place_id from v where n = 2);
select results_eq($$select path from public.visit_photos$$, $$values ('visits/3/a.jpg')$$, 'deleting a place deletes the photos of its visits');
delete from public.visit_photos;
select is((select count(*) from public.visit_photos), 0::bigint, 'a member deletes a photo');

select * from finish();
rollback;
