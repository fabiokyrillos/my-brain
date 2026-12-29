-- Phase 62: a photo of the trip itself. Without one, a trip goes on having the cover of the city of its first stop.
-- The files live in the private bucket city-tip-photos, under covers/viagens/<trip id>/, by the rules the bucket has already:
-- only a member reads, adds or removes them. No row changes, and nothing is copied or moved.

alter table public.trips
  add column cover_path text,
  add column cover_thumb_path text,
  add constraint trips_cover_file check ((cover_path is null) = (cover_thumb_path is null)),
  add constraint trips_cover_place check (
    cover_path is null
    or (starts_with(cover_path, 'covers/viagens/' || id::text || '/')
        and starts_with(cover_thumb_path, 'covers/viagens/' || id::text || '/'))
  );

comment on column public.trips.cover_path is
  'A photo of the trip, sent by a member, in the bucket city-tip-photos under covers/viagens/<trip id>/. Wins over the cover of its first city. Null: that one.';
comment on column public.trips.cover_thumb_path is
  'The small copy of cover_path, for the lists. Both or neither.';
