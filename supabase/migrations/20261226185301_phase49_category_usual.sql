-- Phase 49: what is usual for each category; and a cost already launched for later in the month is launched.
-- finance_attention(p_month): the same function and the same answer, with one change. A cost of every month with a
--   transaction anywhere in the current month, also on a day after today, is not among recurring_not_launched.
--   Until now one launched for a later day was listed once its usual day had passed.
-- category_usual(p_month): new. Each category of expense of the month against what is usual for it:
--   spent (until today), to_come (launched in the month for a day after today), usual (the median of the category in
--   the last six settled months, the months of month_verdict.income_usual, a month with nothing counting as zero;
--   null with fewer than three), over_usual (spent and to_come less usual; null with no usual). A category is listed
--   when it has something in the month or a usual above zero; the one with the most in the month first.
--   The answer: month, state, usual_months, rows.
create or replace function public.finance_attention(p_month date)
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
  v_items jsonb := '[]'::jsonb;
  v_rows jsonb; v_n integer; v_total numeric;
begin
  if v_state = 'past' and jsonb_array_length(a->'missing') > 0 then
    v_items := v_items || jsonb_build_object('kind', 'statement_missing', 'count', jsonb_array_length(a->'missing'),
      'banks', (select jsonb_agg(x->>'bank' order by x->>'bank') from jsonb_array_elements(a->'missing') x));
  end if;

  if v_state <> 'past' then
    select count(*)::integer, jsonb_agg(jsonb_build_object('category_id', o.category_id, 'category', o.category,
             'monthly_limit', o.monthly_limit, 'over_by', -o.left_amount) order by -o.left_amount desc, o.category)
    into v_n, v_rows
    from public.limits_overview(v_m) o where o.over;
    if v_n > 0 then
      v_items := v_items || jsonb_build_object('kind', 'limit_over', 'count', v_n, 'rows', v_rows);
    end if;
  end if;

  if v_state = 'current' then
    select count(*)::integer, coalesce(sum(o.average), 0),
           jsonb_agg(jsonb_build_object('id', o.id, 'name', o.name, 'average', o.average,
             'expected_day', coalesce(o.due_day, extract(day from o.last_on)::integer)) order by o.average desc, o.name)
    into v_n, v_total, v_rows
    from public.recurring_overview(12) o
    where o.is_active and o.payment_method <> 'credit_card' and o.average is not null and o.this_month_items = 0
      and coalesce(o.due_day, extract(day from o.last_on)::integer) < extract(day from v_today)::integer
      and not exists (select 1 from public.transactions t
                      where t.kind = 'expense' and lower(btrim(t.description)) = lower(btrim(o.name))
                        and t.occurred_on >= v_m and t.occurred_on < v_next);
    if v_n > 0 then
      v_items := v_items || jsonb_build_object('kind', 'recurring_not_launched', 'count', v_n, 'total', v_total, 'rows', v_rows);
    end if;
  end if;

  if v_state = 'current' then
    select count(*)::integer, jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'before_amount', c.before_amount,
             'amount', c.amount, 'difference', c.difference) order by c.difference desc, c.name)
    into v_n, v_rows
    from public.recurring_changes() c
    where c.went = 'up' and c.changed_on >= v_m and c.changed_on < v_next;
    if v_n > 0 then
      v_items := v_items || jsonb_build_object('kind', 'recurring_up', 'count', v_n, 'rows', v_rows);
    end if;
  end if;

  if v_state = 'current' then
    with last as (
      select i.bank, max(i.invoice_due_on) as last_due, max(i.invoice_closed_on) as last_closed
      from public.statement_imports i group by i.bank
    ),
    stale as (
      select l.bank, l.last_due, count(*)::integer as items
      from last l
      join public.transactions t on t.kind = 'expense' and t.payment_method = 'credit_card' and t.bank = l.bank
        and t.occurred_on > coalesce(l.last_closed, l.last_due)
        and t.occurred_on >= (v_m0 - interval '3 months')::date and t.occurred_on <= v_today
      where l.last_due < (v_m0 - interval '3 months')::date
      group by l.bank, l.last_due
    )
    select count(*)::integer, jsonb_agg(jsonb_build_object('bank', s.bank, 'last_due_on', s.last_due, 'items', s.items) order by s.bank)
    into v_n, v_rows from stale s;
    if v_n > 0 then
      v_items := v_items || jsonb_build_object('kind', 'card_stale', 'count', v_n, 'rows', v_rows);
    end if;

    v_n := public.finance_tidy_count();
    if v_n > 0 then
      v_items := v_items || jsonb_build_object('kind', 'tidy', 'count', v_n);
    end if;
  end if;

  return jsonb_build_object('month', v_m, 'state', v_state, 'items', v_items, 'count', jsonb_array_length(v_items));
