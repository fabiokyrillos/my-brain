-- Phase 53: the total of each day of a list of transactions. Nothing that exists changes: one new function.
-- finance_days(...): the days of what finance_list lists with the same filters (the same arguments but the order,
--   the limit and the offset, and the same meaning of each), the newest first, each with what was spent and what
--   was received in it and how many transactions it has. A list that is cut into pages shows the whole total of a
--   day beside its name, which the rows of one page cannot give.
create function public.finance_days(
  p_from date, p_to date, p_kind text default null, p_category text default null, p_method text default null,
  p_query text default null, p_include_future boolean default false,
  p_counterparty text default null, p_description text default null, p_subcategory text default null
)
returns table (day date, spent numeric, received numeric, items bigint)
language sql stable set search_path = ''
as $$
  select t.occurred_on,
         coalesce(sum(t.amount) filter (where t.kind = 'expense'), 0),
         coalesce(sum(t.amount) filter (where t.kind = 'income'), 0),
         count(*)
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
  group by t.occurred_on
  order by t.occurred_on desc
$$;

revoke all on function public.finance_days(date, date, text, text, text, text, boolean, text, text, text) from public, anon;
grant execute on function public.finance_days(date, date, text, text, text, text, boolean, text, text, text) to authenticated;
