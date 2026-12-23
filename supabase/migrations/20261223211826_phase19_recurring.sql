-- Phase 19: what comes every month, with what it has cost.
-- A recurring cost has no amount of its own: its transactions are the expenses whose description is its name
-- (whatever the capitals and the spaces around it). The months counted are the complete months before the
-- current one, p_months of them at most (1 to 24), from the first month in which it appears.

create function public.recurring_overview(p_months integer default 12)
returns table (
  id uuid, name text, category text, category_id uuid, due_day integer, amount_kind text, payment_method text, is_active boolean,
  months_counted integer, months_paid integer, average numeric, last_amount numeric, last_on date,
  this_month numeric, this_month_items integer
)
language sql stable set search_path = ''
as $$
  with w as (
    select d.today, date_trunc('month', d.today)::date as m0,
           (date_trunc('month', d.today) - make_interval(months => least(greatest(coalesce(p_months, 12), 1), 24)))::date as w0
    from (select public.finance_today() as today) d
  ),
  tx as (
    select r.id, t.occurred_on, t.amount, t.created_at
    from public.recurring_costs r
    join public.transactions t on t.kind = 'expense' and lower(btrim(t.description)) = lower(btrim(r.name))
    cross join w
    where t.occurred_on <= w.today
  ),
  per as (
    select tx.id, date_trunc('month', tx.occurred_on)::date as m, sum(tx.amount) as total, count(*) as items
    from tx group by 1, 2
  ),
  agg as (
    select per.id,
           count(*) filter (where per.m >= w.w0 and per.m < w.m0) as months_paid,
           sum(per.total) filter (where per.m >= w.w0 and per.m < w.m0) as total,
           min(per.m) as first_m,
           max(per.total) filter (where per.m = w.m0) as this_month,
           max(per.items) filter (where per.m = w.m0) as this_items
    from per cross join w
    group by per.id
  ),
  latest as (
    select distinct on (tx.id) tx.id, tx.amount, tx.occurred_on
    from tx order by tx.id, tx.occurred_on desc, tx.created_at desc
  )
  select r.id, r.name, c.name, r.category_id, r.due_day, r.amount_kind, r.payment_method, r.is_active,
         case when a.first_m is null or a.first_m >= w.m0 then 0
              else (extract(year from age(w.m0, greatest(a.first_m, w.w0))) * 12
                    + extract(month from age(w.m0, greatest(a.first_m, w.w0))))::integer end,
         coalesce(a.months_paid, 0)::integer,
         round(a.total / nullif(a.months_paid, 0), 2),
         l.amount, l.occurred_on,
         a.this_month, coalesce(a.this_items, 0)::integer
  from public.recurring_costs r
  join public.categories c on c.id = r.category_id
  cross join w
  left join agg a on a.id = r.id
  left join latest l on l.id = r.id
  order by r.is_active desc, r.due_day nulls last, r.name
$$;

-- The active ones together: how many, what they cost in an average month, and what is paid in the current one.
create function public.recurring_totals(p_months integer default 12)
returns table (active integer, monthly_average numeric, paid_this_month integer, this_month numeric)
language sql stable set search_path = ''
as $$
  select count(*) filter (where o.is_active)::integer,
         coalesce(sum(o.average) filter (where o.is_active), 0),
         count(*) filter (where o.is_active and o.this_month_items > 0)::integer,
         coalesce(sum(o.this_month) filter (where o.is_active), 0)
  from public.recurring_overview(p_months) o
$$;

revoke all on function public.recurring_overview(integer) from public, anon;
revoke all on function public.recurring_totals(integer) from public, anon;
grant execute on function public.recurring_overview(integer) to authenticated;
grant execute on function public.recurring_totals(integer) to authenticated;