end $$;

create function public.category_usual(p_month date)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_today date := public.finance_today();
  v_m date := date_trunc('month', p_month)::date;
  v_next date := (date_trunc('month', p_month) + interval '1 month')::date;
  v_m0 date := date_trunc('month', public.finance_today())::date;
  v_until date;
  v_first date;
  v_months jsonb; v_n integer; v_rows jsonb;
begin
  if not public.is_member() then
    raise exception 'not a member of this household' using errcode = '42501';
  end if;
  if p_month is null then
    raise exception 'which month' using errcode = '22023';
  end if;

  select s.records_complete_until into v_until from public.finance_settings s limit 1;
  select date_trunc('month', min(t.occurred_on))::date into v_first from public.transactions t;

  with settled as (
    select g::date as m
    from generate_series(v_first, (v_m0 - interval '1 month')::date, interval '1 month') g
    where v_first is not null and v_until is not null
      and (g + interval '1 month - 1 day')::date < v_today and (g + interval '1 month - 1 day')::date <= v_until
    order by g desc limit 6
  )
  select coalesce(jsonb_agg(to_char(s.m, 'YYYY-MM') order by s.m), '[]'::jsonb), count(*)::integer into v_months, v_n from settled s;

  with settled as (
    select (v.value || '-01')::date as m from jsonb_array_elements_text(v_months) v
  ),
  basis as (
    select c.id as category_id, s.m,
           coalesce((select sum(t.amount) from public.transactions t
                     where t.kind = 'expense' and t.category_id = c.id and t.occurred_on >= s.m and t.occurred_on < (s.m + interval '1 month')::date), 0) as total
    from public.categories c cross join settled s
    where c.kind = 'expense'
  ),
  ranked as (
    select b.category_id, b.total, row_number() over (partition by b.category_id order by b.total) as rn, count(*) over (partition by b.category_id) as n
    from basis b
  ),
  usual as (
    select r.category_id, round(avg(r.total), 2) as usual
    from ranked r where v_n >= 3 and r.rn in (ceil(r.n / 2.0), floor(r.n / 2.0) + 1)
    group by r.category_id
  ),
  inmonth as (
    select t.category_id,
           coalesce(sum(t.amount) filter (where t.occurred_on <= v_today), 0) as spent,
           coalesce(sum(t.amount) filter (where t.occurred_on > v_today), 0) as to_come
    from public.transactions t
    where t.kind = 'expense' and t.occurred_on >= v_m and t.occurred_on < v_next
    group by t.category_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('category_id', c.id, 'category', c.name,
           'spent', coalesce(i.spent, 0), 'to_come', coalesce(i.to_come, 0), 'usual', u.usual,
           'over_usual', coalesce(i.spent, 0) + coalesce(i.to_come, 0) - u.usual)
           order by coalesce(i.spent, 0) + coalesce(i.to_come, 0) desc, c.name), '[]'::jsonb)
  into v_rows
  from public.categories c
  left join inmonth i on i.category_id = c.id
  left join usual u on u.category_id = c.id
  where c.kind = 'expense' and (i.category_id is not null or coalesce(u.usual, 0) > 0);

  return jsonb_build_object('month', v_m,
    'state', case when v_m < v_m0 then 'past' when v_m = v_m0 then 'current' else 'ahead' end,
    'usual_months', v_months, 'rows', v_rows);
end $$;

revoke all on function public.category_usual(date) from public, anon;
grant execute on function public.category_usual(date) to authenticated;
