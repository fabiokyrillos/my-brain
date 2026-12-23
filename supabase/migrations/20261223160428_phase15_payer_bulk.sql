-- Phase 15: who paid an income, searched and added up; a repetition saved in one go; several transactions changed at once.

-- 1. The search looks at who paid too, and the totals can be grouped by who paid.
-- The same spelling for one payer: the one of its latest transaction, whatever the capitals.
create or replace function public.finance_list(
  p_from date, p_to date, p_kind text default null, p_category text default null, p_method text default null,
  p_query text default null, p_include_future boolean default false, p_limit integer default 20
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
  order by t.occurred_on desc, t.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;

create or replace function public.finance_totals(
  p_from date, p_to date, p_group text default 'category', p_kind text default 'expense', p_category text default null,
  p_method text default null, p_query text default null, p_include_future boolean default false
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
    ) r
    group by 1
  ) g
  order by case when p_group = 'month' then g.label end, g.total desc, g.label
$$;

-- 2. One transaction in each of several months, all or none. With p_month_end, each is on the last day of its month.
create function public.add_transaction_monthly(
  p_times integer, p_month_end boolean, p_kind text, p_occurred_on date, p_description text, p_amount numeric,
  p_category_id uuid, p_payment_method text default null, p_bank text default null, p_counterparty text default null
) returns table (transaction_id uuid, on_date date)
language plpgsql security invoker set search_path = ''
as $$
declare k integer; d date;
begin
  if p_times is null or p_times not between 1 and 13 then
    raise exception 'between 1 and 13 months' using errcode = '22023';
  end if;
  for k in 0 .. p_times - 1 loop
    d := (p_occurred_on + make_interval(months => k))::date;
    if p_month_end then
      d := (date_trunc('month', d) + interval '1 month - 1 day')::date;
    end if;
    return query
      select a.transaction_id, a.on_date
      from public.add_transaction(
        p_kind => p_kind, p_occurred_on => d, p_description => p_description, p_amount => p_amount,
        p_category_id => p_category_id, p_payment_method => p_payment_method, p_bank => p_bank,
        p_counterparty => case when p_kind = 'income' then nullif(btrim(p_counterparty), '') end
      ) a;
  end loop;
end $$;

-- 3. Several transactions changed at once: the category, the description, the payment method, who paid.
-- p_expected is how many the person saw chosen: if that many are not found, nothing changes.
-- Returns what each was before, for "Desfazer".
create function public.transactions_bulk_set(p_ids uuid[], p_expected integer, p_patch jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_found integer; v_kinds integer; v_kind text; v_before jsonb;
  v_category uuid; v_description text; v_method text;
begin
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 500 then
    raise exception 'between 1 and 500 transactions' using errcode = '22023';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb
     or exists (select 1 from jsonb_object_keys(p_patch) k where k not in ('category_id', 'description', 'payment_method', 'counterparty')) then
    raise exception 'nothing to change, or a field that cannot be changed at once' using errcode = '22023';
  end if;

  perform 1 from public.transactions t where t.id = any (p_ids) for update;
  select count(*), count(distinct t.kind), min(t.kind) into v_found, v_kinds, v_kind
    from public.transactions t where t.id = any (p_ids);
  if v_found <> p_expected or v_found <> (select count(distinct x) from unnest(p_ids) x) then
    raise exception 'the selection changed' using errcode = 'P0001';
  end if;

  if p_patch ? 'category_id' then
    v_category := (p_patch ->> 'category_id')::uuid;
    if v_kinds <> 1 or not exists (select 1 from public.categories c where c.id = v_category and c.kind = v_kind) then
      raise exception 'the category is not of the kind of every transaction' using errcode = '22023';
    end if;
  end if;
  if p_patch ? 'description' then
    v_description := nullif(btrim(p_patch ->> 'description'), '');
    if v_description is null or length(v_description) > 300 then
      raise exception 'the description is empty or too long' using errcode = '22023';
    end if;
  end if;
  if p_patch ? 'payment_method' then
    v_method := nullif(p_patch ->> 'payment_method', '');
    if exists (select 1 from public.transactions t where t.id = any (p_ids) and t.installment_plan_id is not null) then
      raise exception 'an instalment stays on the card' using errcode = '22023';
    end if;
  end if;
  if p_patch ? 'counterparty' and (v_kinds <> 1 or v_kind <> 'income') then
    raise exception 'only an income has who paid' using errcode = '22023';
  end if;

  select jsonb_agg(jsonb_build_object('id', t.id, 'category_id', t.category_id, 'description', t.description,
           'payment_method', t.payment_method, 'bank', t.bank, 'counterparty', t.counterparty))
    into v_before from public.transactions t where t.id = any (p_ids);

  update public.transactions t set
    category_id = case when p_patch ? 'category_id' then v_category else t.category_id end,
    description = case when p_patch ? 'description' then v_description else t.description end,
    payment_method = case when p_patch ? 'payment_method' then v_method else t.payment_method end,
    bank = case when p_patch ? 'payment_method' and v_method is distinct from 'credit_card' then null else t.bank end,
    counterparty = case when p_patch ? 'counterparty' then nullif(btrim(p_patch ->> 'counterparty'), '') else t.counterparty end
  where t.id = any (p_ids);
  return v_before;
end $$;

-- Puts back what transactions_bulk_set returned. Returns how many rows went back.
create function public.transactions_bulk_restore(p_rows jsonb) returns integer
language plpgsql security invoker set search_path = ''
as $$
declare v_rows integer;
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'between 1 and 500 transactions' using errcode = '22023';
  end if;
  update public.transactions t set
    category_id = (x ->> 'category_id')::uuid,
    description = x ->> 'description',
    payment_method = x ->> 'payment_method',
    bank = x ->> 'bank',
    counterparty = x ->> 'counterparty'
  from jsonb_array_elements(p_rows) x
  where t.id = (x ->> 'id')::uuid;
  get diagnostics v_rows = row_count;
  if v_rows <> jsonb_array_length(p_rows) then
    raise exception 'the selection changed' using errcode = 'P0001';
  end if;
  return v_rows;
end $$;

revoke all on function public.add_transaction_monthly(integer, boolean, text, date, text, numeric, uuid, text, text, text) from public, anon;
revoke all on function public.transactions_bulk_set(uuid[], integer, jsonb) from public, anon;
revoke all on function public.transactions_bulk_restore(jsonb) from public, anon;
grant execute on function public.add_transaction_monthly(integer, boolean, text, date, text, numeric, uuid, text, text, text) to authenticated;
grant execute on function public.transactions_bulk_set(uuid[], integer, jsonb) to authenticated;
grant execute on function public.transactions_bulk_restore(jsonb) to authenticated;
