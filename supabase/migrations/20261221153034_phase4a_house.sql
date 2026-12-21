-- My Brain v2, migration: the house (phase 4A).
-- Chores, one shopping list and the dates that matter. Like money, they belong to the
-- household: no owner and no visibility, every member reads and writes every row.

-- A chore that comes back every N days, counted from the day it was last done.
create table public.chores (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  every_days integer not null check (every_days between 1 and 730),
  next_due_on date not null,
  is_active boolean not null default true,
  notified_for date,                                   -- the due date already announced on WhatsApp
  legacy_id uuid unique,                               -- the row's id in the old Casa app
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.chore_completions (
  id uuid primary key default gen_random_uuid(),
  chore_id uuid not null references public.chores (id) on delete cascade,
  done_on date not null,
  done_by uuid references public.members (id),
  due_before date,                                     -- the chore's due date before this, for the undo
  source text not null default 'app' check (source in ('app', 'whatsapp', 'casa')),
  legacy_id uuid unique,
  created_at timestamptz not null default now()
);
create index chore_completions_chore_idx on public.chore_completions (chore_id, done_on desc);

-- The one shopping list. A bought item stays as history and leaves the list.
create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  quantity text,
  added_by uuid default auth.uid() references public.members (id),
  added_at timestamptz not null default now(),
  bought_at timestamptz,
  bought_by uuid references public.members (id),
  source text not null default 'app' check (source in ('app', 'whatsapp', 'casa')),
  legacy_id uuid unique
);
create unique index shopping_items_open_idx on public.shopping_items (lower(btrim(name)))
  where bought_at is null;

