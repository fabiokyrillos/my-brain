-- Phase 66: what each city of a trip cost. A purchase made on a day of one city alone is of that city; on a day of two, it
-- waits for a person to say; outside the days of the trip, it is of the whole trip. What a person says is kept in two new
-- columns of transactions, which every row begins without. The total of a trip does not change.

alter table public.transactions
  add column trip_city_id uuid references public.cities (id) on delete set null,
  add column trip_whole boolean not null default false,
  add constraint transactions_one_part_of_trip check (not (trip_whole and trip_city_id is not null));

create index transactions_trip_city on public.transactions (trip_city_id) where trip_city_id is not null;

-- What was said is of the trip that the purchase was in: in another one, or in none, it is said again.
create function public.transactions_forget_trip_part() returns trigger
language plpgsql
set search_path to ''
as $function$
begin
  if new.trip_id is distinct from old.trip_id or new.trip_none is distinct from old.trip_none then
    if new.trip_city_id is not distinct from old.trip_city_id and new.trip_whole is not distinct from old.trip_whole then
      new.trip_city_id := null;
      new.trip_whole := false;
    end if;
  end if;
  return new;
end $function$;

create trigger transactions_forget_trip_part before update of trip_id, trip_none on public.transactions
  for each row execute function public.transactions_forget_trip_part();

create function public.trip_purchase_parts(p_trip uuid)
returns table (transaction_id uuid, total numeric, first_on date, part text, city_id uuid, chosen boolean, cities uuid[])
language sql
stable
set search_path to ''
as $function$
  select p.transaction_id, p.total, p.first_on,
         case when said.city is not null then 'city'
              when t.trip_whole then 'whole'
              when cardinality(day.cities) = 1 then 'city'
              when cardinality(day.cities) > 1 then 'open'
              else 'whole' end,
         case when said.city is not null then said.city
              when not t.trip_whole and cardinality(day.cities) = 1 then day.cities[1] end,
         said.city is not null or t.trip_whole,
         day.cities
  from public.trip_purchases() p
  join public.transactions t on t.id = p.transaction_id
  -- A city that is no longer in the trip says nothing.
  left join lateral (
    select s.city_id as city from public.trip_stops s
    where s.trip_id = p.trip_id and s.city_id = t.trip_city_id limit 1
  ) said on true
  cross join lateral (
    select coalesce(array_agg(x.city_id order by x.starts_on, x.city_id), '{}'::uuid[]) as cities
    from (
      select s.city_id, min(s.starts_on) as starts_on from public.trip_stops s
      where s.trip_id = p.trip_id and p.first_on between s.starts_on and s.ends_on
      group by s.city_id
    ) x
  ) day
  where p.trip_id = p_trip
  order by p.first_on desc, p.description, p.transaction_id
$function$;

create function public.trip_city_spend(p_trip uuid)
returns table (part text, city_id uuid, total numeric, purchases integer, by_hand integer)
language sql
stable
set search_path to ''
as $function$
  select x.part, x.city_id, sum(x.total), count(*)::integer, (count(*) filter (where x.chosen))::integer
  from public.trip_purchase_parts(p_trip) x
  group by x.part, x.city_id
  order by x.part, 3 desc, x.city_id
$function$;

-- Says of what part of a trip some purchases are: a city, the whole trip (p_whole), or neither, and then its day says it again.
create function public.set_purchases_part(p_trip uuid, p_transactions uuid[], p_city uuid default null, p_whole boolean default false)
returns integer
language plpgsql
set search_path to ''
as $function$
declare
  v_ids uuid[];
  v_count integer;
begin
  select coalesce(array_agg(distinct x), '{}') into v_ids from unnest(p_transactions) x where x is not null;
  v_count := cardinality(v_ids);
  if v_count not between 1 and 200 then
    raise exception 'between 1 and 200 purchases' using errcode = '22023';
  end if;
  if p_whole is null or (p_whole and p_city is not null) then
    raise exception 'a city or the whole trip, not both' using errcode = '22023';
  end if;
  if p_city is not null and not exists (select 1 from public.trip_stops s where s.trip_id = p_trip and s.city_id = p_city) then
    raise exception 'the city is not in the trip' using errcode = 'P0002';
  end if;
  if (select count(*) from public.trip_purchases() p where p.trip_id = p_trip and p.transaction_id = any (v_ids)) <> v_count then
    raise exception 'a purchase is not in the trip' using errcode = 'P0002';
  end if;
  -- All the instalments of a purchase say the same.
  update public.transactions t set trip_city_id = p_city, trip_whole = p_whole
  where t.id = any (v_ids)
     or t.installment_plan_id in (select o.installment_plan_id from public.transactions o where o.id = any (v_ids) and o.installment_plan_id is not null);
  return v_count;
end $function$;

revoke all on function public.transactions_forget_trip_part() from public, anon, authenticated;
revoke all on function public.trip_purchase_parts(uuid) from public, anon;
revoke all on function public.trip_city_spend(uuid) from public, anon;
revoke all on function public.set_purchases_part(uuid, uuid[], uuid, boolean) from public, anon;
grant execute on function public.trip_purchase_parts(uuid) to authenticated, service_role;
grant execute on function public.trip_city_spend(uuid) to authenticated, service_role;
grant execute on function public.set_purchases_part(uuid, uuid[], uuid, boolean) to authenticated, service_role;

comment on column public.transactions.trip_city_id is 'The city of its trip that a person said that the purchase is of; null: its day says it.';
comment on column public.transactions.trip_whole is 'A person said that the purchase is of the whole trip, and of no city.';
comment on function public.trip_purchase_parts(uuid) is
  'The purchases of a trip, each of a city, of the whole trip, or open: made on a day of more than one city (cities), with nobody having said which.';
comment on function public.trip_city_spend(uuid) is 'What each part of a trip cost, by trip_purchase_parts; the parts add up to trip_spend.';
comment on function public.set_purchases_part(uuid, uuid[], uuid, boolean) is 'Says of what city of a trip, or of the whole of it, some of its purchases are; with neither, their day says it again.';
