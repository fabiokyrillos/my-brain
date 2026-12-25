-- Phase 34: what leaves the account in a month.
-- What is bought on a card in a month is only paid with the invoice that is due later. "Gasto no mês" is what was
-- bought; this is what is paid: the invoices due in the month, by the total each statement prints, and what was
-- paid with no card on its own day. Nothing is stored: one function, read as the member, under row level security.
--
-- account_month(p_month) answers one JSON object for the month of p_month (any day of it):
--   month, today      the first day of the month, and today (finance_today)
--   state             'past' | 'current' | 'ahead'
--   invoices          [{id, bank, cards, due_on, closed_on, total}] the statements imported with their due day in
--                     the month, by due day; cards are the ends of the cards of their rows
--   invoices_total    their sum; invoices_without_total: how many have no total (files of before phase 13)
--   direct            [{method, total, items}] expenses of the month paid with no card, up to today
--   direct_total      their sum
--   income_total, income_items   what came in during the month, up to today
--   out_total         invoices_total + direct_total: what is known to leave
--   left              income_total - out_total; null for a month still to come
--   missing           [{bank, have, usual}] past months only: a bank with fewer statements due in the month than
--                     in the nearest month with any, up to three months before and after (the smaller of the two).
--                     A card that was never imported cannot be named.
--   forecast          null for a past month. Else what is already known and not in a statement yet:
--     cards             [{bank, total, items}] purchases after the last closing of each card, by the month its
--                       cycle is due (closing day and due month taken from the card's latest statement); only for
--                       a bank that still lacks a statement of the month
--     other_cards       {total, items} card purchases of the month before with no known cycle
--     card_recurring    {total, items} active costs of every month on a card, by their average, not yet launched
--                       in the month before
--     direct_later      {total, items} expenses with no card launched in the month for after today
--     direct_recurring  {total, items} active costs of every month with no card, by their average, with no row
--                       in the month
--     total             their sum. other_cards and card_recurring are 0 once every bank has its statements.
--   total             out_total + forecast.total
-- The forecast is a floor: the purchases of every day that were not launched yet are not in it.

create function public.account_month(p_month date)
returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_m date := date_trunc('month', p_month)::date;
  v_next date := (date_trunc('month', p_month) + interval '1 month')::date;
  v_prev date := (date_trunc('month', p_month) - interval '1 month')::date;
  v_today date := public.finance_today();
  v_m0 date := date_trunc('month', public.finance_today())::date;
  v_state text;
  v_invoices jsonb; v_invoices_total numeric; v_without integer;
  v_direct jsonb; v_direct_total numeric;
  v_income numeric; v_income_items integer;
  v_usual jsonb;
  v_missing jsonb := '[]'::jsonb;
  v_forecast jsonb := null; v_forecast_total numeric := 0;
  v_open boolean;
  v_cards jsonb; v_cards_total numeric;
  v_other numeric; v_other_items integer;
  v_crec numeric; v_crec_items integer;
  v_later numeric; v_later_items integer;
  v_drec numeric; v_drec_items integer;
begin
  if not public.is_member() then
    raise exception 'only a member has an account' using errcode = '42501';
  end if;
  if p_month is null then
    raise exception 'which month' using errcode = '22023';
  end if;
  v_state := case when v_m < v_m0 then 'past' when v_m = v_m0 then 'current' else 'ahead' end;

  select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'bank', i.bank, 'cards', k.cards, 'due_on', i.invoice_due_on,
             'closed_on', i.invoice_closed_on, 'total', i.invoice_total) order by i.invoice_due_on, i.bank, i.created_at, i.id), '[]'::jsonb),
         coalesce(sum(i.invoice_total), 0), (count(*) filter (where i.invoice_total is null))::integer
  into v_invoices, v_invoices_total, v_without
  from public.statement_imports i
  cross join lateral (
    select coalesce(jsonb_agg(x.c order by x.c), '[]'::jsonb) as cards
    from (select distinct t.card_last4 as c from public.transactions t where t.import_id = i.id and t.card_last4 is not null) x
  ) k
  where i.invoice_due_on >= v_m and i.invoice_due_on < v_next;

  select coalesce(jsonb_agg(jsonb_build_object('method', x.payment_method, 'total', x.total, 'items', x.items) order by x.total desc, x.payment_method), '[]'::jsonb),
         coalesce(sum(x.total), 0)
  into v_direct, v_direct_total
  from (
    select t.payment_method, sum(t.amount) as total, count(*) as items
    from public.transactions t
    where t.kind = 'expense' and t.payment_method <> 'credit_card'
      and t.occurred_on >= v_m and t.occurred_on < v_next and t.occurred_on <= v_today
    group by t.payment_method
  ) x;

  select coalesce(sum(t.amount), 0), count(*)::integer into v_income, v_income_items
  from public.transactions t
  where t.kind = 'income' and t.occurred_on >= v_m and t.occurred_on < v_next and t.occurred_on <= v_today;

  -- How many statements each bank has in the month, and how many it usually has: as many as in the nearest month
  -- with any, before and after (the smaller of the two). A past month looks three months each way; one that is not
  -- over looks back as far as the bank's last statement.
  with per as (
    select i.bank, date_trunc('month', i.invoice_due_on)::date as m, count(*)::integer as n
    from public.statement_imports i group by 1, 2
  )
  select coalesce(jsonb_agg(jsonb_build_object('bank', b.bank,
           'have', coalesce((select p.n from per p where p.bank = b.bank and p.m = v_m), 0),
           'usual', coalesce(case when bef.n is not null and aft.n is not null then least(bef.n, aft.n) else coalesce(bef.n, aft.n) end, 0))), '[]'::jsonb)
  into v_usual
  from (select distinct per.bank from per) b
  left join lateral (
    select p.n from per p
    where p.bank = b.bank and p.m < v_m and (v_state <> 'past' or p.m >= (v_m - interval '3 months')::date)
    order by p.m desc limit 1
  ) bef on true
  left join lateral (
    select p.n from per p
    where p.bank = b.bank and p.m > v_m and p.m <= (v_m + interval '3 months')::date
    order by p.m limit 1
  ) aft on true;

  if v_state = 'past' then
    select coalesce(jsonb_agg(jsonb_build_object('bank', u.bank, 'have', u.have, 'usual', u.usual) order by u.bank), '[]'::jsonb)
    into v_missing from jsonb_to_recordset(v_usual) as u (bank text, have integer, usual integer) where u.have < u.usual;
  else
    v_open := exists (select 1 from jsonb_to_recordset(v_usual) as u (bank text, have integer, usual integer) where u.have < u.usual) or jsonb_array_length(v_usual) = 0;

    with cyc as (
      select distinct on (t.bank, coalesce(t.card_last4, ''))
             t.bank, coalesce(t.card_last4, '') as card, i.invoice_closed_on as last_closed,
             extract(day from i.invoice_closed_on)::integer as close_day,
             ((extract(year from i.invoice_due_on) - extract(year from i.invoice_closed_on)) * 12
               + extract(month from i.invoice_due_on) - extract(month from i.invoice_closed_on))::integer as lag
      from public.statement_imports i
      join public.transactions t on t.import_id = i.id
      where i.invoice_closed_on is not null and t.bank is not null
      order by t.bank, coalesce(t.card_last4, ''), i.invoice_due_on desc, i.created_at desc
    ),
    rows as (
      select t.bank, t.amount, c.bank is not null as cycled,
             (date_trunc('month', t.occurred_on) + make_interval(months =>
                case when extract(day from t.occurred_on) <= least(c.close_day, extract(day from (date_trunc('month', t.occurred_on) + interval '1 month - 1 day'))::integer)
                     then 0 else 1 end + c.lag))::date as pay_m,
             t.occurred_on, c.last_closed
      from public.transactions t
      left join cyc c on c.bank = t.bank and c.card = coalesce(t.card_last4, '')
      where t.kind = 'expense' and t.payment_method = 'credit_card'
    ),
    by_bank as (
      select r.bank, sum(r.amount) as total, count(*) as items
      from rows r join jsonb_to_recordset(v_usual) as u (bank text, have integer, usual integer) on u.bank = r.bank and u.have < u.usual
      where r.cycled and r.occurred_on > r.last_closed and r.pay_m = v_m
      group by r.bank
    )
    select (select coalesce(jsonb_agg(jsonb_build_object('bank', b.bank, 'total', b.total, 'items', b.items) order by b.total desc, b.bank), '[]'::jsonb) from by_bank b),
           (select coalesce(sum(b.total), 0) from by_bank b),
           (select coalesce(sum(r.amount), 0) from rows r where v_open and not r.cycled and r.occurred_on >= v_prev and r.occurred_on < v_m),
           (select count(*)::integer from rows r where v_open and not r.cycled and r.occurred_on >= v_prev and r.occurred_on < v_m)
    into v_cards, v_cards_total, v_other, v_other_items;

    select coalesce(sum(o.average) filter (where o.payment_method = 'credit_card' and v_open and not exists (
               select 1 from public.transactions t where t.kind = 'expense' and lower(btrim(t.description)) = lower(btrim(o.name))
                 and t.occurred_on >= v_prev and t.occurred_on < v_m)), 0),
           (count(*) filter (where o.payment_method = 'credit_card' and v_open and not exists (
               select 1 from public.transactions t where t.kind = 'expense' and lower(btrim(t.description)) = lower(btrim(o.name))
                 and t.occurred_on >= v_prev and t.occurred_on < v_m)))::integer,
           coalesce(sum(o.average) filter (where o.payment_method <> 'credit_card' and not exists (
               select 1 from public.transactions t where t.kind = 'expense' and lower(btrim(t.description)) = lower(btrim(o.name))
                 and t.occurred_on >= v_m and t.occurred_on < v_next)), 0),
           (count(*) filter (where o.payment_method <> 'credit_card' and not exists (
               select 1 from public.transactions t where t.kind = 'expense' and lower(btrim(t.description)) = lower(btrim(o.name))
                 and t.occurred_on >= v_m and t.occurred_on < v_next)))::integer
    into v_crec, v_crec_items, v_drec, v_drec_items
    from public.recurring_overview(12) o
    where o.is_active and o.average is not null;

    select coalesce(sum(t.amount), 0), count(*)::integer into v_later, v_later_items
    from public.transactions t
    where t.kind = 'expense' and t.payment_method <> 'credit_card'
      and t.occurred_on >= v_m and t.occurred_on < v_next and t.occurred_on > v_today;

    v_forecast_total := v_cards_total + v_other + v_crec + v_later + v_drec;
    v_forecast := jsonb_build_object(
      'cards', v_cards,
      'other_cards', jsonb_build_object('total', v_other, 'items', v_other_items),
      'card_recurring', jsonb_build_object('total', v_crec, 'items', v_crec_items),
      'direct_later', jsonb_build_object('total', v_later, 'items', v_later_items),
      'direct_recurring', jsonb_build_object('total', v_drec, 'items', v_drec_items),
      'total', v_forecast_total);
  end if;

  return jsonb_build_object(
    'month', v_m, 'today', v_today, 'state', v_state,
    'invoices', v_invoices, 'invoices_total', v_invoices_total, 'invoices_without_total', v_without,
    'direct', v_direct, 'direct_total', v_direct_total,
    'income_total', v_income, 'income_items', v_income_items,
    'out_total', v_invoices_total + v_direct_total,
    'left', case when v_state = 'ahead' then null else v_income - (v_invoices_total + v_direct_total) end,
    'missing', v_missing,
    'forecast', v_forecast,
    'total', v_invoices_total + v_direct_total + v_forecast_total);
end $$;

revoke all on function public.account_month(date) from public, anon;
grant execute on function public.account_month(date) to authenticated;