-- A birthday, an anniversary or another date. A yearly one comes back every year on its
-- day and month; the other kind happens once, on event_date.
create table public.important_dates (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date date not null,
  is_yearly boolean not null default true,
  kind text not null default 'birthday' check (kind in ('birthday', 'anniversary', 'other')),
  notify_days_before integer not null default 7 check (notify_days_before between 0 and 60),
  early_notified_for date,                             -- the occurrence already announced ahead
  day_notified_for date,                               -- the occurrence already announced on its day
  legacy_id uuid unique,
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger chores_touch before update on public.chores
  for each row execute function public.touch_updated_at();
create trigger important_dates_touch before update on public.important_dates
  for each row execute function public.touch_updated_at();

-- Row level security: any member of the household, nobody else.
do $$
declare t text;
begin
  foreach t in array array['chores', 'chore_completions', 'shopping_items', 'important_dates'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (exists (select 1 from public.members m where m.id = (select auth.uid())))
      with check (exists (select 1 from public.members m where m.id = (select auth.uid())))$p$,
      t || '_household', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- The chores with what a person needs to see: how many days to the due date (negative when
-- late), and when and by whom each was last done. Late ones first.
create function public.chores_overview(p_include_inactive boolean default false)
returns table (
  chore_id uuid, title text, every_days integer, next_due_on date, days_until integer,
  status text, last_done_on date, last_done_by text, times_done integer, is_active boolean
)
language sql stable security invoker set search_path = ''
as $$
  select c.id, c.title, c.every_days, c.next_due_on,
         c.next_due_on - public.finance_today(),
         case when c.next_due_on < public.finance_today() then 'late'
              when c.next_due_on = public.finance_today() then 'today'
              else 'ahead' end,
         l.done_on, m.display_name,
         (select count(*)::integer from public.chore_completions x where x.chore_id = c.id),
         c.is_active
  from public.chores c
  left join lateral (
    select k.done_on, k.done_by from public.chore_completions k
    where k.chore_id = c.id order by k.done_on desc, k.created_at desc limit 1
  ) l on true
  left join public.members m on m.id = l.done_by
  where c.is_active or p_include_inactive
  order by c.next_due_on, c.title;
$$;

-- Marks a chore as done on a day (today by default) by a member (the caller by default) and
-- moves its due date to the last day it was done plus its interval.
create function public.complete_chore(
  p_chore_id uuid,
  p_done_on date default null,
  p_done_by uuid default null,
  p_source text default 'app'
)
returns table (completion_id uuid, title text, done_on date, next_due_on date)
language plpgsql security invoker set search_path = ''
as $$
#variable_conflict use_column
declare
  v_chore public.chores%rowtype;
  v_on date := coalesce(p_done_on, public.finance_today());
  v_id uuid;
  v_next date;
begin
  select * into v_chore from public.chores c where c.id = p_chore_id for update;
  if not found then
    raise exception 'chore not found';
  end if;
  if v_on > public.finance_today() then
    raise exception 'a chore cannot be done in the future';
  end if;

  insert into public.chore_completions (chore_id, done_on, done_by, due_before, source)
  values (p_chore_id, v_on, coalesce(p_done_by, auth.uid()), v_chore.next_due_on, p_source)
  returning id into v_id;

  select max(k.done_on) + v_chore.every_days into v_next
  from public.chore_completions k where k.chore_id = p_chore_id;
  update public.chores c set next_due_on = v_next where c.id = p_chore_id;

  return query select v_id, v_chore.title, v_on, v_next;
end $$;

-- Undoes one completion. When it was the latest, the chore goes back to the due date it had.
create function public.undo_chore_completion(p_completion_id uuid)
returns table (chore_id uuid, title text, next_due_on date)
language plpgsql security invoker set search_path = ''
as $$
#variable_conflict use_column
declare
  v_done public.chore_completions%rowtype;
  v_latest boolean;
begin
  select * into v_done from public.chore_completions k where k.id = p_completion_id;
  if not found then
    raise exception 'completion not found';
  end if;
  select not exists (
    select 1 from public.chore_completions k
    where k.chore_id = v_done.chore_id and k.id <> v_done.id
      and (k.done_on, k.created_at) > (v_done.done_on, v_done.created_at)
  ) into v_latest;

  delete from public.chore_completions k where k.id = p_completion_id;
  if v_latest and v_done.due_before is not null then
    update public.chores c set next_due_on = v_done.due_before where c.id = v_done.chore_id;
  end if;

  return query select c.id, c.title, c.next_due_on from public.chores c where c.id = v_done.chore_id;
end $$;

-- Puts an item on the list. When it is already there (same name, case ignored), nothing is
-- duplicated: the quantity is updated when one is given.
create function public.shopping_add(
  p_name text,
  p_quantity text default null,
  p_source text default 'app'
)
returns table (item_id uuid, name text, quantity text, already_listed boolean)
language plpgsql security invoker set search_path = ''
as $$
#variable_conflict use_column
declare
  v_name text := nullif(btrim(p_name), '');
  v_quantity text := nullif(btrim(p_quantity), '');
  v_id uuid;
begin
  if v_name is null then
    raise exception 'an item needs a name';
  end if;
  select s.id into v_id from public.shopping_items s
  where s.bought_at is null and lower(btrim(s.name)) = lower(v_name);

  if v_id is not null then
    update public.shopping_items s set quantity = coalesce(v_quantity, s.quantity) where s.id = v_id;
    return query select s.id, s.name, s.quantity, true from public.shopping_items s where s.id = v_id;
    return;
  end if;

  return query
    insert into public.shopping_items as s (name, quantity, source)
    values (v_name, v_quantity, p_source)
    returning s.id, s.name, s.quantity, false;
end $$;

-- The next occurrence of a date: this year's day, or next year's when it has passed.
-- 29 February falls on 28 February in a year without it.
create function public.next_occurrence(p_event date, p_yearly boolean, p_today date)
returns date
language sql immutable set search_path = ''
as $$
  select case
    when not p_yearly then p_event
    when y.this_year >= p_today then y.this_year
    else (p_event + make_interval(years => y.years + 1))::date
  end
  from (
    select extract(year from p_today)::integer - extract(year from p_event)::integer as years,
           (p_event + make_interval(years => extract(year from p_today)::integer
                                             - extract(year from p_event)::integer))::date as this_year
  ) y;
$$;

-- The dates with their next occurrence and how many days are left. A date that happened
-- once and has passed has a negative days_until.
create function public.dates_overview()
returns table (
  date_id uuid, title text, kind text, is_yearly boolean, event_date date,
  next_on date, days_until integer, notify_days_before integer
)
language sql stable security invoker set search_path = ''
as $$
  select d.id, d.title, d.kind, d.is_yearly, d.event_date, n.next_on,
         n.next_on - public.finance_today(), d.notify_days_before
  from public.important_dates d
  cross join lateral (
    select public.next_occurrence(d.event_date, d.is_yearly, public.finance_today()) as next_on
  ) n
  order by (n.next_on < public.finance_today()), n.next_on, d.title;
$$;

-- What the WhatsApp door announces about the house, once each, to every member with a phone:
--   chore_due   a chore whose due date arrived (days = how many days late)
--   date_early  a date coming in notify_days_before days or fewer (days = days left)
--   date_today  a date that is today
-- Nothing is returned before p_after, the household's local time. Each row is claimed in the
-- same statement, so two runs never announce it twice. Only the server's secret key may call it.
create function public.claim_house_notices(p_after time default '08:00')
returns table (
  notice text, item_id uuid, title text, on_date date, days integer,
  member_id uuid, display_name text, phone text, timezone text
)
language plpgsql security invoker set search_path = ''
as $$
#variable_conflict use_column
declare
  v_today date := public.finance_today();
begin
  if (now() at time zone 'America/Recife')::time < p_after then
    return;
  end if;

  return query
  with due_chores as (
    update public.chores c
    set notified_for = c.next_due_on
    where c.is_active and c.next_due_on <= v_today
      and c.notified_for is distinct from c.next_due_on
    returning 'chore_due'::text as notice, c.id, c.title, c.next_due_on as on_date,
              (v_today - c.next_due_on) as days
  ),
  occ as (
    select d.id, public.next_occurrence(d.event_date, d.is_yearly, v_today) as next_on
    from public.important_dates d
  ),
  today_dates as (
    update public.important_dates d
    set day_notified_for = o.next_on
    from occ o
    where o.id = d.id and o.next_on = v_today
      and d.day_notified_for is distinct from o.next_on
    returning 'date_today'::text as notice, d.id, d.title, o.next_on as on_date, 0 as days
  ),
  early_dates as (
    update public.important_dates d
    set early_notified_for = o.next_on
    from occ o
    where o.id = d.id and d.notify_days_before > 0
      and o.next_on > v_today and o.next_on - v_today <= d.notify_days_before
      and d.early_notified_for is distinct from o.next_on
    returning 'date_early'::text as notice, d.id, d.title, o.next_on as on_date,
              (o.next_on - v_today) as days
  ),
  notices as (
    select * from due_chores
    union all select * from today_dates
    union all select * from early_dates
  )
  select n.notice, n.id, n.title, n.on_date, n.days, m.id, m.display_name, m.phone, m.timezone
  from notices n
  cross join public.members m
  where m.phone is not null
  order by n.notice, n.on_date, n.title;
end $$;

revoke all on function public.chores_overview(boolean) from public, anon;
revoke all on function public.complete_chore(uuid, date, uuid, text) from public, anon;
revoke all on function public.undo_chore_completion(uuid) from public, anon;
revoke all on function public.shopping_add(text, text, text) from public, anon;
revoke all on function public.next_occurrence(date, boolean, date) from public, anon;
revoke all on function public.dates_overview() from public, anon;
grant execute on function public.chores_overview(boolean) to authenticated, service_role;
grant execute on function public.complete_chore(uuid, date, uuid, text) to authenticated, service_role;
grant execute on function public.undo_chore_completion(uuid) to authenticated, service_role;
grant execute on function public.shopping_add(text, text, text) to authenticated, service_role;
grant execute on function public.next_occurrence(date, boolean, date) to authenticated, service_role;
grant execute on function public.dates_overview() to authenticated, service_role;
revoke all on function public.claim_house_notices(time) from public, anon, authenticated;
grant execute on function public.claim_house_notices(time) to service_role;
