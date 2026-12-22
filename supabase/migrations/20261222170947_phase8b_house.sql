-- Phase 8B: who does what in the house, and ages on important dates.
-- New columns are nullable or have a default, so the app on production keeps working unchanged.

alter table public.chores
  add column assigned_to uuid references public.members (id) on delete set null;
comment on column public.chores.assigned_to is
  'The member who always does this chore. Null: the two take turns, and chores_turns() suggests whose turn it is.';

alter table public.important_dates
  add column year_known boolean not null default false;
comment on column public.important_dates.year_known is
  'True when the year of event_date is the real one (a birth, a wedding), so an age can be said.';

-- Whose turn each active chore is. In this order: the member set on the chore ("assigned"); the one member who did
-- all of the last times, two to four of them ("usual"); otherwise the member who did not do the last one ("turn").
-- Completions without an author are not counted. A chore with fewer than two authored completions gets no row.
create function public.chores_turns()
returns table (chore_id uuid, member_id uuid, display_name text, basis text)
language sql stable security invoker set search_path = ''
as $$
  with recent as (
    select k.chore_id, k.done_by,
           row_number() over (partition by k.chore_id order by k.done_on desc, k.created_at desc) as n
    from public.chore_completions k
    where k.done_by is not null
  ),
  last4 as (
    select r.chore_id, count(*) as times, count(distinct r.done_by) as people,
           (array_agg(r.done_by order by r.n))[1] as last_by
    from recent r
    where r.n <= 4
    group by r.chore_id
  ),
  pick as (
    select c.id as chore_id,
           case
             when c.assigned_to is not null then c.assigned_to
             when l.times >= 2 and l.people = 1 then l.last_by
             when l.times >= 2 then (
               select m.id from public.members m
               where m.id <> l.last_by
               order by (
                 select max(k.done_on) from public.chore_completions k
                 where k.chore_id = c.id and k.done_by = m.id
               ) nulls first, m.display_name
               limit 1
             )
           end as member_id,
           case
             when c.assigned_to is not null then 'assigned'
             when l.times >= 2 and l.people = 1 then 'usual'
             when l.times >= 2 then 'turn'
           end as basis
    from public.chores c
    left join last4 l on l.chore_id = c.id
    where c.is_active
  )
  select p.chore_id, p.member_id, m.display_name, p.basis
  from pick p
  join public.members m on m.id = p.member_id;
$$;

-- How many chores each member did in the last p_days days, today included (1 to 366; 30 by default).
-- Every member has a row, with zero when that is the case. Completions without an author come last, in a row
-- with no member, only when there are any.
create function public.chores_division(p_days integer default 30)
returns table (member_id uuid, display_name text, done integer)
language sql stable security invoker set search_path = ''
as $$
  with counted as (
    select k.done_by, count(*)::integer as done
    from public.chore_completions k
    where k.done_on > public.finance_today() - least(greatest(coalesce(p_days, 30), 1), 366)
      and k.done_on <= public.finance_today()
    group by k.done_by
  )
  select t.member_id, t.display_name, t.done
  from (
    select m.id as member_id, m.display_name, coalesce(c.done, 0) as done
    from public.members m
    left join counted c on c.done_by = m.id
    union all
    select null::uuid, null::text, c.done from counted c where c.done_by is null
  ) t
  order by t.display_name nulls last;
$$;

-- The same count, chore by chore: one row for each chore and member that has at least one completion in the period.
create function public.chores_division_by_chore(p_days integer default 30)
returns table (chore_id uuid, title text, member_id uuid, display_name text, done integer)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.title, k.done_by, m.display_name, count(*)::integer
  from public.chore_completions k
  join public.chores c on c.id = k.chore_id
  left join public.members m on m.id = k.done_by
  where k.done_on > public.finance_today() - least(greatest(coalesce(p_days, 30), 1), 366)
    and k.done_on <= public.finance_today()
  group by c.id, c.title, k.done_by, m.display_name
  order by c.title, m.display_name nulls last;
$$;

-- dates_overview gains two columns at the end: year_known, and turning (the age or the number of years on the
-- next occurrence), which is null unless the date is yearly, its year is known and the result is at least 1.
drop function public.dates_overview();
create function public.dates_overview()
returns table (
  date_id uuid, title text, kind text, is_yearly boolean, event_date date,
  next_on date, days_until integer, notify_days_before integer, year_known boolean, turning integer
)
language sql stable security invoker set search_path = ''
as $$
  select d.id, d.title, d.kind, d.is_yearly, d.event_date, n.next_on,
         n.next_on - public.finance_today(), d.notify_days_before, d.year_known,
         case
           when d.is_yearly and d.year_known
            and extract(year from n.next_on)::integer - extract(year from d.event_date)::integer >= 1
           then extract(year from n.next_on)::integer - extract(year from d.event_date)::integer
         end
  from public.important_dates d
  cross join lateral (
    select public.next_occurrence(d.event_date, d.is_yearly, public.finance_today()) as next_on
  ) n
  order by (n.next_on < public.finance_today()), n.next_on, d.title;
$$;

revoke all on function public.chores_turns() from public, anon;
revoke all on function public.chores_division(integer) from public, anon;
revoke all on function public.chores_division_by_chore(integer) from public, anon;
revoke all on function public.dates_overview() from public, anon;
grant execute on function public.chores_turns() to authenticated, service_role;
grant execute on function public.chores_division(integer) to authenticated, service_role;
grant execute on function public.chores_division_by_chore(integer) to authenticated, service_role;
grant execute on function public.dates_overview() to authenticated, service_role;
