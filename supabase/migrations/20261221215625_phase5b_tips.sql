-- My Brain v2, migration: tips of a city (phase 5B).
-- What to do, eat and buy in a city, with photos. A tip belongs to a city, not to a trip, so
-- that a second visit finds it again. Household-wide, like trips.

-- Two corrections to phase 5A. A booking keeps local times, and a flight across the date line
-- can land, in local time, before it left. And two cities of one country may share a name
-- when their states differ.
alter table public.trip_bookings drop constraint trip_bookings_check;
drop index public.cities_name_idx;
create unique index cities_name_idx
  on public.cities (lower(btrim(name)), country_code, coalesce(state_code, ''));

create table public.city_tips (
  id uuid primary key default gen_random_uuid(),
  city_id uuid not null references public.cities (id),
  title text not null,
  body text,
  notes text,                                          -- the household's own remarks
  categories text[] not null default '{}',             -- "Compras", "Restaurante"
  status text not null default 'want' check (status in ('want', 'done')),
  must_see boolean not null default false,
  cost text check (cost in ('cheap', 'medium', 'expensive')),
  source_url text,                                     -- where the tip came from
  maps_url text,
  source text not null default 'app' check (source in ('app', 'whatsapp', 'casa')),
  legacy_id uuid unique,                               -- the row's id in the old Casa app
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index city_tips_city_idx on public.city_tips (city_id, status);

-- A photo of a tip: often a product seen in a shop, which is then bought or not. The file is
-- in Storage, with a small copy for lists (thumb_path). legacy_url is set only for a photo of
-- the old app whose file was never copied to this project; the app fetches it once and clears it.
create table public.tip_photos (
  id uuid primary key default gen_random_uuid(),
  tip_id uuid not null references public.city_tips (id) on delete cascade,
  bucket text default 'city-tip-photos',
  path text,
  thumb_path text,
  legacy_url text,
  mime_type text,
  size_bytes integer check (size_bytes > 0),
  caption text,
  bought boolean not null default false,
  position integer not null default 0,
  source text not null default 'app' check (source in ('app', 'whatsapp', 'casa')),
  legacy_id uuid unique,
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  unique (bucket, path),
  check ((bucket is not null and path is not null) or legacy_url is not null)
);
create index tip_photos_tip_idx on public.tip_photos (tip_id, position, created_at);

create trigger city_tips_touch before update on public.city_tips
  for each row execute function public.touch_updated_at();

-- Row level security: any member of the household, nobody else.
do $$
declare t text;
begin
  foreach t in array array['city_tips', 'tip_photos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (exists (select 1 from public.members m where m.id = (select auth.uid())))
      with check (exists (select 1 from public.members m where m.id = (select auth.uid())))$p$,
      t || '_household', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- The bucket of new photos: private, images only, 5 MB a file (the app shrinks them first).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('city-tip-photos', 'city-tip-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy city_tip_photos_members_read on storage.objects for select to authenticated
  using (bucket_id = 'city-tip-photos'
         and exists (select 1 from public.members m where m.id = (select auth.uid())));
create policy city_tip_photos_members_add on storage.objects for insert to authenticated
  with check (bucket_id = 'city-tip-photos'
              and exists (select 1 from public.members m where m.id = (select auth.uid())));
create policy city_tip_photos_members_remove on storage.objects for delete to authenticated
  using (bucket_id = 'city-tip-photos'
         and exists (select 1 from public.members m where m.id = (select auth.uid())));

-- The old app's bucket, 'tip-photos'. Its own policy let any signed-in account read it; now
-- only members do. Members may also remove its files, so that the app can replace each one
-- by a smaller copy in the new bucket.
drop policy if exists "Anyone can view tip photos" on storage.objects;
create policy tip_photos_members_read on storage.objects for select to authenticated
  using (bucket_id = 'tip-photos'
         and exists (select 1 from public.members m where m.id = (select auth.uid())));
create policy tip_photos_members_remove on storage.objects for delete to authenticated
  using (bucket_id = 'tip-photos'
         and exists (select 1 from public.members m where m.id = (select auth.uid())));

-- The cities with their figures: stops, the last visit that started and the next one, tips to
-- do and done, photos. Cities with a visit ahead come first.
create function public.cities_overview()
returns table (
  city_id uuid, name text, country_code text, country text, flag text, state_code text,
  stops integer, last_visit_on date, next_visit_on date,
  tips integer, tips_want integer, tips_done integer, photos integer
)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.name, c.country_code, co.name, co.flag, c.state_code,
         coalesce(s.stops, 0), s.last_on, s.next_on,
         coalesce(t.tips, 0), coalesce(t.want, 0), coalesce(t.done, 0),
         (select count(*)::integer from public.tip_photos p
            join public.city_tips x on x.id = p.tip_id where x.city_id = c.id)
  from public.cities c
  join public.countries co on co.code = c.country_code
  left join lateral (
    select count(*)::integer as stops,
           max(x.starts_on) filter (where x.starts_on <= public.finance_today()) as last_on,
           min(x.starts_on) filter (where x.starts_on > public.finance_today()) as next_on
    from public.trip_stops x where x.city_id = c.id
  ) s on true
  left join lateral (
    select count(*)::integer as tips,
           count(*) filter (where x.status = 'want')::integer as want,
           count(*) filter (where x.status = 'done')::integer as done
    from public.city_tips x where x.city_id = c.id
  ) t on true
  order by s.next_on nulls last, coalesce(t.tips, 0) desc, c.name;
$$;

-- The tips of a city with their photo counts: those still to do first, the must-sees first
-- among them, then by title.
create function public.city_tips_overview(p_city_id uuid)
returns table (
  tip_id uuid, title text, body text, notes text, categories text[], status text,
  must_see boolean, cost text, source_url text, maps_url text,
  photos integer, photos_bought integer, created_at timestamptz
)
language sql stable security invoker set search_path = ''
as $$
  select t.id, t.title, t.body, t.notes, t.categories, t.status, t.must_see, t.cost,
         t.source_url, t.maps_url,
         coalesce(p.photos, 0), coalesce(p.bought, 0), t.created_at
  from public.city_tips t
  left join lateral (
    select count(*)::integer as photos, count(*) filter (where x.bought)::integer as bought
    from public.tip_photos x where x.tip_id = t.id
  ) p on true
  where t.city_id = p_city_id
  order by (t.status = 'done'), t.must_see desc, lower(t.title);
$$;

revoke all on function public.cities_overview() from public, anon;
revoke all on function public.city_tips_overview(uuid) from public, anon;
grant execute on function public.cities_overview() to authenticated, service_role;
grant execute on function public.city_tips_overview(uuid) to authenticated, service_role;
