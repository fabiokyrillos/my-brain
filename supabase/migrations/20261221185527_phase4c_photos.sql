-- My Brain v2, migration: photos of a visit (phase 4C).
-- A photo belongs to a visit to a place. The file is in Storage; this table says which file,
-- so that a photo sent later through WhatsApp lands in the same place as one sent from the app.

create table public.visit_photos (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.place_visits (id) on delete cascade,
  bucket text not null default 'place-photos',
  path text not null,
  mime_type text,
  size_bytes integer check (size_bytes > 0),
  caption text,
  source text not null default 'app' check (source in ('app', 'whatsapp', 'casa')),
  legacy_id uuid unique,                               -- the row's id in the old Casa app
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  unique (bucket, path)
);
create index visit_photos_visit_idx on public.visit_photos (visit_id, created_at);

alter table public.visit_photos enable row level security;
create policy visit_photos_household on public.visit_photos for all to authenticated
  using (exists (select 1 from public.members m where m.id = (select auth.uid())))
  with check (exists (select 1 from public.members m where m.id = (select auth.uid())));
revoke all on public.visit_photos from anon;
grant select, insert, update, delete on public.visit_photos to authenticated;

-- The bucket: private, images only, 5 MB a file (the app shrinks a photo before sending it).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('place-photos', 'place-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

-- Any member of the household reads, adds and removes the files of this bucket; nobody else.
create policy place_photos_members_read on storage.objects for select to authenticated
  using (bucket_id = 'place-photos'
         and exists (select 1 from public.members m where m.id = (select auth.uid())));
create policy place_photos_members_add on storage.objects for insert to authenticated
  with check (bucket_id = 'place-photos'
              and exists (select 1 from public.members m where m.id = (select auth.uid())));
create policy place_photos_members_remove on storage.objects for delete to authenticated
  using (bucket_id = 'place-photos'
         and exists (select 1 from public.members m where m.id = (select auth.uid())));
