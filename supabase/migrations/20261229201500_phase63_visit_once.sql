-- Phase 63: a visit sent again is the same visit.
-- add_place_visit takes one more argument at its end, p_id: the id that the form chose. Sent again with the same one, as when
-- the answer of the first was lost on the way, it gives back the visit that is there and writes nothing. Without it, all is
-- as before. The function is dropped and made again, since one more argument would make a second function beside the first.
-- No row changes.

drop function public.add_place_visit(uuid, text, text, text, text[], date, numeric, text, text, jsonb, text);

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
  p_source text default 'app',
  p_id uuid default null
)
returns table (visit_id uuid, place_id uuid, place text, place_created boolean, visited_on date)
language plpgsql
set search_path to ''
as $function$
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
  if p_id is not null then
    -- Two at the same moment wait for each other, so that the second finds the first.
    perform pg_advisory_xact_lock(hashtextextended('place_visit:' || p_id::text, 0));
    return query
      select v.id, p.id, p.name, p.created_at = v.created_at, v.visited_on
      from public.place_visits v join public.places p on p.id = v.place_id
      where v.id = p_id;
    if found then
      return;
    end if;
  end if;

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

  insert into public.place_visits (id, place_id, visited_on, rating, notes, companions, source)
  values (coalesce(p_id, gen_random_uuid()), v_place, v_on, p_rating, nullif(btrim(p_notes), ''), nullif(btrim(p_companions), ''), p_source)
  returning id into v_visit;

  insert into public.visit_items (visit_id, name, rating, notes)
  select v_visit, btrim(x ->> 'name'), nullif(x ->> 'rating', '')::numeric, nullif(btrim(x ->> 'notes'), '')
  from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) x
  where nullif(btrim(x ->> 'name'), '') is not null;

  update public.places p set wants_to_go = false where p.id = v_place and p.wants_to_go;

  return query select v_visit, p.id, p.name, v_created, v_on from public.places p where p.id = v_place;
end $function$;

revoke all on function public.add_place_visit(uuid, text, text, text, text[], date, numeric, text, text, jsonb, text, uuid) from public, anon;
grant execute on function public.add_place_visit(uuid, text, text, text, text[], date, numeric, text, text, jsonb, text, uuid) to authenticated, service_role;

comment on function public.add_place_visit(uuid, text, text, text, text[], date, numeric, text, text, jsonb, text, uuid) is
  'Records a visit, with its dishes, to a place that exists or a new one. p_id: the id that the form chose; sent again, the visit that is there comes back and nothing is written.';
