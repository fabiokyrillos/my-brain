-- Phase 47: the months around, in one call, and no verdict for a month from which nothing is known to leave.
-- month_verdict(p_month): the same function and the same answer, with one change: a month that is over or the current
--   one, with nothing that left and nothing known to leave (out_expected is zero), has no verdict, with verdict_why
--   'nothing_out'. Until now it read 'folgado' with all of its income left, before anything had happened in it.
-- month_series(p_from, p_months): new. month_verdict of p_months months in a row, from the month of p_from, as one
--   array in the order of the months: what the chart of the months around draws, with no sum made by the page.
--   Between 1 and 24 months.
create or replace function public.month_verdict(p_month date)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  a jsonb := public.account_month(p_month);
  v_m date := (a->>'month')::date;
  v_next date := ((a->>'month')::date + interval '1 month')::date;
  v_today date := (a->>'today')::date;
  v_m0 date := date_trunc('month', (a->>'today')::date)::date;
  v_state text := a->>'state';
  v_in numeric := (a->>'income_total')::numeric;
  v_later numeric;
  v_until date;
  v_first date;
  v_months jsonb; v_n integer; v_usual numeric;
  v_to_come numeric; v_expected numeric;
  v_paid numeric; v_due numeric; v_foreseen numeric; v_out numeric;
  v_left numeric; v_base numeric;
  v_verdict text; v_why text;
  c_tight constant numeric := 0.10;
begin
  select coalesce(sum(t.amount), 0) into v_later
  from public.transactions t
  where t.kind = 'income' and t.occurred_on >= v_m and t.occurred_on < v_next and t.occurred_on > v_today;

  select s.records_complete_until into v_until from public.finance_settings s limit 1;
  select date_trunc('month', min(t.occurred_on))::date into v_first from public.transactions t;

  -- The last six settled months: over, not after the day until which the records are complete, since the first row.
  with settled as (
    select g::date as m
    from generate_series(v_first, (v_m0 - interval '1 month')::date, interval '1 month') g
    where v_first is not null and v_until is not null
      and (g + interval '1 month - 1 day')::date < v_today and (g + interval '1 month - 1 day')::date <= v_until
    order by g desc limit 6
  ),
  basis as (
    select s.m, coalesce((select sum(t.amount) from public.transactions t
                          where t.kind = 'income' and t.occurred_on >= s.m and t.occurred_on < (s.m + interval '1 month')::date), 0) as total
    from settled s
  ),
  ranked as (select b.total, row_number() over (order by b.total) as rn, count(*) over () as n from basis b)
  select (select coalesce(jsonb_agg(to_char(b.m, 'YYYY-MM') order by b.m), '[]'::jsonb) from basis b),
         (select count(*)::integer from basis),
         (select round(avg(r.total), 2) from ranked r where r.rn in (ceil(r.n / 2.0), floor(r.n / 2.0) + 1))
  into v_months, v_n, v_usual;
  if v_n < 3 then v_usual := null; end if;

  v_to_come := case when v_state = 'past' then 0
                    when v_usual is null then v_later
                    else greatest(v_usual - v_in, v_later, 0) end;
  v_expected := v_in + v_to_come;

  select coalesce(sum(i.total) filter (where i.due_on <= v_today), 0), coalesce(sum(i.total) filter (where i.due_on > v_today), 0)
  into v_paid, v_due
  from jsonb_to_recordset(a->'invoices') as i (due_on date, total numeric);
  v_paid := v_paid + (a->>'direct_total')::numeric;
  v_foreseen := coalesce((a->'forecast'->>'total')::numeric, 0);
  v_out := v_paid + v_due + v_foreseen;

  v_left := case when v_state = 'past' then (a->>'left')::numeric else v_expected - v_out end;
  v_base := case when v_state = 'past' then v_in else v_expected end;

  if v_state = 'past' and jsonb_array_length(a->'missing') > 0 then v_why := 'missing';
  elsif v_state = 'ahead' then v_why := 'ahead';
  elsif v_state = 'current' and v_usual is null then v_why := 'no_usual';
  elsif v_out = 0 then v_why := 'nothing_out';
  elsif v_base <= 0 then v_why := 'no_income';
  else v_verdict := case when v_left < 0 then 'negativo' when v_left <= round(c_tight * v_base, 2) then 'justo' else 'folgado' end;
  end if;

  return jsonb_build_object(
    'month', v_m, 'today', v_today, 'state', v_state,
    'income_in', v_in, 'income_later', v_later,
    'income_usual', v_usual, 'usual_months', v_months,
    'income_to_come', v_to_come, 'income_expected', v_expected,
    'out_paid', v_paid, 'out_due', v_due, 'out_foreseen', v_foreseen, 'out_expected', v_out,
    'left_certain', a->'left', 'left', v_left,
    'verdict', v_verdict, 'verdict_why', v_why);
end $$;

create function public.month_series(p_from date, p_months integer)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
begin
  if p_from is null then
    raise exception 'from which month' using errcode = '22023';
  end if;
  if p_months is null or p_months < 1 or p_months > 24 then
    raise exception 'between 1 and 24 months' using errcode = '22023';
  end if;
  return (
    select jsonb_agg(public.month_verdict((date_trunc('month', p_from) + make_interval(months => g))::date) order by g)
    from generate_series(0, p_months - 1) g
  );
end $$;

revoke all on function public.month_series(date, integer) from public, anon;
grant execute on function public.month_series(date, integer) to authenticated;
