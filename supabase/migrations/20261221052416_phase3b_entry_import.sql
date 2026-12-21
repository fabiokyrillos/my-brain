-- My Brain v2, migration: entering money (phase 3B).
-- New spending comes in three ways: the form, the conversation, and a card statement turned into
-- a CSV by the owner's Claude skill. All three write through add_transaction, so a purchase in
-- instalments is launched the same way everywhere: one row per month, future months included.

-- One imported card statement. Deleting the row undoes the import: its transactions and
-- instalment plans go with it.
create table public.statement_imports (
  id uuid primary key default gen_random_uuid(),
  bank text not null,
  invoice_due_on date not null,
  file_name text,
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now()
);

alter table public.statement_imports enable row level security;
create policy statement_imports_household on public.statement_imports for all to authenticated
  using (exists (select 1 from public.members m where m.id = (select auth.uid())))
  with check (exists (select 1 from public.members m where m.id = (select auth.uid())));
revoke all on public.statement_imports from anon;
grant select, insert, update, delete on public.statement_imports to authenticated;

alter table public.installment_plans
  add column import_id uuid references public.statement_imports (id) on delete cascade;

alter table public.transactions
  add column bank text,                                   -- card purchases: the card's bank
  add column card_last4 text check (card_last4 ~ '^[0-9]{4}$'),
  add column statement_text text,                         -- the line as the statement printed it
  add column import_id uuid references public.statement_imports (id) on delete cascade;
create index transactions_import_idx on public.transactions (import_id) where import_id is not null;

-- Adds one transaction, or a card purchase in instalments: a plan and one row per month from
-- p_occurred_on, each on the same day (the last day of a shorter month). p_amount is one
-- instalment, or the whole purchase when p_amount_is_total; then the cents that do not divide
-- go on the first instalment. Returns the rows it created.
create function public.add_transaction(
  p_kind text,
  p_occurred_on date,
  p_description text,
  p_amount numeric,
  p_category_id uuid,
  p_payment_method text default null,
  p_installments integer default null,
  p_amount_is_total boolean default false,
  p_source text default 'app',
  p_bank text default null,
  p_card_last4 text default null,
  p_statement_text text default null,
  p_import_id uuid default null,
  p_counterparty text default null,
  p_account text default null
)
returns table (
  transaction_id uuid, plan_id uuid, number integer, on_date date, row_amount numeric
)
language plpgsql security invoker set search_path = ''
as $$
declare
  v_plan uuid;
  v_each numeric(12, 2);
  v_first numeric(12, 2);
  v_description text := nullif(btrim(p_description), '');
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'amount must be positive';
  end if;
  if p_occurred_on is null or v_description is null then
    raise exception 'date and description are required';
  end if;
  if not exists (select 1 from public.categories c where c.id = p_category_id and c.kind = p_kind) then
    raise exception 'category does not exist for kind %', p_kind;
  end if;

  if p_installments is null or p_installments = 1 then
    return query
      insert into public.transactions as t
        (kind, occurred_on, description, amount, category_id, payment_method, source,
         bank, card_last4, statement_text, import_id, counterparty, account)
      values
        (p_kind, p_occurred_on, v_description, p_amount, p_category_id, p_payment_method, p_source,
         p_bank, p_card_last4, p_statement_text, p_import_id, p_counterparty, p_account)
      returning t.id, t.installment_plan_id, t.installment_number, t.occurred_on, t.amount;
    return;
  end if;

  if p_installments not between 2 and 48 then
    raise exception 'instalments must be between 2 and 48';
  end if;
  if p_kind <> 'expense' or p_payment_method is distinct from 'credit_card' then
    raise exception 'only a card expense can be paid in instalments';
  end if;

  if p_amount_is_total then
    v_each := round(p_amount / p_installments, 2);
    v_first := p_amount - v_each * (p_installments - 1);
  else
    v_each := p_amount;
    v_first := p_amount;
  end if;
  if v_each <= 0 or v_first <= 0 then
    raise exception 'amount is too small for % instalments', p_installments;
  end if;

  insert into public.installment_plans (description, installments, import_id)
  values (v_description, p_installments, p_import_id)
  returning id into v_plan;

  return query
    insert into public.transactions as t
      (kind, occurred_on, description, amount, category_id, payment_method, source,
       installment_plan_id, installment_number, bank, card_last4, statement_text, import_id)
    select 'expense', (p_occurred_on + make_interval(months => k - 1))::date, v_description,
           case when k = 1 then v_first else v_each end, p_category_id, 'credit_card', p_source,
           v_plan, k, p_bank, p_card_last4, p_statement_text, p_import_id
    from generate_series(1, p_installments) k
    returning t.id, t.installment_plan_id, t.installment_number, t.occurred_on, t.amount;
