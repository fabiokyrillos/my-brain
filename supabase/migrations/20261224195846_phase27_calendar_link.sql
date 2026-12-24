-- Phase 27: a secret link by which a member's calendar app reads what has a day: the open reminders, the dates,
-- the trips and what expires. Only the hash of the secret is kept: the link is shown once, when it is made.

-- 1. One link for a member. The member gone, the link goes.
create table public.calendar_links (
  member_id uuid primary key references public.members (id) on delete cascade,
  token_hash text not null unique,
  created_at timestamptz not null default now(),
  last_read_at timestamptz
);

alter table public.calendar_links enable row level security;
create policy calendar_links_own_read on public.calendar_links for select to authenticated
  using (member_id = (select auth.uid()));
create policy calendar_links_own_delete on public.calendar_links for delete to authenticated
  using (member_id = (select auth.uid()));
revoke all on public.calendar_links from public, anon, authenticated;
grant select (member_id, created_at, last_read_at), delete on public.calendar_links to authenticated;

-- 2. A new link for the member who asks: the secret, given this once. The link of before stops working.
create function public.calendar_link_new() returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid := (select auth.uid());
  v_token text;
begin
  if v_member is null or not exists (select 1 from public.members m where m.id = v_member) then
    raise exception 'only a member has a calendar link' using errcode = '42501';
  end if;
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.calendar_links (member_id, token_hash)
  values (v_member, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'))
  on conflict (member_id) do update set token_hash = excluded.token_hash, created_at = now(), last_read_at = null;
  return v_token;
end $$;

-- When a calendar should ring for a day: at nine in the morning of that day, and, with days of warning, at nine
-- that many days before. As durations from the beginning of the day, the way a calendar file writes them.
create function public.calendar_alarms(p_days integer) returns text[]
language sql immutable set search_path = '' as $$
  select case when coalesce(p_days, 0) <= 0 then array['PT9H']
              else array['PT9H', '-P' || (p_days - 1) || 'DT15H'] end
$$;

-- 3. What the calendar of the member of that secret shows, and nothing for a secret that is not one. It runs with
-- no session, so it says by itself what that member may read: the private things of the other are never in it.
-- reminder: an open one, at its time (at_time), with how it repeats. date: a day, every year or once.
-- trip: from the first day of its first stop to the last of its last. expiry: a record on the day it expires.
-- until_day is the day after the last one. No amount, no file and no text of a record but its title.
create function public.calendar_feed(p_token text)
returns table (uid text, kind text, title text, on_day date, until_day date, at_time timestamptz, repeats text, alarms text[])
language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid;
begin
  if p_token is null or length(p_token) <> 64 then
    return;
  end if;
  update public.calendar_links l set last_read_at = now()
  where l.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  returning l.member_id into v_member;
  if v_member is null then
    return;
  end if;

  return query
  select 'reminder-' || r.id::text, 'reminder', r.title, null::date, null::date, r.due_at,
         nullif(r.recurrence, 'none'), array['PT0S']
  from public.reminders r
  where r.done_at is null and (r.owner_id = v_member or r.visibility = 'household')
  union all
  select 'date-' || d.id::text, 'date', d.title, d.event_date, d.event_date + 1, null,
         case when d.is_yearly then 'yearly' end, public.calendar_alarms(d.notify_days_before)
  from public.important_dates d
  union all
  select 'trip-' || t.id::text, 'trip', t.title, s.first_day, s.last_day + 1, null, null, array[]::text[]
  from public.trips t
  join (select ts.trip_id, min(ts.starts_on) as first_day, max(ts.ends_on) as last_day
        from public.trip_stops ts group by ts.trip_id) s on s.trip_id = t.id
  union all
  select 'expiry-' || e.id::text, 'expiry', coalesce(nullif(btrim(e.summary), ''), left(e.raw_text, 120)),
         e.expires_on, e.expires_on + 1, null, null, public.calendar_alarms(e.warn_days)
  from public.entries e
  where e.expires_on is not null and (e.owner_id = v_member or e.visibility = 'household')
  order by 2, 1;
end $$;

revoke all on function public.calendar_link_new() from public, anon;
revoke all on function public.calendar_alarms(integer) from public, anon, authenticated;
revoke all on function public.calendar_feed(text) from public;
grant execute on function public.calendar_link_new() to authenticated;
grant execute on function public.calendar_feed(text) to anon, authenticated;
