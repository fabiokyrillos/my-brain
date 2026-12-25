-- Phase 29: "Para arrumar", what in the transactions asks to be put in order; and the appointments of the records
-- in the calendar of a secret link.

-- 1. What a member said is right as it is, and is not shown again: the key of a row of finance_tidy().
create table public.tidy_dismissed (
  key text primary key check (length(key) between 8 and 200),
  created_by uuid references public.members (id) default auth.uid(),
  created_at timestamptz not null default now()
);

alter table public.tidy_dismissed enable row level security;
create policy tidy_dismissed_members on public.tidy_dismissed for all to authenticated
  using (public.is_member()) with check (public.is_member());
revoke all on public.tidy_dismissed from public, anon, authenticated;
grant select, insert, delete on public.tidy_dismissed to authenticated;

-- 2. What asks to be put in order, one row for each thing, by part and, in a part, the largest first. A description
-- is the same whatever its capitals and spaces; label is its most used spelling. ids: every transaction of the row.
-- spelling: a description written in more than one way. choices: each way, how many, and their ids.
-- category: a description in more than one category of its kind. choices: each category, how many, and their ids.
-- duplicate: more than one transaction of the same kind, day, amount and description (of a purchase in instalments,
--   only the first one counts). amount and day are theirs. choices: each one.
-- payer: incomes with nobody who paid, by description. amount: their sum.
-- subcategory: expenses with no subcategory in a category that has some, by category and description. amount: their sum.
-- key says what a member may dismiss (none for a spelling, which is always to be put right); a duplicate comes back
-- when one more appears, a description when it enters one more category.
create function public.finance_tidy()
returns table (
  part text, key text, kind text, label text, items integer, amount numeric, day date,
  category_id uuid, category text, choices jsonb, ids uuid[]
)
language sql stable security invoker set search_path = ''
as $$
  with t as (
    select x.id, x.kind, x.occurred_on, x.amount, x.description, x.category_id, x.subcategory_id, x.counterparty,
           x.payment_method, x.installment_number, x.created_at,
           lower(regexp_replace(btrim(x.description), '\s+', ' ', 'g')) as norm
    from public.transactions x
  ),
  named as (
    select distinct on (s.kind, s.norm) s.kind, s.norm, s.description as label
    from (select t.kind, t.norm, t.description, count(*) as n, min(t.created_at) as first_at
          from t group by t.kind, t.norm, t.description) s
    order by s.kind, s.norm, s.n desc, s.first_at, s.description
  ),
  sp as (
    select t.kind, t.norm, t.description, count(*)::integer as n, array_agg(t.id order by t.occurred_on, t.id) as ids
    from t group by t.kind, t.norm, t.description
  ),
  spelling as (
    select 'spelling'::text as part, null::text as key, sp.kind, n.label, sum(sp.n)::integer as items,
           null::numeric as amount, null::date as day, null::uuid as category_id, null::text as category,
           jsonb_agg(jsonb_build_object('description', sp.description, 'items', sp.n, 'ids', to_jsonb(sp.ids))
                     order by sp.n desc, sp.description) as choices,
           (select array_agg(t2.id order by t2.occurred_on, t2.id) from t t2 where t2.kind = sp.kind and t2.norm = sp.norm) as ids
    from sp join named n on n.kind = sp.kind and n.norm = sp.norm
    group by sp.kind, sp.norm, n.label
    having count(*) > 1
  ),
  ca as (
    select t.kind, t.norm, t.category_id, count(*)::integer as n, array_agg(t.id order by t.occurred_on, t.id) as ids
    from t group by t.kind, t.norm, t.category_id
  ),
  category as (
    select 'category'::text,
           'category:' || ca.kind || ':' || md5(ca.norm) || ':' || md5(string_agg(ca.category_id::text, ',' order by ca.category_id::text)),
           ca.kind, n.label, sum(ca.n)::integer, null::numeric, null::date, null::uuid, null::text,
           jsonb_agg(jsonb_build_object('category_id', ca.category_id, 'category', c.name, 'items', ca.n, 'ids', to_jsonb(ca.ids))
                     order by ca.n desc, c.name),
           (select array_agg(t2.id order by t2.occurred_on, t2.id) from t t2 where t2.kind = ca.kind and t2.norm = ca.norm)
    from ca
    join public.categories c on c.id = ca.category_id
    join named n on n.kind = ca.kind and n.norm = ca.norm
    group by ca.kind, ca.norm, n.label
    having count(*) > 1
  ),
  duplicate as (
    select 'duplicate'::text,
           'duplicate:' || t.kind || ':' || t.occurred_on::text || ':' || t.amount::text || ':' || md5(t.norm) || ':' || count(*)::text,
           t.kind, n.label, count(*)::integer, t.amount, t.occurred_on, null::uuid, null::text,
           jsonb_agg(jsonb_build_object('id', t.id, 'description', t.description, 'category', c.name, 'payment_method', t.payment_method)
                     order by t.created_at, t.id),
           array_agg(t.id order by t.created_at, t.id)
    from t
    join public.categories c on c.id = t.category_id
    join named n on n.kind = t.kind and n.norm = t.norm
    where t.installment_number is null or t.installment_number = 1
    group by t.kind, t.occurred_on, t.amount, t.norm, n.label
    having count(*) > 1
  ),
  payer as (
    select 'payer'::text, 'payer:' || md5(t.norm), 'income'::text, n.label, count(*)::integer, sum(t.amount), null::date,
           null::uuid, null::text, null::jsonb, array_agg(t.id order by t.occurred_on, t.id)
    from t join named n on n.kind = t.kind and n.norm = t.norm
    where t.kind = 'income' and nullif(btrim(coalesce(t.counterparty, '')), '') is null
    group by t.norm, n.label
  ),
  subcategory as (
    select 'subcategory'::text, 'subcategory:' || t.category_id::text || ':' || md5(t.norm), 'expense'::text, n.label,
           count(*)::integer, sum(t.amount), null::date, t.category_id, c.name, null::jsonb,
           array_agg(t.id order by t.occurred_on, t.id)
    from t
    join public.categories c on c.id = t.category_id
    join named n on n.kind = t.kind and n.norm = t.norm
    where t.kind = 'expense' and t.subcategory_id is null
      and exists (select 1 from public.subcategories s where s.category_id = t.category_id)
    group by t.category_id, c.name, t.norm, n.label
  )
  select u.part, u.key, u.kind, u.label, u.items, u.amount, u.day, u.category_id, u.category, u.choices, u.ids
  from (
    select * from spelling union all select * from category union all select * from duplicate
    union all select * from payer union all select * from subcategory
  ) u
  where u.key is null or not exists (select 1 from public.tidy_dismissed d where d.key = u.key)
  order by array_position(array['spelling', 'category', 'duplicate', 'payer', 'subcategory'], u.part),
           u.items desc, u.label, u.day desc nulls last, u.key