end $$;

-- Deletes a purchase in instalments: every instalment, past and future, and the plan.
-- Returns how many transactions went.
create function public.delete_installment_plan(p_plan_id uuid) returns integer
language plpgsql security invoker set search_path = ''
as $$
declare n integer;
begin
  delete from public.transactions where installment_plan_id = p_plan_id;
  get diagnostics n = row_count;
  delete from public.installment_plans where id = p_plan_id;
  return n;
end $$;

-- What the records already hold for each row of a statement, before anything is written.
-- p_rows: [{ "row_no", "occurred_on", "amount", "installment_number" }].
--   new                  nothing like it on the card that day
--   duplicate            a card expense with the same date and amount exists (match_*)
--   installment_found    instalment N > 1 whose row exists in its month (match_*)
--   installment_missing  instalment N > 1 with no row in its month: its purchase was never launched
-- An instalment N of a purchase made on day D is looked for on D plus N - 1 months, with a
-- tolerance of 1.00, because a bank may move a few cents between instalments.
create function public.statement_import_check(p_rows jsonb)
returns table (
  row_no integer, status text, match_id uuid, match_on date, match_description text, match_amount numeric
)
language sql stable security invoker set search_path = ''
as $$
  with r as (
    select (x ->> 'row_no')::integer as row_no,
           (x ->> 'occurred_on')::date as occurred_on,
           (x ->> 'amount')::numeric as amount,
           coalesce(nullif(x ->> 'installment_number', '')::integer, 1) as n
    from jsonb_array_elements(p_rows) x
  )
  select r.row_no,
         case when r.n > 1 then case when m.id is null then 'installment_missing' else 'installment_found' end
              else case when m.id is null then 'new' else 'duplicate' end
         end,
         m.id, m.occurred_on, m.description, m.amount
  from r
  left join lateral (
    select t.id, t.occurred_on, t.description, t.amount
    from public.transactions t
    where t.kind = 'expense'
      and t.payment_method = 'credit_card'
      and t.occurred_on = (r.occurred_on + make_interval(months => r.n - 1))::date
      and abs(t.amount - r.amount) <= case when r.n > 1 then 1.00 else 0 end
    order by abs(t.amount - r.amount), t.created_at
    limit 1
  ) m on true
  order by r.row_no;
$$;

-- Writes the chosen rows of one statement, all or nothing, and returns the import's id.
-- p_rows: [{ "occurred_on", "description", "amount", "category_id", "installments",
--            "card_last4", "statement_text" }]. A row with "installments" launches the whole
-- purchase from its date, whichever instalment the statement showed.
create function public.statement_import_apply(
  p_bank text,
  p_invoice_due_on date,
  p_file_name text,
  p_rows jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_import uuid;
  x jsonb;
begin
  if nullif(btrim(p_bank), '') is null or p_invoice_due_on is null then
    raise exception 'bank and invoice due date are required';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'no rows to import';
  end if;

  insert into public.statement_imports (bank, invoice_due_on, file_name)
  values (btrim(p_bank), p_invoice_due_on, nullif(btrim(p_file_name), ''))
  returning id into v_import;

  for x in select * from jsonb_array_elements(p_rows) loop
    perform public.add_transaction(
      p_kind => 'expense',
      p_occurred_on => (x ->> 'occurred_on')::date,
      p_description => x ->> 'description',
      p_amount => (x ->> 'amount')::numeric,
      p_category_id => (x ->> 'category_id')::uuid,
      p_payment_method => 'credit_card',
      p_installments => nullif(x ->> 'installments', '')::integer,
      p_source => 'file',
      p_bank => btrim(p_bank),
      p_card_last4 => nullif(x ->> 'card_last4', ''),
      p_statement_text => nullif(x ->> 'statement_text', ''),
      p_import_id => v_import
    );
  end loop;
  return v_import;
end $$;

revoke all on function public.add_transaction(text, date, text, numeric, uuid, text, integer, boolean, text, text, text, text, uuid, text, text) from public, anon;
revoke all on function public.delete_installment_plan(uuid) from public, anon;
revoke all on function public.statement_import_check(jsonb) from public, anon;
revoke all on function public.statement_import_apply(text, date, text, jsonb) from public, anon;
grant execute on function public.add_transaction(text, date, text, numeric, uuid, text, integer, boolean, text, text, text, text, uuid, text, text) to authenticated, service_role;
grant execute on function public.delete_installment_plan(uuid) to authenticated, service_role;
grant execute on function public.statement_import_check(jsonb) to authenticated, service_role;
grant execute on function public.statement_import_apply(text, date, text, jsonb) to authenticated, service_role;
