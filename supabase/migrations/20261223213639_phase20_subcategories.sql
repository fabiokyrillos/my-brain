-- Phase 20: subcategories. Any category may have some; a transaction may have one, of its own category.

-- 1. The table.
create table public.subcategories (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories (id) on delete cascade,
  name text not null check (name = btrim(name) and length(name) between 1 and 40),
  created_by uuid references public.members (id) default auth.uid(),
  created_at timestamptz not null default now(),
  unique (id, category_id)
);
create unique index subcategories_name on public.subcategories (category_id, lower(name));

alter table public.subcategories enable row level security;
create policy subcategories_members on public.subcategories for all to authenticated
  using (public.is_member()) with check (public.is_member());
revoke all on public.subcategories from public, anon;
grant select, insert, update, delete on public.subcategories to authenticated;

-- 2. A transaction's subcategory is one of its category: the pair is the key.
-- Deleting a subcategory empties it in its transactions and nothing else.
alter table public.transactions add column subcategory_id uuid;
alter table public.transactions add constraint transactions_subcategory_of_category
  foreign key (subcategory_id, category_id) references public.subcategories (id, category_id)
  on delete set null (subcategory_id);
create index transactions_subcategory on public.transactions (subcategory_id) where subcategory_id is not null;

-- A transaction that changes category lets go of a subcategory that is not of the new one.
-- A subcategory given in the same change is not touched: a wrong one is refused by the key above.
create function public.transactions_keep_subcategory() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.subcategory_id is not null
     and new.category_id is distinct from old.category_id
     and new.subcategory_id is not distinct from old.subcategory_id
     and not exists (select 1 from public.subcategories s where s.id = new.subcategory_id and s.category_id = new.category_id) then
    new.subcategory_id := null;
  end if;
  return new;
end $$;
create trigger transactions_keep_subcategory before update of category_id on public.transactions
  for each row execute function public.transactions_keep_subcategory();

-- 3. The subcategory of that name in a category, made when there is none (whatever the capitals).
create function public.subcategory_add(p_category uuid, p_name text) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare v_name text := btrim(coalesce(p_name, '')); v_id uuid;
begin
  if length(v_name) not between 1 and 40 then
    raise exception 'the name is empty or too long' using errcode = '22023';
  end if;
  if not exists (select 1 from public.categories c where c.id = p_category) then
    raise exception 'no such category' using errcode = '22023';
  end if;
  insert into public.subcategories (category_id, name) values (p_category, v_name)
    on conflict (category_id, lower(name)) do nothing;
  select s.id into v_id from public.subcategories s where s.category_id = p_category and lower(s.name) = lower(v_name);
  return v_id;
end $$;

-- 4. finance_list and finance_totals gain the filter p_subcategory (the name, whatever the capitals; '' is "none"),
-- finance_list gives the subcategory of each row, and finance_totals gains the group 'subcategory' ('' is "none").
-- A function cannot gain an argument in place: the two are dropped and created again, with the same grants.
drop function public.finance_list(date, date, text, text, text, text, boolean, integer, text, text);
drop function public.finance_totals(date, date, text, text, text, text, text, boolean, text, text);

