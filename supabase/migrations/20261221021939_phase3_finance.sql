-- My Brain v2, migration: finance (phase 3A).
-- Money belongs to the household: every member reads and writes every row.
-- There is no owner and no visibility here, by the owner's decision ("tudo é nosso").
-- Figures shown to a person always come from the functions at the end, never from the model.

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('expense', 'income')),
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index categories_kind_name_idx on public.categories (kind, lower(name));

-- A purchase paid in monthly instalments on the card. Its rows are in transactions.
create table public.installment_plans (
  id uuid primary key default gen_random_uuid(),
  description text not null,
  installments integer check (installments >= 2),   -- null: the first ones predate the records
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now()
);

create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('expense', 'income')),
  occurred_on date not null,
  description text not null,
  amount numeric(12, 2) not null check (amount <> 0),   -- positive; a negative one is a refund
  category_id uuid not null references public.categories (id),
  payment_method text check (payment_method in ('credit_card', 'pix', 'cash', 'boleto_debit')),
  counterparty text,                                   -- income: who paid
  account text,                                        -- income: where it landed
  installment_plan_id uuid references public.installment_plans (id) on delete set null,
  installment_number integer check (installment_number >= 1),
  source text not null default 'app' check (source in ('app', 'whatsapp', 'file', 'casa')),
  entry_id uuid references public.entries (id) on delete set null,
  legacy_id uuid unique,                               -- the row's id in the old Casa app
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind = 'income' or payment_method is not null)
);
create index transactions_date_idx on public.transactions (occurred_on desc);
create index transactions_category_idx on public.transactions (category_id, occurred_on desc);
create index transactions_plan_idx on public.transactions (installment_plan_id)
  where installment_plan_id is not null;

-- A cost that comes back every month (a bill, a subscription, a loan payment).
create table public.recurring_costs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category_id uuid not null references public.categories (id),
  due_day integer check (due_day between 1 and 31),    -- null: charged on the card, no day of its own
  amount_kind text not null default 'variable' check (amount_kind in ('fixed', 'variable')),
  payment_method text not null check (payment_method in ('credit_card', 'pix', 'cash', 'boleto_debit')),
  is_active boolean not null default true,
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger transactions_touch before update on public.transactions
  for each row execute function public.touch_updated_at();
create trigger recurring_costs_touch before update on public.recurring_costs
  for each row execute function public.touch_updated_at();

-- Row level security: any member of the household, nobody else.
do $$
declare t text;
begin
  foreach t in array array['categories', 'installment_plans', 'transactions', 'recurring_costs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (exists (select 1 from public.members m where m.id = (select auth.uid())))
      with check (exists (select 1 from public.members m where m.id = (select auth.uid())))$p$,
      t || '_household', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Today in the household's time zone. Totals stop here unless the caller asks for the future.
create function public.finance_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Recife')::date
$$;

-- Sums for a period, grouped one way. One kind at a time: expenses and incomes are never added up.
create function public.finance_totals(
  p_from date,
  p_to date,
  p_group text default 'category',       -- category | month | method | description | total
  p_kind text default 'expense',
  p_category text default null,          -- category name
  p_method text default null,
  p_query text default null,             -- part of the description
  p_include_future boolean default false
)
returns table (label text, total numeric, items bigint)
language sql stable security invoker set search_path = ''
as $$
  select g.label, g.total, g.items
  from (
    select case p_group
             when 'category' then c.name
             when 'month' then to_char(t.occurred_on, 'YYYY-MM')
             when 'method' then coalesce(t.payment_method, 'none')
             when 'description' then t.description
             else 'total'
           end as label,
           sum(t.amount) as total,
           count(*) as items
    from public.transactions t
    join public.categories c on c.id = t.category_id
    where t.kind = coalesce(p_kind, 'expense')
      and (p_from is null or t.occurred_on >= p_from)
      and (p_to is null or t.occurred_on <= p_to)
      and (p_include_future or t.occurred_on <= public.finance_today())
      and (p_category is null or lower(c.name) = lower(p_category))
      and (p_method is null or t.payment_method = p_method)
      and (p_query is null or t.description ilike '%' || p_query || '%')
    group by 1
  ) g
  order by case when p_group = 'month' then g.label end, g.total desc, g.label
$$;

-- The rows behind a figure, newest first.
create function public.finance_list(
  p_from date,
  p_to date,
  p_kind text default null,
  p_category text default null,
  p_method text default null,
  p_query text default null,
  p_include_future boolean default false,
  p_limit integer default 20
)
returns table (
  id uuid, occurred_on date, kind text, description text, amount numeric, category text,
  payment_method text, counterparty text, installment_plan_id uuid, installment_number integer
)
language sql stable security invoker set search_path = ''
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
    and (p_query is null or t.description ilike '%' || p_query || '%')
  order by t.occurred_on desc, t.created_at desc
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
$$;

-- Instalment plans: how many are paid, how many are left and how much that is.
create function public.installment_overview(
  p_query text default null,
  p_only_open boolean default true
)
returns table (
  plan_id uuid, description text, installment_amount numeric, installments integer,
  total_is_known boolean, paid integer, remaining integer, remaining_amount numeric,
  first_on date, next_on date, last_on date
)
language sql stable security invoker set search_path = ''
as $$
  select p.id,
         p.description,
         (array_agg(t.amount order by t.occurred_on desc))[1],
         coalesce(p.installments, count(*)::integer),
         p.installments is not null,
         count(*) filter (where t.occurred_on <= public.finance_today())::integer,
         count(*) filter (where t.occurred_on > public.finance_today())::integer,
         coalesce(sum(t.amount) filter (where t.occurred_on > public.finance_today()), 0),
         min(t.occurred_on),
         min(t.occurred_on) filter (where t.occurred_on > public.finance_today()),
         max(t.occurred_on)
  from public.installment_plans p
  join public.transactions t on t.installment_plan_id = p.id
  where p_query is null or p.description ilike '%' || p_query || '%'
  group by p.id, p.description, p.installments
  having not coalesce(p_only_open, true) or max(t.occurred_on) > public.finance_today()
  order by max(t.occurred_on), p.description
$$;

revoke all on function public.finance_today() from public, anon;
revoke all on function public.finance_totals(date, date, text, text, text, text, text, boolean) from public, anon;
revoke all on function public.finance_list(date, date, text, text, text, text, boolean, integer) from public, anon;
revoke all on function public.installment_overview(text, boolean) from public, anon;
grant execute on function public.finance_today() to authenticated, service_role;
grant execute on function public.finance_totals(date, date, text, text, text, text, text, boolean) to authenticated, service_role;
grant execute on function public.finance_list(date, date, text, text, text, text, boolean, integer) to authenticated, service_role;
grant execute on function public.installment_overview(text, boolean) to authenticated, service_role;
