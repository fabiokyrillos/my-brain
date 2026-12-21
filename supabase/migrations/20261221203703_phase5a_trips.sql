-- My Brain v2, migration: trips (phase 5A).
-- Trips with their stops in cities, their bookings and their checklist, and the countries and
-- states the household has been to. Like the house, money, moments and places, they belong to
-- the household: no owner and no visibility.

-- The countries of the world, with their names in Portuguese. A reference list: nobody edits it.
create table public.countries (
  code text primary key check (code ~ '^[A-Z]{2}$'),   -- ISO 3166-1 alpha-2
  name text not null,
  flag text
);

-- A city the household travels to. Tips (phase 5B) belong to a city, not to a trip, so that a
-- second visit finds them again.
create table public.cities (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  country_code text not null references public.countries (code),
  state_code text check (state_code ~ '^[A-Z]{2}$'),   -- Brazil's states only: "PE", "CE"
  notes text,
  legacy_id uuid unique,                               -- the destination's id in the old Casa app
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (state_code is null or country_code = 'BR')
);
create unique index cities_name_idx on public.cities (lower(btrim(name)), country_code);

-- A trip. Its dates are those of its stops.
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  notes text,
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The days of a trip spent in a city. Stops of one trip may overlap (a day trip from a base).
create table public.trip_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  city_id uuid not null references public.cities (id),
  starts_on date not null,
  ends_on date not null,
  notes text,
  legacy_id uuid unique,                               -- the visit's id in the old Casa app
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_on >= starts_on)
);
create index trip_stops_trip_idx on public.trip_stops (trip_id, starts_on);
create index trip_stops_city_idx on public.trip_stops (city_id, starts_on desc);

-- A flight, a hotel, a rented car, a ticket. Times are local to the place, as the booking shows
-- them: no time zone.
create table public.trip_bookings (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  kind text not null default 'other'
    check (kind in ('flight', 'lodging', 'car', 'ticket', 'other')),
  title text not null,
  starts_at timestamp,
  ends_at timestamp,
  location text,
  confirmation_code text,
  link text,
  notes text,
  legacy_id uuid unique,
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at >= starts_at)
);
create index trip_bookings_trip_idx on public.trip_bookings (trip_id, starts_at);

-- What to do before a trip, in groups ("Documentos", "Mala").
create table public.trip_checklist_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips (id) on delete cascade,
  title text not null,
  category text,                                       -- the group; null: none
  is_done boolean not null default false,
  done_by uuid references public.members (id),
  done_at timestamptz,
  position integer not null default 0,
  legacy_id uuid unique,
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One item per title in a trip, case ignored: copying a checklist twice adds nothing.
create unique index trip_checklist_title_idx
  on public.trip_checklist_items (trip_id, lower(btrim(title)));

-- A country or a Brazilian state marked by hand as visited. Those reached by a trip that has
-- already started are not stored: visited_overview adds them.
create table public.visited_marks (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('country', 'state')),
  code text not null check (code ~ '^[A-Z]{2}$'),
  visited_on date,
  notes text,
  legacy_id uuid unique,
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  unique (kind, code)
);

create trigger cities_touch before update on public.cities
  for each row execute function public.touch_updated_at();
create trigger trips_touch before update on public.trips
  for each row execute function public.touch_updated_at();
create trigger trip_stops_touch before update on public.trip_stops
  for each row execute function public.touch_updated_at();
create trigger trip_bookings_touch before update on public.trip_bookings
  for each row execute function public.touch_updated_at();
create trigger trip_checklist_items_touch before update on public.trip_checklist_items
  for each row execute function public.touch_updated_at();

