-- Phase 12: what a trip cost, and the first tables closed to accounts that are not members.

-- 1. Only members. Since the first migration, people, entries, reminders, conversations and pending actions asked
-- only for a signed-in account, and `members` (with its phone numbers) could be read by any. The later tables ask
-- for a row in `members`; these now do too. A policy of `members` cannot read `members` itself, so the question
-- is asked by a function that answers only yes or no about the caller.
create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.id = (select auth.uid()))
$$;
revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

drop policy members_read on public.members;
create policy members_read on public.members for select to authenticated using ((select public.is_member()));

do $$
declare t text;
begin
  foreach t in array array['people', 'entries', 'reminders'] loop
    execute format('drop policy %I on public.%I', t || '_read', t);
    execute format('drop policy %I on public.%I', t || '_insert', t);
    execute format('drop policy %I on public.%I', t || '_update', t);
    execute format('drop policy %I on public.%I', t || '_delete', t);
    execute format($p$create policy %I on public.%I for select to authenticated
      using ((select public.is_member()) and (owner_id = (select auth.uid()) or visibility = 'household'))$p$, t || '_read', t);
    execute format($p$create policy %I on public.%I for insert to authenticated
      with check ((select public.is_member()) and owner_id = (select auth.uid()))$p$, t || '_insert', t);
    execute format($p$create policy %I on public.%I for update to authenticated
      using ((select public.is_member()) and (owner_id = (select auth.uid()) or visibility = 'household'))
      with check ((select public.is_member()) and (owner_id = (select auth.uid()) or visibility = 'household'))$p$, t || '_update', t);
    execute format($p$create policy %I on public.%I for delete to authenticated
      using ((select public.is_member()) and (owner_id = (select auth.uid()) or visibility = 'household'))$p$, t || '_delete', t);
  end loop;

  foreach t in array array['conversations', 'pending_actions'] loop
    execute format('drop policy %I on public.%I', t || '_own', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using ((select public.is_member()) and owner_id = (select auth.uid()))
      with check ((select public.is_member()) and owner_id = (select auth.uid()))$p$, t || '_own', t);
  end loop;
end $$;

-- 2. A purchase can be of a trip. Left empty, a purchase of the category "Viagens" is of the trip whose dates
-- hold the day it was made; said by hand, it is of the trip named, whatever its day (a ticket bought months before).
alter table public.transactions add column trip_id uuid references public.trips (id) on delete set null;
create index transactions_trip_idx on public.transactions (trip_id) where trip_id is not null;

-- A purchase is one transaction, or all the instalments of one plan: it counts whole, also what is still to be paid.
-- Listed: the purchases of the category "Viagens" and those given to a trip by hand.
create function public.trip_purchases()
returns table (
  purchase_id uuid, transaction_id uuid, plan_id uuid, first_on date, description text, category text,
  total numeric, paid numeric, installments integer, installments_paid integer, trip_id uuid, how text
)
language sql stable security invoker set search_path = ''
as $$
  with p as (
    select coalesce(t.installment_plan_id, t.id) as purchase_id,
           (array_agg(t.id order by t.occurred_on, t.installment_number nulls first, t.created_at))[1] as transaction_id,
           t.installment_plan_id as plan_id,
           min(t.occurred_on) as first_on,
           (array_agg(t.description order by t.occurred_on, t.installment_number nulls first, t.created_at))[1] as description,
           (array_agg(c.name order by t.occurred_on, t.installment_number nulls first, t.created_at))[1] as category,
           sum(t.amount) as total,
           coalesce(sum(t.amount) filter (where t.occurred_on <= public.finance_today()), 0) as paid,
           count(*)::integer as installments,
           (count(*) filter (where t.occurred_on <= public.finance_today()))::integer as installments_paid,
           (array_agg(t.trip_id order by t.occurred_on, t.created_at) filter (where t.trip_id is not null))[1] as linked,
           bool_or(lower(c.name) = 'viagens') as travel
    from public.transactions t
    join public.categories c on c.id = t.category_id
    where t.kind = 'expense'
    group by coalesce(t.installment_plan_id, t.id), t.installment_plan_id
  ),
  r as (
    select s.trip_id, min(s.starts_on) as starts_on, max(s.ends_on) as ends_on
    from public.trip_stops s group by s.trip_id
  )
  select p.purchase_id, p.transaction_id, p.plan_id, p.first_on, p.description, p.category,
         p.total, p.paid, p.installments, p.installments_paid,
         coalesce(p.linked, d.trip_id),
         case when p.linked is not null then 'linked' when d.trip_id is not null then 'dates' end
  from p
  left join lateral (
    select r.trip_id from r
    where p.linked is null and p.travel and p.first_on between r.starts_on and r.ends_on
    order by r.starts_on, r.trip_id limit 1
  ) d on true
  where p.travel or p.linked is not null
  order by p.first_on desc, p.description
$$;

-- What each trip cost: all of it, and what has already come due.
create function public.trip_spend()
returns table (trip_id uuid, total numeric, paid numeric, purchases integer, by_hand integer)
language sql stable security invoker set search_path = ''
as $$
  select x.trip_id, sum(x.total), sum(x.paid), count(*)::integer, (count(*) filter (where x.how = 'linked'))::integer
  from public.trip_purchases() x
  where x.trip_id is not null
  group by x.trip_id
$$;

-- Gives a purchase to a trip, or takes it back (p_trip_id null): the transaction and, when it is an instalment,
-- every instalment of its plan. Returns how many rows changed.
create function public.set_purchase_trip(p_transaction_id uuid, p_trip_id uuid) returns integer
language plpgsql security invoker set search_path = ''
as $$
declare v_plan uuid; v_kind text; v_rows integer;
begin
  select t.installment_plan_id, t.kind into v_plan, v_kind from public.transactions t where t.id = p_transaction_id;
  if not found then raise exception 'transaction not found' using errcode = 'P0002'; end if;
  if v_kind <> 'expense' then raise exception 'only an expense can be of a trip' using errcode = '22023'; end if;
  if p_trip_id is not null and not exists (select 1 from public.trips x where x.id = p_trip_id) then
    raise exception 'trip not found' using errcode = 'P0002';
  end if;
  update public.transactions t set trip_id = p_trip_id
   where (v_plan is not null and t.installment_plan_id = v_plan) or t.id = p_transaction_id;
  get diagnostics v_rows = row_count;
  return v_rows;
end $$;

revoke all on function public.trip_purchases() from public, anon;
revoke all on function public.trip_spend() from public, anon;
revoke all on function public.set_purchase_trip(uuid, uuid) from public, anon;
grant execute on function public.trip_purchases() to authenticated;
grant execute on function public.trip_spend() to authenticated;
grant execute on function public.set_purchase_trip(uuid, uuid) to authenticated;
