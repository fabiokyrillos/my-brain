-- Files of a record (migration 20261223024700_phase11_attachments.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(40);
-- Supabase refuses a delete from SQL; allowed in this transaction only, to try the policy the Storage API goes through.
set local storage.allow_delete_query = 'true';

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bruno Teste');
insert into public.entries (id, owner_id, visibility, occurred_at, source, kind, raw_text) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a1', 'private', now(), 'app', 'note', 'só da Ana'),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000a1', 'household', now(), 'app', 'note', 'dos dois');

create function pg_temp.sign_in(who text) returns void language sql as
  $$ select set_config('request.jwt.claims', format('{"sub": "00000000-0000-0000-0000-%s", "role": "authenticated"}', lpad(who, 12, '0')), true) $$;
/** The files that whoever is signed in reads, by their paths without the zeros. */
create function pg_temp.seen() returns text language sql as
  $$ select coalesce(string_agg(replace(name, '00000000-0000-0000-0000-0000000000', ''), ' ' order by name), '') from storage.objects where bucket_id = 'entry-files' $$;

-- The bucket, and its policies.
select results_eq(
  $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'entry-files'$$,
  $$values (false, 10485760::bigint, '{image/jpeg,image/png,image/webp,application/pdf}'::text[])$$, 'bucket: private, 10 MB, images and PDF');
select is(
  (select string_agg(cmd || ' ' || roles::text, ', ' order by cmd) from pg_policies
   where schemaname = 'storage' and tablename = 'objects' and policyname like 'entry_files_%'),
  'DELETE {authenticated}, INSERT {authenticated}, SELECT {authenticated}, UPDATE {authenticated}', 'bucket: read, add, move and remove, for signed-in users only');

-- The owner: files on a private record and on one of both.
set local role authenticated;
select pg_temp.sign_in('a1');
select lives_ok($$insert into storage.objects (bucket_id, name) values
  ('entry-files', '00000000-0000-0000-0000-0000000000e1/a.pdf'), ('entry-files', '00000000-0000-0000-0000-0000000000e1/b.jpg'),
  ('entry-files', '00000000-0000-0000-0000-0000000000e2/a.pdf')$$, 'owner: adds files to a private record and to one of both');
select is(pg_temp.seen(), 'e1/a.pdf e1/b.jpg e2/a.pdf', 'owner: reads them');
select lives_ok($$insert into public.attachments (entry_id, storage_path, file_name, mime_type, size_bytes) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e1/a.pdf', 'a.pdf', 'application/pdf', 1000),
  ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e2/a.pdf', 'a.pdf', 'application/pdf', 1000)$$, 'owner: and their rows');
select results_eq($$select distinct bucket, source, created_by from public.attachments$$,
  $$values ('entry-files', 'app', '00000000-0000-0000-0000-0000000000a1'::uuid)$$, 'a row: the bucket, the source and who added it, by default');
select throws_ok($$insert into public.attachments (entry_id, storage_path) values ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000e1/a.pdf')$$,
  '23505', null, 'refused: one file in two rows');
select throws_ok($$insert into public.attachments (entry_id, storage_path, size_bytes) values ('00000000-0000-0000-0000-0000000000e2', 'x', 0)$$, '23514', null, 'refused: an empty file');
select throws_ok($$insert into public.attachments (entry_id, storage_path, source) values ('00000000-0000-0000-0000-0000000000e2', 'x', 'web')$$, '23514', null, 'refused: an unknown source');

-- Paths of no record.
select throws_ok($$insert into storage.objects (bucket_id, name) values ('entry-files', '00000000-0000-0000-0000-0000000000ff/a.pdf')$$, '42501', null, 'refused: the folder of a record that does not exist');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('entry-files', 'a.pdf')$$, '42501', null, 'refused: a file in no folder');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('entry-files', 'other/00000000-0000-0000-0000-0000000000e1/a.pdf')$$, '42501', null, 'refused: a record in the second place of a path');
select throws_ok($$update storage.objects set name = '00000000-0000-0000-0000-0000000000ff/b.jpg' where name like '%e1/b.jpg'$$, '42501', null, 'refused: a move to the folder of no record');

