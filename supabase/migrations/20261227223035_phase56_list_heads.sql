-- Phase 56: the list of transactions in the order of any of its columns.
-- finance_list takes six more values of p_order: 'name_up' and 'name_down' (the description), 'category_up' and
-- 'category_down' (the category, then the subcategory), 'method_up' and 'method_down' (the way of paying by the word that the
-- app shows, then the bank of the card). "up" is from A to Z. Capitals do not count. What a row does not have comes last
-- both ways. Rows of the same place are from the newest, and then told apart by their id, as in the other orders.
-- What it receives, what it returns, its filters and its four orders of today are the same: every call of today answers
-- as it did.

create or replace function public.finance_list(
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
  cross join lateral (
    -- What the order is made of, in two words at most; both null in the orders by day and by amount.
    select
      case split_part(p_order, '_', 1)
        when 'name' then lower(btrim(t.description))
        when 'category' then lower(c.name)
        when 'method' then case t.payment_method when 'boleto_debit' then 'boleto' when 'credit_card' then 'cartão' when 'cash' then 'espécie' else t.payment_method end
      end as first,
      case split_part(p_order, '_', 1)
        when 'category' then lower(s.name)
        when 'method' then lower(t.bank)
      end as second
  ) k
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
    case when p_order in ('name_up', 'category_up', 'method_up') then k.first end asc nulls last,
    case when p_order in ('name_up', 'category_up', 'method_up') then k.second end asc nulls last,
    case when p_order in ('name_down', 'category_down', 'method_down') then k.first end desc nulls last,
    case when p_order in ('name_down', 'category_down', 'method_down') then k.second end desc nulls last,
    t.occurred_on desc, t.created_at desc, t.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0)
$$;
