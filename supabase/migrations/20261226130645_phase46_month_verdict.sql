-- Phase 46: the verdict of a month. Nothing that exists changes: one new function, read by the page and by the assistant.
-- month_verdict(p_month) says, over account_month(p_month), what the first screen of Finanças needs and no page may add up:
--   what already left the account and what is still to leave; what is still expected to come in; what is left with
--   that; and one word for the month.
--   income_in        what came in, until today (account_month.income_total).
--   income_later     incomes already launched in the month for a day after today.
--   income_usual     the median of what came in in the last six settled months (over, and not after the day until
--                    which the records are complete), a month with nothing counting as zero; null with fewer than
--                    three. The same months as the forecast of "Análise". usual_months: which they are.
--   income_to_come   past: 0. Otherwise what is launched for later, or what is missing for a usual month, the larger.
--   income_expected  income_in and income_to_come.
--   out_paid         invoices due until today, and what was paid without a card.  out_due: invoices due after today.
--   out_foreseen     the forecast of account_month (0 in a past month).  out_expected: the three, account_month.total.
--   left_certain     account_month.left.   left: past, the same; otherwise income_expected less out_expected.
--   verdict          'negativo' when left is under zero; 'justo' when it is up to a tenth of what comes in
--                    (income_expected; in a past month, what came in); 'folgado' above that. Null, with verdict_why:
--                    'missing' (a past month that lacks a statement), 'ahead' (a month to come is not judged: what
--                    is foreseen to leave is a floor, so it would always look easy), 'no_usual' (the current month,
--                    with no usual month to go by), 'no_income' (nothing comes in).
create function public.month_verdict(p_month date)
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

revoke all on function public.month_verdict(date) from public, anon;
grant execute on function public.month_verdict(date) to authenticated;