create function public.finance_list(
  p_from date, p_to date, p_kind text default null, p_category text default null, p_method text default null,
  p_query text default null, p_include_future boolean default false, p_limit integer default 20,
  p_counterparty text default null, p_description text default null, p_subcategory text default null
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
  order by t.occurred_on desc, t.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;

create function public.finance_totals(
  p_from date, p_to date, p_group text default 'category', p_kind text default 'expense', p_category text default null,
  p_method text default null, p_query text default null, p_include_future boolean default false,
  p_counterparty text default null, p_description text default null, p_subcategory text default null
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
             when 'subcategory' then coalesce(r.subcategory, '')     -- '' is "none"
             else 'total'
           end as label,
           sum(r.amount) as total,
           count(*) as items
    from (
      select t.occurred_on, t.payment_method, t.description, t.amount, c.name as category, s.name as subcategory,
             first_value(nullif(btrim(t.counterparty), '')) over (
               partition by lower(btrim(t.counterparty)) order by t.occurred_on desc, t.created_at desc
             ) as payer
      from public.transactions t
      join public.categories c on c.id = t.category_id
      left join public.subcategories s on s.id = t.subcategory_id
      where t.kind = coalesce(p_kind, 'expense')
        and (p_from is null or t.occurred_on >= p_from)
        and (p_to is null or t.occurred_on <= p_to)
        and (p_include_future or t.occurred_on <= public.finance_today())
        and (p_category is null or lower(c.name) = lower(p_category))
        and (p_method is null or t.payment_method = p_method)
        and (p_query is null or t.description ilike '%' || p_query || '%' or t.counterparty ilike '%' || p_query || '%')
        and (p_counterparty is null or lower(btrim(coalesce(t.counterparty, ''))) = lower(btrim(p_counterparty)))
        and (p_description is null or t.description = p_description)
        and (p_subcategory is null or lower(coalesce(s.name, '')) = lower(btrim(p_subcategory)))
    ) r
    group by 1
  ) g
  order by case when p_group = 'month' then g.label end, g.total desc, g.label
$$;

-- 5. Many at once: the subcategory is one more thing that can be changed, and that "Desfazer" puts back.
create or replace function public.transactions_bulk_set(p_ids uuid[], p_expected integer, p_patch jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_found integer; v_kinds integer; v_kind text; v_before jsonb;
  v_category uuid; v_description text; v_method text; v_sub uuid; v_sub_category uuid;
begin
  if p_ids is null or cardinality(p_ids) = 0 or cardinality(p_ids) > 500 then
    raise exception 'between 1 and 500 transactions' using errcode = '22023';
  end if;
  if p_patch is null or jsonb_typeof(p_patch) <> 'object' or p_patch = '{}'::jsonb
     or exists (select 1 from jsonb_object_keys(p_patch) k where k not in ('category_id', 'description', 'payment_method', 'counterparty', 'subcategory_id')) then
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
  if p_patch ? 'subcategory_id' then
    v_sub := nullif(p_patch ->> 'subcategory_id', '')::uuid;       -- empty takes it away
    if v_sub is not null then
      select s.category_id into v_sub_category from public.subcategories s where s.id = v_sub;
      if v_sub_category is null
         or (p_patch ? 'category_id' and v_sub_category <> v_category)
         or (not (p_patch ? 'category_id') and exists (select 1 from public.transactions t where t.id = any (p_ids) and t.category_id <> v_sub_category)) then
        raise exception 'the subcategory is not of the category of every transaction' using errcode = '22023';
      end if;
    end if;
  end if;

  select jsonb_agg(jsonb_build_object('id', t.id, 'category_id', t.category_id, 'description', t.description,
           'payment_method', t.payment_method, 'bank', t.bank, 'counterparty', t.counterparty, 'subcategory_id', t.subcategory_id))
    into v_before from public.transactions t where t.id = any (p_ids);

  update public.transactions t set
    category_id = case when p_patch ? 'category_id' then v_category else t.category_id end,
    description = case when p_patch ? 'description' then v_description else t.description end,
    payment_method = case when p_patch ? 'payment_method' then v_method else t.payment_method end,
    bank = case when p_patch ? 'payment_method' and v_method is distinct from 'credit_card' then null else t.bank end,
    counterparty = case when p_patch ? 'counterparty' then nullif(btrim(p_patch ->> 'counterparty'), '') else t.counterparty end,
    subcategory_id = case when p_patch ? 'subcategory_id' then v_sub else t.subcategory_id end
  where t.id = any (p_ids);
  return v_before;
end $$;

create or replace function public.transactions_bulk_restore(p_rows jsonb) returns integer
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
    counterparty = x ->> 'counterparty',
    subcategory_id = case when x ? 'subcategory_id' then nullif(x ->> 'subcategory_id', '')::uuid else t.subcategory_id end
  from jsonb_array_elements(p_rows) x
  where t.id = (x ->> 'id')::uuid;
  get diagnostics v_rows = row_count;
  if v_rows <> jsonb_array_length(p_rows) then
    raise exception 'the selection changed' using errcode = 'P0001';
  end if;
  return v_rows;
end $$;

-- 6. What a trip was spent on: its purchases by subcategory ('' is "none").
-- A purchase in instalments counts under the first subcategory any of its instalments has.
create function public.trip_breakdown(p_trip uuid)
returns table (label text, total numeric, items bigint)
language sql stable set search_path = ''
as $$
  select coalesce(s.name, ''), sum(x.total), count(*)
  from public.trip_purchases() x
  left join lateral (
    select t.subcategory_id from public.transactions t
    where t.subcategory_id is not null and (t.id = x.transaction_id or t.installment_plan_id = x.plan_id)
    order by t.occurred_on, t.created_at limit 1
  ) f on true
  left join public.subcategories s on s.id = f.subcategory_id
  where x.trip_id = p_trip
  group by 1
  order by 2 desc, 1
$$;

revoke all on function public.transactions_keep_subcategory() from public, anon, authenticated;
revoke all on function public.subcategory_add(uuid, text) from public, anon;
revoke all on function public.trip_breakdown(uuid) from public, anon;
revoke all on function public.finance_list(date, date, text, text, text, text, boolean, integer, text, text, text) from public, anon;
revoke all on function public.finance_totals(date, date, text, text, text, text, text, boolean, text, text, text) from public, anon;
grant execute on function public.subcategory_add(uuid, text) to authenticated;
grant execute on function public.trip_breakdown(uuid) to authenticated;
grant execute on function public.finance_list(date, date, text, text, text, text, boolean, integer, text, text, text) to authenticated, service_role;
grant execute on function public.finance_totals(date, date, text, text, text, text, text, boolean, text, text, text) to authenticated, service_role;

-- 7. The first ones, where those two categories exist.
insert into public.subcategories (category_id, name)
select c.id, v.name
from public.categories c
join (values
  ('viagens', 'Passagens'), ('viagens', 'Hospedagem'), ('viagens', 'Transporte'), ('viagens', 'Alimentação'),
  ('viagens', 'Passeios'), ('viagens', 'Compras'), ('viagens', 'Outros'),
  ('compras', 'Roupas e calçados'), ('compras', 'Casa'), ('compras', 'Eletrônicos'),
  ('compras', 'Presentes'), ('compras', 'Beleza'), ('compras', 'Outros')
) v (category, name) on lower(c.name) = v.category
where c.kind = 'expense'
on conflict (category_id, lower(name)) do nothing;