-- The other member: the private record is not there; the one of both is theirs too.
select pg_temp.sign_in('a2');
select is(pg_temp.seen(), 'e2/a.pdf', 'private: the other member reads no file of it, only that of both');
select is((select count(*) from public.attachments), 1::bigint, 'private: nor its row');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('entry-files', '00000000-0000-0000-0000-0000000000e1/c.pdf')$$, '42501', null, 'private: cannot add a file');
select throws_ok($$insert into public.attachments (entry_id, storage_path) values ('00000000-0000-0000-0000-0000000000e1', 'c.pdf')$$, '42501', null, 'private: nor a row');
with moved as (update storage.objects set name = '00000000-0000-0000-0000-0000000000e2/b.jpg' where name like '%e1/b.jpg' returning 1)
select is((select count(*) from moved), 0::bigint, 'private: cannot move one out');
with gone as (delete from storage.objects where name like '%e1/%' returning 1)
select is((select count(*) from gone), 0::bigint, 'private: cannot remove one');
select throws_ok($$update storage.objects set name = '00000000-0000-0000-0000-0000000000e1/d.pdf' where name like '%e2/a.pdf'$$, '42501', null, 'private: nor move one in');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('entry-files', '00000000-0000-0000-0000-0000000000e2/b.jpg')$$, 'nosso: the other member adds a file');
with moved as (update storage.objects set name = '00000000-0000-0000-0000-0000000000e2/c.jpg' where name like '%e2/b.jpg' returning 1)
select is((select count(*) from moved), 1::bigint, 'nosso: moves it in the folder');
with gone as (delete from storage.objects where name like '%e2/c.jpg' returning 1)
select is((select count(*) from gone), 1::bigint, 'nosso: and removes it');

-- The record changes hands: "Nosso", and back to "Só meu".
select pg_temp.sign_in('a1');
update public.entries set visibility = 'household' where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.sign_in('a2');
select is(pg_temp.seen(), 'e1/a.pdf e1/b.jpg e2/a.pdf', 'now nosso: the other member reads its files');
select is((select count(*) from public.attachments), 2::bigint, 'now nosso: and its rows');
select pg_temp.sign_in('a1');
update public.entries set visibility = 'private' where id = '00000000-0000-0000-0000-0000000000e1';
select pg_temp.sign_in('a2');
select is(pg_temp.seen(), 'e2/a.pdf', 'private again: no more');

-- What waits for its record is its sender's alone.
select lives_ok($$insert into storage.objects (bucket_id, name) values ('entry-files', 'inbox/00000000-0000-0000-0000-0000000000a2/a.pdf')$$, 'inbox: a member adds a file to their own');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('entry-files', 'inbox/00000000-0000-0000-0000-0000000000a1/a.pdf')$$, '42501', null, 'inbox: not to the other''s');
select pg_temp.sign_in('a1');
select is(pg_temp.seen(), 'e1/a.pdf e1/b.jpg e2/a.pdf', 'inbox: the other member does not read it');
with gone as (delete from storage.objects where name like 'inbox/%' returning 1)
select is((select count(*) from gone), 0::bigint, 'inbox: nor removes it');
select pg_temp.sign_in('a2');
with moved as (update storage.objects set name = '00000000-0000-0000-0000-0000000000e2/w.pdf' where name like 'inbox/%' returning 1)
select is((select count(*) from moved), 1::bigint, 'inbox: its sender moves it to a record they read');

-- A signed-in user who is not a member, and nobody at all.
select pg_temp.sign_in('dead');
select is(pg_temp.seen(), '', 'signed in and no member: no file, not even of the household''s record');
reset role;
set local role anon;
select is(pg_temp.seen(), '', 'not signed in: no file');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('entry-files', '00000000-0000-0000-0000-0000000000e2/z.pdf')$$, '42501', null, 'not signed in: adds none');
select throws_ok($$select count(*) from public.attachments$$, '42501', null, 'not signed in: no row');
reset role;

-- Once the record is gone, its rows went with it, and nobody reaches what was left in its folder: hence files first.
set local role authenticated;
select pg_temp.sign_in('a1');
with gone as (delete from storage.objects where name like '%e1/a.pdf' returning 1)
select is((select count(*) from gone), 1::bigint, 'owner: removes a file');
select lives_ok($$delete from public.entries where id = '00000000-0000-0000-0000-0000000000e1'$$, 'owner: deletes the record with a file still in its folder');
select is((select count(*) from public.attachments where entry_id = '00000000-0000-0000-0000-0000000000e1'), 0::bigint, 'the rows go with the record');
select is(pg_temp.seen(), 'e2/a.pdf e2/w.pdf', 'what was left is read by nobody');
with gone as (delete from storage.objects where name like '%e1/%' returning 1)
select is((select count(*) from gone), 0::bigint, 'and removed by nobody');

select * from finish();
rollback;
