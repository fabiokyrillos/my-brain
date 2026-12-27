-- Phase 51: the current month against the same days of the month before and of a year before.
-- Nothing that exists changes: one new function.
-- month_to_date(p_month): for the current month only (for any other, state and nulls), until today:
--   day (of today), spent and received (expenses and incomes of the month until today), and the same two sums
--   for last_month and last_year, each over its days 1 to day (to its last day when it is shorter), with
--   from, to and known. known: that month is whole inside the records (it began with or after the first
--   transaction and ended on or before the day until which the records are complete), so that its days can be
--   compared; when it is not, the sums are still given and the page says that there is no comparison.
create function public.month_to_date(p_month date)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_today date := public.finance_today();
  v_m date := date_trunc('month', p_month)::date;
  v_m0 date := date_trunc('month', public.finance_today())::date;
  v_state text;
  v_day integer;
  v_until date;
  v_first date;
  v_spent numeric; v_received numeric;
  v_lm jsonb; v_ly jsonb;
begin
  if not public.is_member() then
    raise exception 'not a member of this household' using errcode = '42501';
  end if;
  if p_month is null then
    raise exception 'which month' using errcode = '22023';
  end if;
  v_state := case when v_m < v_m0 then 'past' when v_m = v_m0 then 'current' else 'ahead' end;
  if v_state <> 'current' then
    return jsonb_build_object('month', v_m, 'state', v_state, 'today', v_today, 'day', null,
      'spent', null, 'received', null, 'last_month', null, 'last_year', null);
  end if;

  v_day := extract(day from v_today)::integer;
  select s.records_complete_until into v_until from public.finance_settings s limit 1;
  select date_trunc('month', min(t.occurred_on))::date into v_first from public.transactions t;

  select coalesce(sum(t.amount) filter (where t.kind = 'expense'), 0), coalesce(sum(t.amount) filter (where t.kind = 'income'), 0)
  into v_spent, v_received
  from public.transactions t where t.occurred_on >= v_m and t.occurred_on <= v_today;

  select jsonb_build_object('from', w.m, 'to', w.upto,
           'spent', coalesce(sum(t.amount) filter (where t.kind = 'expense'), 0),
           'received', coalesce(sum(t.amount) filter (where t.kind = 'income'), 0),
           'known', coalesce(v_first is not null and v_until is not null and w.m >= v_first and w.last <= v_until, false))
  into v_lm
  from (select x.m, x.last, least((x.m + (v_day - 1))::date, x.last) as upto
        from (select (v_m - interval '1 month')::date as m, (v_m - interval '1 day')::date as last) x) w
  left join public.transactions t on t.occurred_on >= w.m and t.occurred_on <= w.upto
  group by w.m, w.upto, w.last;

  select jsonb_build_object('from', w.m, 'to', w.upto,
           'spent', coalesce(sum(t.amount) filter (where t.kind = 'expense'), 0),
           'received', coalesce(sum(t.amount) filter (where t.kind = 'income'), 0),
           'known', coalesce(v_first is not null and v_until is not null and w.m >= v_first and w.last <= v_until, false))
  into v_ly
  from (select x.m, x.last, least((x.m + (v_day - 1))::date, x.last) as upto
        from (select (v_m - interval '1 year')::date as m, (v_m - interval '1 year' + interval '1 month - 1 day')::date as last) x) w
  left join public.transactions t on t.occurred_on >= w.m and t.occurred_on <= w.upto
  group by w.m, w.upto, w.last;

  return jsonb_build_object('month', v_m, 'state', v_state, 'today', v_today, 'day', v_day,
    'spent', v_spent, 'received', v_received, 'last_month', v_lm, 'last_year', v_ly);
end $$;

revoke all on function public.month_to_date(date) from public, anon;
grant execute on function public.month_to_date(date) to authenticated;
