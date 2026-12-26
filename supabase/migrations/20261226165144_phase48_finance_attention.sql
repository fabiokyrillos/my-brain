-- Phase 48: what asks for attention in a month, in one place. Nothing that exists changes: one new function.
-- finance_attention(p_month) gathers, over functions that exist, only facts (no threshold of its own):
--   statement_missing       a past month that lacks a statement (account_month.missing). banks: which.
--   limit_over              a month that is not over: categories over their limit in it (limits_overview). rows:
--                           category_id, category, monthly_limit, over_by (what passed it), the largest first. A past
--                           month has none: nothing can be done about it any more, and its limit may be newer than it.
--   recurring_not_launched  the current month only: active costs of every month paid with no card, with a history,
--                           with nothing in this month, whose day (due_day, or the day of the last payment) is before
--                           today. total: their averages together. rows: id, name, average, expected_day. A cost on a
--                           card is left out: it only appears when its statement is imported.
--   recurring_up            the current month only: costs of every month whose price went up in it
--                           (recurring_changes). rows: id, name, before_amount, amount, difference.
--   card_stale              the current month only: a bank whose last statement was due more than three months before
--                           this month and that still has card expenses after it, in the last three months. Its
--                           purchases are no longer in the forecast of account_month. rows: bank, last_due_on, items.
--   tidy                    the current month only: how many things "Para arrumar" has (finance_tidy_count).
-- The answer: month, state, items (in the order above, only those with something; each with kind and count), count.
create function public.finance_attention(p_month date)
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
      and coalesce(o.due_day, extract(day from o.last_on)::integer) < extract(day from v_today)::integer;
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

revoke all on function public.finance_attention(date) from public, anon;
grant execute on function public.finance_attention(date) to authenticated;
