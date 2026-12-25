-- Phase 32: the week, told to each member on WhatsApp on Sunday evening.
-- No money in it: what a card bought is only paid the month after, so a week of spending says little.

-- 1. Which week was already told to whom. Only the server's secret key reads and writes it.
create table public.weekly_summaries (
  member_id uuid not null references public.members (id) on delete cascade,
  week_start date not null,                            -- the Monday of the week that was told
  claimed_at timestamptz not null default now(),
  primary key (member_id, week_start)
);
alter table public.weekly_summaries enable row level security;
revoke all on public.weekly_summaries from public, anon, authenticated;
grant select, insert on public.weekly_summaries to service_role;

-- 2. The members whose week is to be told now, each once: on Sunday from 19:00 to 21:59 of their own time, the
-- week that starts the next day; and, when that hour was missed, on Monday from 08:00 to 11:59, the week that
-- starts that day. Claimed in the same statement, so two runs never tell it twice. Only the server's secret key.
create function public.claim_weekly_summaries(p_now timestamptz default now())
returns table (member_id uuid, display_name text, phone text, timezone text, week_start date)
language sql security invoker set search_path = ''
as $$
  with here as (
    select m.id, m.display_name, m.phone, coalesce(m.timezone, 'America/Recife') as tz,
           (p_now at time zone coalesce(m.timezone, 'America/Recife')) as local
    from public.members m
    where m.phone is not null
  ),
  due as (
    select h.id, h.display_name, h.phone, h.tz,
           case
             when extract(isodow from h.local) = 7 and h.local::time >= time '19:00' and h.local::time < time '22:00'
               then h.local::date + 1
             when extract(isodow from h.local) = 1 and h.local::time >= time '08:00' and h.local::time < time '12:00'
               then h.local::date
           end as week_start
    from here h
  ),
  claimed as (
    insert into public.weekly_summaries (member_id, week_start)
    select d.id, d.week_start from due d where d.week_start is not null
    on conflict do nothing
    returning weekly_summaries.member_id, weekly_summaries.week_start
  )
  select c.member_id, d.display_name, d.phone, d.tz, c.week_start
  from claimed c join due d on d.id = c.member_id
  order by d.display_name
$$;
revoke all on function public.claim_weekly_summaries(timestamptz) from public, anon, authenticated;
grant execute on function public.claim_weekly_summaries(timestamptz) to service_role;

-- 3. The week of the member who asks, from the Monday given to its Sunday: only what that member may read.
--   reminders      open ones due in the week: id, title, due_at, household; at most 12, the earliest
--   reminders_more how many others are due in the week
--   reminders_late how many open ones were due before the week
--   appointments   records of the kind 'appointment' in the week: id, title, on_day, at (null when it has no time),
--                  household; not one that a reminder of the same day already tells
--   dates          the dates of the house that fall in the week: id, title, kind, on_day
--   trips          trips with a day in the week, or that start in the thirty days after it began: id, title,
--                  starts_on, ends_on, days_until (from today; negative or zero when it has begun)
--   expiries       what expires in the week: id, title, expires_on
--   chores         week: those due in the week (id, title, on_day), at most 8, and week_more;
--                  late: how many are past their day before the week, and late_list, the five oldest of them
--                  (id, title, on_day, days_late, counted to today);
--                  done: how many were done in the house in the seven days before the week, with no names;
--                  caught_up: those done in those days that were over fifteen days past their day (title,
--                  days_late), the three latest of them
--   pending        how many actions wait for this member's word
--   shopping       how many items are on the list
create function public.weekly_summary(p_week_start date)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_from date := p_week_start;
  v_to date := p_week_start + 6;
  v_tz text;
  v_today date := public.finance_today();
