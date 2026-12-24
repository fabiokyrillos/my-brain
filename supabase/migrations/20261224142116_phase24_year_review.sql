-- Phase 24: a year in figures, for "Retrospectiva".
-- year_review(p_year) gives, for the year up to today, each figure as a row: part, place (1 is first), label, amount, items, day.
--   spent, received     the year's expenses and incomes, and how many (one row each)
--   spent_before        the expenses of the whole year before
--   month_high          the month with most expenses; month_low, the one with least among the months that have ended
--   day_high            the day with most expenses
--   category            the five categories with most expenses
--   place               the five descriptions bought from most often (purchases counted once, whatever their instalments)
--   purchase            the five largest purchases first paid in the year, each with its whole amount, instalments to come too
--   payer               the five payers with most incomes
--   trip                the five trips begun in the year that cost most, by trip_spend(); trips: how many began, and what they cost together
-- It reads as the member who asks: an account that is not a member gets zeros and no rows of the lists.

create function public.year_review(p_year integer)
returns table (part text, place integer, label text, amount numeric, items integer, day date)
language sql stable security invoker set search_path = ''
as $$
  with lim as (
    select make_date(p_year, 1, 1) as a, least(make_date(p_year, 12, 31), public.finance_today()) as b,
           make_date(p_year - 1, 1, 1) as pa, make_date(p_year - 1, 12, 31) as pb
  ),
  tx as (
    select t.id, t.kind, t.occurred_on, t.description, t.amount, t.counterparty, t.installment_plan_id, c.name as category
    from public.transactions t join public.categories c on c.id = t.category_id cross join lim
    where t.occurred_on between lim.a and lim.b
  ),
  ex as (select * from tx where kind = 'expense'),
  inc as (select * from tx where kind = 'income'),
  months as (select date_trunc('month', occurred_on)::date as m, sum(amount) as total, count(*)::integer as n from ex group by 1),
  days as (select occurred_on as d, sum(amount) as total, count(*)::integer as n from ex group by 1),
  cats as (select category, sum(amount) as total, count(*)::integer as n from ex group by 1),
  names as (
    select lower(btrim(description)) as k, mode() within group (order by description) as label,
           count(distinct coalesce(installment_plan_id, id))::integer as n, sum(amount) as total
    from ex group by 1
  ),
  payers as (
    select lower(btrim(counterparty)) as k, mode() within group (order by btrim(counterparty)) as label,
           sum(amount) as total, count(*)::integer as n
    from inc where coalesce(btrim(counterparty), '') <> '' group by 1
  ),
  buys as (
    select coalesce(t.installment_plan_id, t.id) as pid, min(t.occurred_on) as first_on,
           (array_agg(t.description order by t.occurred_on, t.installment_number nulls first, t.created_at))[1] as label,
           sum(t.amount) as total, count(*)::integer as n
    from public.transactions t
    where t.kind = 'expense'
    group by 1
    having min(t.occurred_on) between (select a from lim) and (select b from lim)
  ),
  began as (
    select tr.id, tr.title, min(s.starts_on) as starts_on
    from public.trips tr join public.trip_stops s on s.trip_id = tr.id
    group by tr.id, tr.title
    having min(s.starts_on) between (select a from lim) and (select b from lim)
  ),
  cost as (select g.id, g.title, g.starts_on, coalesce(sp.total, 0) as total, coalesce(sp.purchases, 0) as n
           from began g left join public.trip_spend() sp on sp.trip_id = g.id)
  select 'spent'::text, 1, null::text, coalesce(sum(amount), 0), count(*)::integer, null::date from ex
  union all select 'received', 1, null, coalesce(sum(amount), 0), count(*)::integer, null from inc
  union all select 'spent_before', 1, null, coalesce(sum(t.amount), 0), count(*)::integer, null
    from public.transactions t cross join lim where t.kind = 'expense' and t.occurred_on between lim.pa and lim.pb
  union all select * from (select 'month_high', 1, to_char(m, 'YYYY-MM'), total, n, m from months order by total desc, m limit 1) q
  union all select * from (select 'month_low', 1, to_char(m, 'YYYY-MM'), total, n, m from months
    where (m + interval '1 month')::date - 1 <= (select b from lim) order by total, m limit 1) q
  union all select * from (select 'day_high', 1, null, total, n, d from days order by total desc, d limit 1) q
  union all select * from (select 'category', (row_number() over (order by total desc, category))::integer, category, total, n, null::date from cats order by 2 limit 5) q
  union all select * from (select 'place', (row_number() over (order by n desc, total desc, k))::integer, label, total, n, null::date from names order by 2 limit 5) q
  union all select * from (select 'purchase', (row_number() over (order by total desc, first_on, pid))::integer, label, total, n, first_on from buys order by 2 limit 5) q
  union all select * from (select 'payer', (row_number() over (order by total desc, k))::integer, label, total, n, null::date from payers order by 2 limit 5) q
  union all select * from (select 'trip', (row_number() over (order by total desc, starts_on, id))::integer, title, total, n, starts_on from cost where n > 0 order by 2 limit 5) q
  union all select 'trips', 1, null, coalesce(sum(total), 0), count(*)::integer, null from cost
$$;

revoke all on function public.year_review(integer) from public, anon;
grant execute on function public.year_review(integer) to authenticated, service_role;
