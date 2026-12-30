-- Phase 65: the album of a trip. A row says which file of the private bucket city-tip-photos is a photo of which trip, under
-- viagens/<trip id>/, by the rules that the bucket has already: only a member reads, adds or removes them. The cover of a
-- trip (trips.cover_path) goes on by itself, with files of its own. No row changes, and nothing is copied or moved.

create table public.trip_photos (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  bucket text not null default 'city-tip-photos' check (bucket = 'city-tip-photos'),
  path text not null,
  thumb_path text not null,
  mime_type text not null default 'image/jpeg',
  size_bytes integer check (size_bytes > 0),
  caption text check (length(caption) between 1 and 300),
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  constraint trip_photos_file_once unique (bucket, path),
  constraint trip_photos_place check (
    starts_with(path, 'viagens/' || trip_id::text || '/')
    and starts_with(thumb_path, 'viagens/' || trip_id::text || '/')
  )
);

create index trip_photos_trip_idx on public.trip_photos (trip_id, created_at, id);

alter table public.trip_photos enable row level security;

create policy trip_photos_household on public.trip_photos for all to authenticated
  using ((select public.is_member()))
  with check ((select public.is_member()));

revoke all on public.trip_photos from public, anon, authenticated;
grant select, insert, delete on public.trip_photos to authenticated;
grant update (caption) on public.trip_photos to authenticated;
grant all on public.trip_photos to service_role;

-- At most 30 in a trip, also when both send at the same moment: they wait for each other.
create function public.trip_photos_room() returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  perform pg_advisory_xact_lock(hashtextextended('trip_photos:' || new.trip_id::text, 0));
  if (select count(*) from public.trip_photos p where p.trip_id = new.trip_id) >= 30 then
    raise exception 'a trip has at most 30 photos' using errcode = 'check_violation';
  end if;
  return new;
end $function$;

revoke all on function public.trip_photos_room() from public, anon, authenticated;

create trigger trip_photos_room before insert on public.trip_photos
  for each row execute function public.trip_photos_room();

comment on table public.trip_photos is
  'The album of a trip: one row for each photo, whose file and small copy are in city-tip-photos, under viagens/<trip id>/. At most 30.';
