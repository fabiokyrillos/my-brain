-- Phase 23: the list of transactions in four orders, with pages that skip rows.
-- finance_list gains p_order ('newest', as until now; 'oldest'; 'largest'; 'smallest'; anything else is 'newest')
-- and p_offset (how many rows to skip; 0 until now). Rows of the same place in the order are told apart by their id,
-- so that a page never repeats a row of the page before. Every call of today works as it did.

drop function public.finance_list(date, date, text, text, text, text, boolean, integer, text, text, text);

create function public.finance_list(
  p_from date, p_to date, p_kind text default null, p_category text default null, p_method text default null,
  p_query text default null, p_include_future boolean default false, p_limit integer default 20,
  p_counterparty text default null, p_description text default null, p_subcategory text default null,
  p_order text default 'newest', p_offset integer default 0
)
returns table (
  id uuid, occurred_on date, kind text, description text, amount numeric, category text,
  payment_method text, counterparty text, installment_plan_id uuid, installment_number integer, subcategory text
)
language sql stable set search_path = ''
as $$
  select t.id, t.occurred_on, t.kind, t.description, t.amount, c.name,
         t.payment_method, t.counterparty, t.installment_plan_id, t.installment_number, s.name
  from public.transactions t
  join public.categories c on c.id = t.category_id
  left join public.subcategories s on s.id = t.subcategory_id
  where (p_kind is null or t.kind = p_kind)
    and (p_from is null or t.occurred_on >= p_from)
    and (p_to is null or t.occurred_on <= p_to)
    and (p_include_future or t.occurred_on <= public.finance_today())
    and (p_category is null or lower(c.name) = lower(p_category))
    and (p_method is null or t.payment_method = p_method)
    and (p_query is null or t.description ilike '%' || p_query || '%' or t.counterparty ilike '%' || p_query || '%')
    and (p_counterparty is null or lower(btrim(coalesce(t.counterparty, ''))) = lower(btrim(p_counterparty)))
    and (p_description is null or t.description = p_description)
    and (p_subcategory is null or lower(coalesce(s.name, '')) = lower(btrim(p_subcategory)))
  order by
    case when p_order = 'largest' then t.amount end desc nulls last,
    case when p_order = 'smallest' then t.amount end asc nulls last,
    case when p_order = 'oldest' then t.occurred_on end asc nulls last,
    case when p_order = 'oldest' then t.created_at end asc nulls last,
    t.occurred_on desc, t.created_at desc, t.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

revoke all on function public.finance_list(date, date, text, text, text, text, boolean, integer, text, text, text, text, integer) from public, anon;
grant execute on function public.finance_list(date, date, text, text, text, text, boolean, integer, text, text, text, text, integer) to authenticated, service_role;
