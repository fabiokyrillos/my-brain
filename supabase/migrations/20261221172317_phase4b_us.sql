-- My Brain v2, migration: moments and places (phase 4B).
-- The year's moments worth remembering, and the diary of restaurants, cafés, bars and outings.
-- Like the house and money, they belong to the household: no owner and no visibility.

-- A moment of the year. Its paper note goes into the jar at home; in_pot_at says when.
create table public.moments (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  happened_on date not null,
  marked_by uuid references public.members (id),       -- null: the couple
  in_pot_at timestamptz,                               -- null: its note is not in the jar yet
  source text not null default 'app' check (source in ('app', 'whatsapp', 'casa')),
  legacy_id uuid unique,                               -- the row's id in the old Casa app
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index moments_date_idx on public.moments (happened_on desc);

-- A place the household went to, or wants to go to.
create table public.places (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'restaurant'
    check (kind in ('restaurant', 'cafe', 'bar', 'outing', 'other')),
  cuisines text[] not null default '{}',               -- "Japonesa", "Pizzaria"
  neighborhood text,
  city text,
  address text,
  instagram_url text,
  maps_url text,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  wants_to_go boolean not null default false,          -- on the "Quero ir" list
  notes text,
  legacy_id uuid unique,
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- One place per name and neighbourhood, case ignored: branches of a chain differ by neighbourhood.
create unique index places_name_idx
  on public.places (lower(btrim(name)), lower(btrim(coalesce(neighborhood, ''))));

create table public.place_visits (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  visited_on date not null,
  rating numeric(2, 1) check (rating between 1 and 5),
  notes text,
  companions text,
  source text not null default 'app' check (source in ('app', 'whatsapp', 'casa')),
  legacy_id uuid unique,
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index place_visits_place_idx on public.place_visits (place_id, visited_on desc);

-- What was ordered or done on a visit, each with its own rating.
create table public.visit_items (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null references public.place_visits (id) on delete cascade,
  name text not null,
  rating numeric(2, 1) check (rating between 1 and 5),
  notes text,
  legacy_id uuid unique,
  created_at timestamptz not null default now()
);
create index visit_items_visit_idx on public.visit_items (visit_id);

create trigger moments_touch before update on public.moments
  for each row execute function public.touch_updated_at();
create trigger places_touch before update on public.places
  for each row execute function public.touch_updated_at();
create trigger place_visits_touch before update on public.place_visits
  for each row execute function public.touch_updated_at();

-- Row level security: any member of the household, nobody else.
do $$
declare t text;
begin
  foreach t in array array['moments', 'places', 'place_visits', 'visit_items'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (exists (select 1 from public.members m where m.id = (select auth.uid())))
      with check (exists (select 1 from public.members m where m.id = (select auth.uid())))$p$,
      t || '_household', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- How many moments a year holds, by who marked them, and how many of them are in the jar.
-- The couple's own moments come under the label "Casal".
create function public.moment_counts(p_year integer)
returns table (label text, total integer, in_pot integer)
language sql stable security invoker set search_path = ''
as $$
  select coalesce(m.display_name, 'Casal'),
         count(*)::integer,
         count(*) filter (where o.in_pot_at is not null)::integer
  from public.moments o
  left join public.members m on m.id = o.marked_by
  where extract(year from o.happened_on)::integer = p_year
  group by coalesce(m.display_name, 'Casal')
  order by count(*) desc, coalesce(m.display_name, 'Casal');
$$;

-- One moment of a year at random; from the jar only, unless asked otherwise.
create function public.draw_moment(p_year integer, p_only_in_pot boolean default true)
returns table (moment_id uuid, title text, body text, happened_on date, marked_by_name text)
language sql volatile security invoker set search_path = ''
as $$
  select o.id, o.title, o.body, o.happened_on, coalesce(m.display_name, 'Casal')
  from public.moments o
  left join public.members m on m.id = o.marked_by
  where extract(year from o.happened_on)::integer = p_year
    and (o.in_pot_at is not null or not p_only_in_pot)
  order by random()
  limit 1;
$$;

-- The places with their figures: visits, last visit, average rating. A text is searched in
-- the name, the neighbourhood and the cuisines.
create function public.places_overview(
  p_query text default null,
  p_kind text default null,
  p_wishlist boolean default null
)
returns table (
  place_id uuid, name text, kind text, cuisines text[], neighborhood text, city text,
  wants_to_go boolean, visits integer, last_visited_on date, average_rating numeric,
  has_pin boolean
)
language sql stable security invoker set search_path = ''
as $$
  select p.id, p.name, p.kind, p.cuisines, p.neighborhood, p.city, p.wants_to_go,
         coalesce(v.visits, 0), v.last_on, v.average,
         p.latitude is not null and p.longitude is not null
  from public.places p
  left join lateral (
    select count(*)::integer as visits, max(x.visited_on) as last_on,
           round(avg(x.rating), 1) as average
    from public.place_visits x where x.place_id = p.id
  ) v on true
  where (p_kind is null or p.kind = p_kind)
    and (p_wishlist is null or p.wants_to_go = p_wishlist)
    and (nullif(btrim(p_query), '') is null
         or p.name ilike '%' || btrim(p_query) || '%'
         or p.neighborhood ilike '%' || btrim(p_query) || '%'
         or exists (select 1 from unnest(p.cuisines) c where c ilike '%' || btrim(p_query) || '%'))
  order by v.last_on desc nulls last, p.name;
$$;

-- What was ordered, searched by a word: the dish, where, when and its rating.
create function public.search_visit_items(p_query text, p_limit integer default 20)
returns table (
  item_id uuid, item text, item_rating numeric, place_id uuid, place text,
  visited_on date, visit_rating numeric
)
language sql stable security invoker set search_path = ''
as $$
  select i.id, i.name, i.rating, p.id, p.name, v.visited_on, v.rating
  from public.visit_items i
  join public.place_visits v on v.id = i.visit_id
  join public.places p on p.id = v.place_id
  where nullif(btrim(p_query), '') is not null
    and i.name ilike '%' || btrim(p_query) || '%'
  order by i.rating desc nulls last, v.visited_on desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100);
$$;

-- Records one visit with what was ordered, all or nothing. The place is found by id, or by
-- name and neighbourhood, and created when it does not exist. A visited place leaves "Quero ir".
-- p_items: [{ "name", "rating", "notes" }].
create function public.add_place_visit(
  p_place_id uuid default null,
  p_place_name text default null,
  p_neighborhood text default null,
  p_kind text default null,
  p_cuisines text[] default null,
  p_visited_on date default null,
  p_rating numeric default null,
  p_notes text default null,
  p_companions text default null,
  p_items jsonb default '[]'::jsonb,
  p_source text default 'app'
)
returns table (visit_id uuid, place_id uuid, place text, place_created boolean, visited_on date)
language plpgsql security invoker set search_path = ''
as $$
#variable_conflict use_column
declare
  v_place uuid := p_place_id;
  v_name text := nullif(btrim(p_place_name), '');
  v_hood text := nullif(btrim(p_neighborhood), '');
  v_on date := coalesce(p_visited_on, public.finance_today());
  v_created boolean := false;
  v_visit uuid;
  v_matches integer;
begin
  if v_on > public.finance_today() then
    raise exception 'a visit cannot be in the future';
  end if;

  if v_place is null then
    if v_name is null then
      raise exception 'a visit needs a place';
    end if;
    select count(*), min(p.id::text)::uuid into v_matches, v_place
    from public.places p
    where lower(btrim(p.name)) = lower(v_name)
      and (v_hood is null or lower(btrim(coalesce(p.neighborhood, ''))) = lower(v_hood));
    if v_matches > 1 then
      raise exception 'more than one place is called %; say the neighbourhood', v_name;
    end if;
    if v_matches = 0 then
      insert into public.places (name, neighborhood, kind, cuisines)
      values (v_name, v_hood, coalesce(p_kind, 'restaurant'), coalesce(p_cuisines, '{}'))
      returning id into v_place;
      v_created := true;
    end if;
  elsif not exists (select 1 from public.places p where p.id = v_place) then
    raise exception 'place not found';
  end if;

  insert into public.place_visits (place_id, visited_on, rating, notes, companions, source)
  values (v_place, v_on, p_rating, nullif(btrim(p_notes), ''), nullif(btrim(p_companions), ''), p_source)
  returning id into v_visit;

  insert into public.visit_items (visit_id, name, rating, notes)
  select v_visit, btrim(x ->> 'name'), nullif(x ->> 'rating', '')::numeric, nullif(btrim(x ->> 'notes'), '')
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) x
  where nullif(btrim(x ->> 'name'), '') is not null;

  update public.places p set wants_to_go = false where p.id = v_place and p.wants_to_go;

  return query select v_visit, p.id, p.name, v_created, v_on from public.places p where p.id = v_place;
end $$;

revoke all on function public.moment_counts(integer) from public, anon;
revoke all on function public.draw_moment(integer, boolean) from public, anon;
revoke all on function public.places_overview(text, text, boolean) from public, anon;
revoke all on function public.search_visit_items(text, integer) from public, anon;
revoke all on function public.add_place_visit(uuid, text, text, text, text[], date, numeric, text, text, jsonb, text) from public, anon;
grant execute on function public.moment_counts(integer) to authenticated, service_role;
grant execute on function public.draw_moment(integer, boolean) to authenticated, service_role;
grant execute on function public.places_overview(text, text, boolean) to authenticated, service_role;
grant execute on function public.search_visit_items(text, integer) to authenticated, service_role;
grant execute on function public.add_place_visit(uuid, text, text, text, text[], date, numeric, text, text, jsonb, text) to authenticated, service_role;
