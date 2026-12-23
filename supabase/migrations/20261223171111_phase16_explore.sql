-- Phase 16: one payer or one description looked at by itself, month by month.
-- finance_list and finance_totals gain two filters, both optional and last, so every call of today works as it did:
--   p_counterparty: who paid, whatever the capitals; '' is "nobody said";
--   p_description: the description, exactly as written.
-- A function cannot gain an argument in place: the two are dropped and created again, with the same grants.

drop function public.finance_list(date, date, text, text, text, text, boolean, integer);
drop function public.finance_totals(date, date, text, text, text, text, text, boolean);

create function public.finance_list(
  p_from date, p_to date, p_kind text default null, p_category text default null, p_method text default null,
  p_query text default null, p_include_future boolean default false, p_limit integer default 20,
  p_counterparty text default null, p_description text default null
)
returns table (
  id uuid, occurred_on date, kind text, description text, amount numeric, category text,
  payment_method text, counterparty text, installment_plan_id uuid, installment_number integer
)
language sql stable set search_path = ''
as $$
  select t.id, t.occurred_on, t.kind, t.description, t.amount, c.name,
         t.payment_method, t.counterparty, t.installment_plan_id, t.installment_number
  from public.transactions t
  join public.categories c on c.id = t.category_id
  where (p_kind is null or t.kind = p_kind)
    and (p_from is null or t.occurred_on >= p_from)
    and (p_to is null or t.occurred_on <= p_to)
    and (p_include_future or t.occurred_on <= public.finance_today())
    and (p_category is null or lower(c.name) = lower(p_category))
    and (p_method is null or t.payment_method = p_method)
    and (p_query is null or t.description ilike '%' || p_query || '%' or t.counterparty ilike '%' || p_query || '%')
    and (p_counterparty is null or lower(btrim(coalesce(t.counterparty, ''))) = lower(btrim(p_counterparty)))
    and (p_description is null or t.description = p_description)
  order by t.occurred_on desc, t.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;

create function public.finance_totals(
  p_from date, p_to date, p_group text default 'category', p_kind text default 'expense', p_category text default null,
  p_method text default null, p_query text default null, p_include_future boolean default false,
  p_counterparty text default null, p_description text default null
)
returns table (label text, total numeric, items bigint)
language sql stable set search_path = ''
as $$
  select g.label, g.total, g.items
  from (
    select case p_group
             when 'category' then r.category
             when 'month' then to_char(r.occurred_on, 'YYYY-MM')
             when 'method' then coalesce(r.payment_method, 'none')
             when 'description' then r.description
             when 'counterparty' then coalesce(r.payer, '')          -- '' is "nobody said"
             else 'total'
           end as label,
           sum(r.amount) as total,
           count(*) as items
    from (
      select t.occurred_on, t.payment_method, t.description, t.amount, c.name as category,
             first_value(nullif(btrim(t.counterparty), '')) over (
               partition by lower(btrim(t.counterparty)) order by t.occurred_on desc, t.created_at desc
             ) as payer
      from public.transactions t
      join public.categories c on c.id = t.category_id
      where t.kind = coalesce(p_kind, 'expense')
        and (p_from is null or t.occurred_on >= p_from)
        and (p_to is null or t.occurred_on <= p_to)
        and (p_include_future or t.occurred_on <= public.finance_today())
        and (p_category is null or lower(c.name) = lower(p_category))
        and (p_method is null or t.payment_method = p_method)
        and (p_query is null or t.description ilike '%' || p_query || '%' or t.counterparty ilike '%' || p_query || '%')
        and (p_counterparty is null or lower(btrim(coalesce(t.counterparty, ''))) = lower(btrim(p_counterparty)))
        and (p_description is null or t.description = p_description)
    ) r
    group by 1
  ) g
  order by case when p_group = 'month' then g.label end, g.total desc, g.label
$$;

revoke all on function public.finance_list(date, date, text, text, text, text, boolean, integer, text, text) from public, anon;
revoke all on function public.finance_totals(date, date, text, text, text, text, text, boolean, text, text) from public, anon;
grant execute on function public.finance_list(date, date, text, text, text, text, boolean, integer, text, text) to authenticated, service_role;
grant execute on function public.finance_totals(date, date, text, text, text, text, text, boolean, text, text) to authenticated, service_role;