$$;

-- How many things ask to be put in order.
create function public.finance_tidy_count() returns integer
language sql stable security invoker set search_path = ''
as $$ select count(*)::integer from public.finance_tidy() $$;

revoke all on function public.finance_tidy() from public, anon;
revoke all on function public.finance_tidy_count() from public, anon;
grant execute on function public.finance_tidy() to authenticated;
grant execute on function public.finance_tidy_count() to authenticated;

-- 3. The calendar of a secret link also shows the appointments of the records that its member may read, from thirty
-- days ago on. appointment: a record of the kind 'appointment'; one saved with no time (it is kept at noon in the
-- zone of who wrote it) is a whole day, another is a moment. It rings by its reminder, when it has one: no alarm.
create or replace function public.calendar_feed(p_token text)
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
  union all
  select 'appointment-' || e.id::text, 'appointment', coalesce(nullif(btrim(e.summary), ''), left(e.raw_text, 120)),
         case when w.whole_day then w.local_day end, case when w.whole_day then w.local_day + 1 end,
         case when not w.whole_day then e.occurred_at end, null, array[]::text[]
  from public.entries e
  left join public.members m on m.id = e.owner_id
  cross join lateral (
    select (e.occurred_at at time zone coalesce(m.timezone, 'America/Recife'))::date as local_day,
           (e.occurred_at at time zone coalesce(m.timezone, 'America/Recife'))::time = time '12:00' as whole_day
  ) w
  where e.kind = 'appointment' and e.occurred_at >= now() - interval '30 days'
    and (e.owner_id = v_member or e.visibility = 'household')
  order by 2, 1;
end $$;