-- Row level security: any member of the household, nobody else.
do $$
declare t text;
begin
  foreach t in array array['cities', 'trips', 'trip_stops', 'trip_bookings',
                           'trip_checklist_items', 'visited_marks'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (exists (select 1 from public.members m where m.id = (select auth.uid())))
      with check (exists (select 1 from public.members m where m.id = (select auth.uid())))$p$,
      t || '_household', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- The list of countries is read by members and written by nobody.
alter table public.countries enable row level security;
create policy countries_members_read on public.countries for select to authenticated
  using (exists (select 1 from public.members m where m.id = (select auth.uid())));
revoke all on public.countries from anon, authenticated;
grant select on public.countries to authenticated;

-- The trips with their figures. status: 'ongoing', 'upcoming', 'past', or 'undated' for a trip
-- with no stop yet. days_until is counted to the first day; days is the length, both ends in.
create function public.trips_overview()
returns table (
  trip_id uuid, title text, notes text, starts_on date, ends_on date, days integer,
  status text, days_until integer, cities text[], countries text[], stops integer,
  bookings integer, checklist_total integer, checklist_done integer
)
language sql stable security invoker set search_path = ''
as $$
  select t.id, t.title, t.notes, s.starts_on, s.ends_on,
         (s.ends_on - s.starts_on + 1),
         case when s.starts_on is null then 'undated'
              when s.ends_on < public.finance_today() then 'past'
              when s.starts_on > public.finance_today() then 'upcoming'
              else 'ongoing' end,
         case when s.starts_on > public.finance_today()
              then s.starts_on - public.finance_today() end,
         coalesce(s.cities, '{}'), coalesce(s.countries, '{}'), coalesce(s.stops, 0),
         (select count(*)::integer from public.trip_bookings b where b.trip_id = t.id),
         (select count(*)::integer from public.trip_checklist_items i where i.trip_id = t.id),
         (select count(*)::integer from public.trip_checklist_items i
           where i.trip_id = t.id and i.is_done)
  from public.trips t
  left join lateral (
    select min(x.starts_on) as starts_on, max(x.ends_on) as ends_on, count(*)::integer as stops,
           (select array_agg(c.name order by c.first_on, c.name)
              from (select ci.name, min(y.starts_on) as first_on
                      from public.trip_stops y join public.cities ci on ci.id = y.city_id
                     where y.trip_id = t.id group by ci.id, ci.name) c) as cities,
           (select array_agg(c.name order by c.first_on, c.name)
              from (select co.name, min(y.starts_on) as first_on
                      from public.trip_stops y
                      join public.cities ci on ci.id = y.city_id
                      join public.countries co on co.code = ci.country_code
                     where y.trip_id = t.id group by co.code, co.name) c) as countries
    from public.trip_stops x
    where x.trip_id = t.id
  ) s on true
  order by case when s.starts_on is null then 3
                when s.ends_on < public.finance_today() then 2
                when s.starts_on > public.finance_today() then 1
                else 0 end,
           case when s.ends_on < public.finance_today() then null else s.starts_on end,
           s.starts_on desc nulls last, t.title;
$$;

-- The countries and Brazilian states the household has been to: those marked by hand, and
-- those of the stops of trips that have already started. A trip still to come marks nothing.
create function public.visited_overview()
returns table (kind text, code text, name text, flag text, first_on date,
               by_trip boolean, marked boolean)
language sql stable security invoker set search_path = ''
as $$
  with reached as (
    select 'country'::text as kind, c.country_code as code, min(s.starts_on) as first_on
      from public.trip_stops s join public.cities c on c.id = s.city_id
     where s.starts_on <= public.finance_today()
     group by c.country_code
    union all
    select 'state', c.state_code, min(s.starts_on)
      from public.trip_stops s join public.cities c on c.id = s.city_id
     where s.starts_on <= public.finance_today() and c.state_code is not null
     group by c.state_code
  ),
  both_ways as (
    select coalesce(r.kind, m.kind) as kind, coalesce(r.code, m.code) as code,
           least(r.first_on, m.visited_on) as first_on,
           r.code is not null as by_trip, m.code is not null as marked
      from reached r
      full join public.visited_marks m on m.kind = r.kind and m.code = r.code
  )
  select b.kind, b.code, co.name, co.flag, b.first_on, b.by_trip, b.marked
    from both_ways b
    left join public.countries co on b.kind = 'country' and co.code = b.code
   order by b.kind, coalesce(co.name, b.code);
$$;

-- Copies the checklist of one trip to another, nothing ticked: all of it, or only the groups
-- named ('' names the items with no group). An item whose title the target already has is
-- skipped. Returns how many were added.
create function public.copy_trip_checklist(
  p_from uuid, p_to uuid, p_categories text[] default null
)
returns integer
language sql volatile security invoker set search_path = ''
as $$
  with added as (
    insert into public.trip_checklist_items (trip_id, title, category, position)
    select p_to, i.title, i.category, i.position
      from public.trip_checklist_items i
     where i.trip_id = p_from
       and (p_categories is null or coalesce(i.category, '') = any (p_categories))
       and not exists (select 1 from public.trip_checklist_items o
                        where o.trip_id = p_to
                          and lower(btrim(o.title)) = lower(btrim(i.title)))
    returning 1
  )
  select count(*)::integer from added;
$$;

revoke all on function public.trips_overview() from public, anon;
revoke all on function public.visited_overview() from public, anon;
revoke all on function public.copy_trip_checklist(uuid, uuid, text[]) from public, anon;
grant execute on function public.trips_overview() to authenticated, service_role;
grant execute on function public.visited_overview() to authenticated, service_role;
grant execute on function public.copy_trip_checklist(uuid, uuid, text[]) to authenticated, service_role;
