-- Phase 8C: small pictures for the lists of places, and a cover for each city.
-- Only new nullable columns: the app on production keeps working unchanged.

alter table public.visit_photos
  add column thumb_path text;
comment on column public.visit_photos.thumb_path is
  'The 320 px copy of the photo, in the same bucket. Null for photos saved before this column existed.';

alter table public.cities
  add column cover_photo_id uuid references public.tip_photos (id) on delete set null,
  add column cover_path text,
  add column cover_thumb_path text,
  add column cover_credit text,
  add column cover_source_url text,
  add constraint cities_cover_file check ((cover_path is null) = (cover_thumb_path is null)),
  add constraint cities_cover_credit check (cover_source_url is null or (cover_path is not null and cover_credit is not null));
comment on column public.cities.cover_photo_id is
  'One of the city''s own tip photos, chosen as its cover. Wins over cover_path.';
comment on column public.cities.cover_path is
  'A cover that is not a tip photo, in the bucket city-tip-photos under covers/: found on Wikimedia (then cover_credit and cover_source_url say whose it is) or sent by a member.';
