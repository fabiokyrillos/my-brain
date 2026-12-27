-- Phase 54: a year beside another, in one read. Nothing that exists changes: one new function.
-- year_analysis(p_year, p_other) gives what "Análise" shows of a year and had to add up by itself:
--   so_far      spent, received and left (received less spent) of the year until today.
--   months      twelve, January first: month, state ('past', 'current', 'ahead'), spent, received, left and items until
--               today, and other_spent, other_received, other_left, other_items of the same month of the other year.
--               compared: both months are settled (over, and not after the day until which the records are complete)
--               and both have records.
--   compared    the numbers of those months (1 is January), whether or not they are in a row, and over them alone:
--               spent, received, left, the same three of the other year, and left_diff. Null with no such month.
--   categories  the expenses of those months by category, with something in either year: category_id, category,
--               before (the other year), after, diff; from the largest rise to the largest fall.
--   usual       of a month: spent, received and left, by the medians of the last six settled months, whatever years are
--               asked (the months of month_verdict.usual_months), and months. Null with fewer than three.
create function public.year_analysis(p_year integer, p_other integer)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_today date := public.finance_today();
  v_until date;
  v_first date;
  v_months jsonb; v_so_far jsonb; v_nums integer[]; v_compared jsonb; v_cats jsonb; v_usual jsonb;
begin
  if not public.is_member() then
    raise exception 'not a member of this household' using errcode = '42501';
  end if;
  if p_year is null or p_other is null or p_year not between 1900 and 2199 or p_other not between 1900 and 2199 or p_year = p_other then
    raise exception 'two different years' using errcode = '22023';
  end if;
  select s.records_complete_until into v_until from public.finance_settings s limit 1;
  select date_trunc('month', min(t.occurred_on))::date into v_first from public.transactions t;

  with n as (select g as i, make_date(p_year, g, 1) as m, make_date(p_other, g, 1) as o from generate_series(1, 12) g),
  t as (
    select date_trunc('month', x.occurred_on)::date as m,
           coalesce(sum(x.amount) filter (where x.kind = 'expense'), 0) as spent,
           coalesce(sum(x.amount) filter (where x.kind = 'income'), 0) as received, count(*)::integer as items
    from public.transactions x
    where x.occurred_on <= v_today and extract(year from x.occurred_on)::integer in (p_year, p_other)
    group by 1
  ),
  j as (
    select n.i, n.m, coalesce(a.spent, 0) as s, coalesce(a.received, 0) as r, coalesce(a.items, 0) as c,
           coalesce(b.spent, 0) as os, coalesce(b.received, 0) as ors, coalesce(b.items, 0) as oc,
           case when n.m > v_today then 'ahead' when (n.m + interval '1 month')::date > v_today then 'current' else 'past' end as state,
           a.m is not null and b.m is not null and v_until is not null
             and (n.m + interval '1 month')::date - 1 < v_today and (n.o + interval '1 month')::date - 1 < v_today
             and (n.m + interval '1 month')::date - 1 <= v_until and (n.o + interval '1 month')::date - 1 <= v_until as both_known
    from n left join t a on a.m = n.m left join t b on b.m = n.o
  )
  select jsonb_agg(jsonb_build_object('month', j.m, 'state', j.state, 'spent', j.s, 'received', j.r, 'left', j.r - j.s, 'items', j.c,
           'other_spent', j.os, 'other_received', j.ors, 'other_left', j.ors - j.os, 'other_items', j.oc, 'compared', j.both_known) order by j.i),
         jsonb_build_object('spent', sum(j.s), 'received', sum(j.r), 'left', sum(j.r) - sum(j.s)),
         array_agg(j.i order by j.i) filter (where j.both_known),
         case when bool_or(j.both_known) then jsonb_build_object(
           'months', jsonb_agg(j.i order by j.i) filter (where j.both_known),
           'spent', sum(j.s) filter (where j.both_known), 'received', sum(j.r) filter (where j.both_known),
           'left', sum(j.r - j.s) filter (where j.both_known),
           'other_spent', sum(j.os) filter (where j.both_known), 'other_received', sum(j.ors) filter (where j.both_known),
           'other_left', sum(j.ors - j.os) filter (where j.both_known),
           'left_diff', sum((j.r - j.s) - (j.ors - j.os)) filter (where j.both_known)) end
  into v_months, v_so_far, v_nums, v_compared
  from j;

  select coalesce(jsonb_agg(jsonb_build_object('category_id', q.id, 'category', q.name, 'before', q.b, 'after', q.a, 'diff', q.a - q.b)
           order by q.a - q.b desc, q.name), '[]'::jsonb)
  into v_cats
  from (
    select c.id, c.name,
           coalesce(sum(x.amount) filter (where extract(year from x.occurred_on)::integer = p_other), 0) as b,
           coalesce(sum(x.amount) filter (where extract(year from x.occurred_on)::integer = p_year), 0) as a
    from public.transactions x join public.categories c on c.id = x.category_id
    where x.kind = 'expense' and extract(year from x.occurred_on)::integer in (p_year, p_other)
      and extract(month from x.occurred_on)::integer = any (v_nums)
    group by c.id, c.name
  ) q;

  with settled as (
    select g::date as m
    from generate_series(v_first, (date_trunc('month', v_today) - interval '1 month')::date, interval '1 month') g
    where v_first is not null and v_until is not null and (g + interval '1 month - 1 day')::date <= v_until
    order by g desc limit 6
  ),
  basis as (
    select s.m, coalesce(sum(x.amount) filter (where x.kind = 'expense'), 0) as spent,
           coalesce(sum(x.amount) filter (where x.kind = 'income'), 0) as received
    from settled s left join public.transactions x on x.occurred_on >= s.m and x.occurred_on < (s.m + interval '1 month')::date
    group by s.m
  ),
  med as (
    select count(*) as n, jsonb_agg(to_char(b.m, 'YYYY-MM') order by b.m) as months,
           round(percentile_cont(0.5) within group (order by b.spent)::numeric, 2) as spent,
           round(percentile_cont(0.5) within group (order by b.received)::numeric, 2) as received
    from basis b
  )
  select case when med.n >= 3 then jsonb_build_object('spent', med.spent, 'received', med.received, 'left', med.received - med.spent, 'months', med.months) end
  into v_usual from med;

  return jsonb_build_object('year', p_year, 'other', p_other, 'today', v_today, 'so_far', v_so_far, 'months', v_months,
    'compared', v_compared, 'categories', v_cats, 'usual', v_usual);
end $$;

revoke all on function public.year_analysis(integer, integer) from public, anon;
grant execute on function public.year_analysis(integer, integer) to authenticated;