begin
  if not public.is_member() then
    raise exception 'only a member has a week' using errcode = '42501';
  end if;
  if p_week_start is null or extract(isodow from p_week_start) <> 1 then
    raise exception 'the week starts on a Monday' using errcode = '22023';
  end if;
  select coalesce(m.timezone, 'America/Recife') into v_tz from public.members m where m.id = (select auth.uid());

  return jsonb_build_object(
    'from', v_from,
    'to', v_to,
    'today', v_today,
    'reminders', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'due_at', x.due_at, 'household', x.visibility = 'household') order by x.due_at, x.id)
      from (
        select r.id, r.title, r.due_at, r.visibility
        from public.reminders r
        where r.done_at is null and (r.due_at at time zone v_tz)::date between v_from and v_to
        order by r.due_at, r.id limit 12
      ) x), '[]'::jsonb),
    'reminders_more', greatest((
      select count(*) from public.reminders r
      where r.done_at is null and (r.due_at at time zone v_tz)::date between v_from and v_to) - 12, 0),
    'reminders_late', (
      select count(*) from public.reminders r
      where r.done_at is null and (r.due_at at time zone v_tz)::date < v_from),
    'appointments', coalesce((
      select jsonb_agg(jsonb_build_object('id', e.id, 'title', coalesce(nullif(btrim(e.summary), ''), left(e.raw_text, 120)),
               'on_day', w.local_day, 'at', case when w.whole_day then null else e.occurred_at end,
               'household', e.visibility = 'household') order by e.occurred_at, e.id)
      from public.entries e
      cross join lateral (
        select (e.occurred_at at time zone v_tz)::date as local_day,
               (e.occurred_at at time zone v_tz)::time = time '12:00' as whole_day
      ) w
      where e.kind = 'appointment' and w.local_day between v_from and v_to
        and not exists (
          select 1 from public.reminders r
          where r.entry_id = e.id and r.done_at is null and (r.due_at at time zone v_tz)::date = w.local_day)
      ), '[]'::jsonb),
    'dates', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'title', d.title, 'kind', d.kind, 'on_day', n.next_on) order by n.next_on, d.title)
      from public.important_dates d
      cross join lateral (select public.next_occurrence(d.event_date, d.is_yearly, v_from) as next_on) n
      where n.next_on between v_from and v_to), '[]'::jsonb),
    'trips', coalesce((
      select jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'starts_on', s.starts_on, 'ends_on', s.ends_on,
               'days_until', s.starts_on - v_today) order by s.starts_on, t.title)
      from public.trips t
      join (select x.trip_id, min(x.starts_on) as starts_on, max(x.ends_on) as ends_on
            from public.trip_stops x group by x.trip_id) s on s.trip_id = t.id
      where (s.starts_on <= v_to and s.ends_on >= v_from)
         or (s.starts_on > v_to and s.starts_on - v_from <= 30)), '[]'::jsonb),
    'expiries', coalesce((
      select jsonb_agg(jsonb_build_object('id', x.entry_id, 'title', x.title, 'expires_on', x.expires_on) order by x.expires_on, x.title)
      from public.expiries(true) x
      where x.expires_on between v_from and v_to), '[]'::jsonb),
    'chores', jsonb_build_object(
      'late', (select count(*) from public.chores c where c.is_active and c.next_due_on < v_from),
      'week', coalesce((
        select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'on_day', x.next_due_on) order by x.next_due_on, x.title)
        from (
          select c.id, c.title, c.next_due_on from public.chores c
          where c.is_active and c.next_due_on between v_from and v_to
          order by c.next_due_on, c.title limit 8
        ) x), '[]'::jsonb),
      'week_more', greatest((
        select count(*) from public.chores c
        where c.is_active and c.next_due_on between v_from and v_to) - 8, 0),
      'late_list', coalesce((
        select jsonb_agg(jsonb_build_object('id', x.id, 'title', x.title, 'on_day', x.next_due_on, 'days_late', v_today - x.next_due_on) order by x.next_due_on, x.title)
        from (
          select c.id, c.title, c.next_due_on from public.chores c
          where c.is_active and c.next_due_on < v_from
          order by c.next_due_on, c.title limit 5
        ) x), '[]'::jsonb),
      'done', (select count(*) from public.chore_completions k where k.done_on between v_from - 7 and v_from - 1),
      'caught_up', coalesce((
        select jsonb_agg(jsonb_build_object('title', x.title, 'days_late', x.days_late) order by x.days_late desc, x.title)
        from (
          select c.title, max(k.done_on - k.due_before) as days_late
          from public.chore_completions k join public.chores c on c.id = k.chore_id
          where k.done_on between v_from - 7 and v_from - 1 and k.done_on - k.due_before > 15
          group by c.id, c.title
          order by max(k.done_on - k.due_before) desc, c.title limit 3
        ) x), '[]'::jsonb)),
    'pending', (select count(*) from public.pending_actions p where p.status = 'proposed'),
    'shopping', (select count(*) from public.shopping_items i where i.bought_at is null)
  );
end $$;
revoke all on function public.weekly_summary(date) from public, anon;
grant execute on function public.weekly_summary(date) to authenticated;
