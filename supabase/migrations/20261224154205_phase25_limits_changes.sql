-- Phase 25: a monthly limit for a category of expense, and the recurring costs whose price changed.

-- 1. The limit: one for a category, in reais a month. The category gone, its limit goes with it.
create table public.category_limits (
  category_id uuid primary key references public.categories (id) on delete cascade,
  monthly_limit numeric(12, 2) not null check (monthly_limit > 0),
  created_by uuid references public.members (id) default auth.uid(),
  updated_at timestamptz not null default now()
);

alter table public.category_limits enable row level security;
create policy category_limits_members on public.category_limits for all to authenticated
  using (public.is_member()) with check (public.is_member());
revoke all on public.category_limits from public, anon;
grant select, insert, update, delete on public.category_limits to authenticated;

-- Only a category of expense has a limit; and the row says when it was last set.
create function public.category_limits_check() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.categories c where c.id = new.category_id and c.kind = 'expense') then
    raise exception 'a limit is for a category of expense' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger category_limits_check before insert or update on public.category_limits
  for each row execute function public.category_limits_check();

-- 2. Each limit against a month (the current one when none is given): what was spent in it up to today, in how many
-- transactions, what is already launched for the rest of it, what is left of the limit (negative when it is passed)
-- and whether it is passed. The most used limit first.
create function public.limits_overview(p_month date default null)
returns table (
  category_id uuid, category text, monthly_limit numeric, spent numeric, items integer,
  to_come numeric, left_amount numeric, over boolean
)
language sql stable security invoker set search_path = ''
as $$
  with w as (
    select d.today, date_trunc('month', coalesce(p_month, d.today))::date as m0
    from (select public.finance_today() as today) d
  ),
  s as (
    select t.category_id,
           coalesce(sum(t.amount) filter (where t.occurred_on <= w.today), 0) as spent,
           (count(*) filter (where t.occurred_on <= w.today))::integer as items,
           coalesce(sum(t.amount) filter (where t.occurred_on > w.today), 0) as to_come
    from public.transactions t cross join w
    where t.kind = 'expense' and t.occurred_on >= w.m0 and t.occurred_on < (w.m0 + interval '1 month')::date
    group by t.category_id
  )
  select l.category_id, c.name, l.monthly_limit, coalesce(s.spent, 0), coalesce(s.items, 0), coalesce(s.to_come, 0),
         l.monthly_limit - coalesce(s.spent, 0) - coalesce(s.to_come, 0),
         coalesce(s.spent, 0) + coalesce(s.to_come, 0) > l.monthly_limit
  from public.category_limits l
  join public.categories c on c.id = l.category_id
  left join s on s.category_id = l.category_id
  order by (coalesce(s.spent, 0) + coalesce(s.to_come, 0)) / l.monthly_limit desc, c.name
$$;

-- 3. The active recurring costs whose price changed in the current month or the two before it. A price is what
-- the last payments cost; it changed when the payment before was of another amount, and that other amount was a
-- steady one (the two payments before the change were equal), which leaves out the bills that vary every month.
-- changed_on: the first payment at the new price. difference: the new price less the old. went: 'up' or 'down'.
create function public.recurring_changes()
returns table (id uuid, name text, changed_on date, before_amount numeric, amount numeric, difference numeric, went text)
language sql stable security invoker set search_path = ''
as $$
  with w as (select public.finance_today() as today),
  tx as (
    select r.id, r.name, t.occurred_on, t.amount,
           row_number() over (partition by r.id order by t.occurred_on desc, t.created_at desc, t.id desc) as k
    from public.recurring_costs r
    join public.transactions t on t.kind = 'expense' and t.amount > 0 and lower(btrim(t.description)) = lower(btrim(r.name))
    cross join w
    where r.is_active and t.occurred_on <= w.today
  ),
  cur as (select tx.id, tx.name, tx.amount from tx where tx.k = 1),
  edge as (select tx.id, min(tx.k) as k from tx join cur on cur.id = tx.id where tx.amount <> cur.amount group by tx.id),
  shape as (
    select cur.id, cur.name, cur.amount,
           (select t2.amount from tx t2 where t2.id = cur.id and t2.k = e.k) as before_amount,
           (select t2.amount from tx t2 where t2.id = cur.id and t2.k = e.k + 1) as before_that,
           (select t2.occurred_on from tx t2 where t2.id = cur.id and t2.k = e.k - 1) as changed_on
    from cur join edge e on e.id = cur.id
  )
  select s.id, s.name, s.changed_on, s.before_amount, s.amount, s.amount - s.before_amount,
         case when s.amount > s.before_amount then 'up' else 'down' end
  from shape s cross join w
  where s.before_that = s.before_amount
    and s.changed_on >= (date_trunc('month', w.today) - interval '2 months')::date
  order by s.changed_on desc, s.name
$$;

revoke all on function public.category_limits_check() from public, anon, authenticated;
revoke all on function public.limits_overview(date) from public, anon;
revoke all on function public.recurring_changes() from public, anon;
grant execute on function public.limits_overview(date) to authenticated, service_role;
grant execute on function public.recurring_changes() to authenticated, service_role;
