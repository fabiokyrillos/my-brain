-- Phase 11: files on a record ("Registros"): the PDF of an exam, the photo of a prescription.
-- The table `attachments` exists since the first migration and has never held a row. It gains what a stored file needs,
-- and the files get a bucket of their own. Nothing that exists changes.

alter table public.attachments
  add column bucket text not null default 'entry-files',
  add column thumb_path text,
  add column size_bytes integer check (size_bytes > 0),
  add column source text not null default 'app' check (source in ('app', 'whatsapp')),
  add column created_by uuid default auth.uid() references public.members (id),
  add constraint attachments_file_once unique (bucket, storage_path);
create index attachments_entry_idx on public.attachments (entry_id, created_at);

comment on table public.attachments is
  'The files of a record. The file is in Storage, in `bucket` at `storage_path`; `thumb_path` is the 320 px copy of an image.';

-- Private; images and PDF; 10 MB a file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('entry-files', 'entry-files', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

-- A file is at <entry id>/<name>. Who may read a record may read, add, move and remove its files: the check below
-- reads `entries` as the person, so a private record's files are its owner's alone.
-- A file sent before its record (through WhatsApp) waits at inbox/<member id>/<name>, and is its sender's alone.
create policy entry_files_read on storage.objects for select to authenticated
  using (bucket_id = 'entry-files' and (
    exists (select 1 from public.entries e where e.id::text = (storage.foldername(objects.name))[1])
    or ((storage.foldername(objects.name))[1] = 'inbox' and (storage.foldername(objects.name))[2] = (select auth.uid())::text)));
create policy entry_files_add on storage.objects for insert to authenticated
  with check (bucket_id = 'entry-files' and (
    exists (select 1 from public.entries e where e.id::text = (storage.foldername(objects.name))[1])
    or ((storage.foldername(objects.name))[1] = 'inbox' and (storage.foldername(objects.name))[2] = (select auth.uid())::text)));
create policy entry_files_move on storage.objects for update to authenticated
  using (bucket_id = 'entry-files' and (
    exists (select 1 from public.entries e where e.id::text = (storage.foldername(objects.name))[1])
    or ((storage.foldername(objects.name))[1] = 'inbox' and (storage.foldername(objects.name))[2] = (select auth.uid())::text)))
  with check (bucket_id = 'entry-files' and (
    exists (select 1 from public.entries e where e.id::text = (storage.foldername(objects.name))[1])
    or ((storage.foldername(objects.name))[1] = 'inbox' and (storage.foldername(objects.name))[2] = (select auth.uid())::text)));
create policy entry_files_remove on storage.objects for delete to authenticated
  using (bucket_id = 'entry-files' and (
    exists (select 1 from public.entries e where e.id::text = (storage.foldername(objects.name))[1])
    or ((storage.foldername(objects.name))[1] = 'inbox' and (storage.foldername(objects.name))[2] = (select auth.uid())::text)));
