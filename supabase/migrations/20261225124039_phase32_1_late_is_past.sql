-- Phase 32.1: late means past.
-- The week is told on Sunday evening, before it starts. Until now what was due that same Sunday and was still to
-- come was counted as late: a reminder for 21:00, at 19:00; a task of that day. Now a reminder is late only when
-- its moment has passed, and a task only when its day has. The same function, the same answer; three lines change:
--   reminders_late     open ones due before the week whose moment has passed
--   chores.late        active ones whose day is before the week and before today
--   chores.late_list   the five oldest of those, so days_late is never under 1
create or replace function public.weekly_summary(p_week_start date)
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
      where r.done_at is null and r.due_at < now() and (r.due_at at time zone v_tz)::date < v_from),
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
      'late', (select count(*) from public.chores c where c.is_active and c.next_due_on < v_from and c.next_due_on < v_today),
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
          where c.is_active and c.next_due_on < v_from and c.next_due_on < v_today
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
