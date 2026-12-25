-- Phase 31: three small things.
--   1. A purchase can be said to be of no trip, so that its date no longer gives it to one.
--   2. The member's conversations of the app can be searched, by their title and by what was said in them.
--   3. An imported statement may say the subcategory of a row.

-- 1. Of no trip.
-- Until now a purchase of "Viagens" made in the days of a trip was of that trip and could not be taken out of it.
-- `trip_none` says that it is of none, whatever its date. It is never true together with a trip given by hand.
alter table public.transactions
  add column trip_none boolean not null default false,
  add constraint transactions_trip_none_without_trip check (not (trip_none and trip_id is not null));

-- The same list, with one more way: 'none' for a purchase that was said to be of no trip (its trip_id is null).
create or replace function public.trip_purchases()
 returns table(purchase_id uuid, transaction_id uuid, plan_id uuid, first_on date, description text, category text, total numeric, paid numeric, installments integer, installments_paid integer, trip_id uuid, how text)
 language sql
 stable
 set search_path to ''
as $function$
  with p as (
    select coalesce(t.installment_plan_id, t.id) as purchase_id,
           (array_agg(t.id order by t.occurred_on, t.installment_number nulls first, t.created_at))[1] as transaction_id,
           t.installment_plan_id as plan_id,
           min(t.occurred_on) as first_on,
           (array_agg(t.description order by t.occurred_on, t.installment_number nulls first, t.created_at))[1] as description,
           (array_agg(c.name order by t.occurred_on, t.installment_number nulls first, t.created_at))[1] as category,
           sum(t.amount) as total,
           coalesce(sum(t.amount) filter (where t.occurred_on <= public.finance_today()), 0) as paid,
           count(*)::integer as installments,
           (count(*) filter (where t.occurred_on <= public.finance_today()))::integer as installments_paid,
           (array_agg(t.trip_id order by t.occurred_on, t.created_at) filter (where t.trip_id is not null))[1] as linked,
           bool_or(lower(c.name) = 'viagens') as travel,
           coalesce(bool_or(lower(sc.name) = 'milhas e pontos'), false) as points,
           bool_or(t.trip_none) as none
    from public.transactions t
    join public.categories c on c.id = t.category_id
    left join public.subcategories sc on sc.id = t.subcategory_id
    where t.kind = 'expense'
    group by coalesce(t.installment_plan_id, t.id), t.installment_plan_id
  ),
  r as (
    select s.trip_id, min(s.starts_on) as starts_on, max(s.ends_on) as ends_on
    from public.trip_stops s group by s.trip_id
  )
  select p.purchase_id, p.transaction_id, p.plan_id, p.first_on, p.description, p.category,
         p.total, p.paid, p.installments, p.installments_paid,
         coalesce(p.linked, d.trip_id),
         case when p.linked is not null then 'linked' when d.trip_id is not null then 'dates' when p.none then 'none' end
  from p
  left join lateral (
    select r.trip_id from r
    where p.linked is null and not p.none and p.travel and not p.points
      and p.first_on between r.starts_on and r.ends_on
    order by r.starts_on, r.trip_id limit 1
  ) d on true
  where p.travel or p.linked is not null
  order by p.first_on desc, p.description
$function$;

-- Gives a purchase to a trip, or takes it back (p_trip_id null): as before, and it is no longer "of no trip".
create or replace function public.set_purchase_trip(p_transaction_id uuid, p_trip_id uuid) returns integer
language plpgsql security invoker set search_path = ''
as $$
declare v_plan uuid; v_kind text; v_rows integer;
begin
  select t.installment_plan_id, t.kind into v_plan, v_kind from public.transactions t where t.id = p_transaction_id;
  if not found then raise exception 'transaction not found' using errcode = 'P0002'; end if;
  if v_kind <> 'expense' then raise exception 'only an expense can be of a trip' using errcode = '22023'; end if;
  if p_trip_id is not null and not exists (select 1 from public.trips x where x.id = p_trip_id) then
    raise exception 'trip not found' using errcode = 'P0002';
  end if;
  update public.transactions t set trip_id = p_trip_id, trip_none = false
   where (v_plan is not null and t.installment_plan_id = v_plan) or t.id = p_transaction_id;
  get diagnostics v_rows = row_count;
  return v_rows;
end $$;

-- Says that a purchase is of no trip (true), or lets its date say it again (false): the transaction and, when it
-- is an instalment, every instalment of its plan. A trip given by hand is taken back. Returns how many rows changed.
create function public.set_purchase_no_trip(p_transaction_id uuid, p_none boolean default true) returns integer
language plpgsql security invoker set search_path = ''
as $$
declare v_plan uuid; v_kind text; v_rows integer;
begin
  if p_none is null then raise exception 'true or false is required' using errcode = '22023'; end if;
  select t.installment_plan_id, t.kind into v_plan, v_kind from public.transactions t where t.id = p_transaction_id;
  if not found then raise exception 'transaction not found' using errcode = 'P0002'; end if;
  if v_kind <> 'expense' then raise exception 'only an expense can be of a trip' using errcode = '22023'; end if;
  update public.transactions t set trip_id = null, trip_none = p_none
   where (v_plan is not null and t.installment_plan_id = v_plan) or t.id = p_transaction_id;
  get diagnostics v_rows = row_count;
  return v_rows;
end $$;

revoke all on function public.set_purchase_no_trip(uuid, boolean) from public, anon;
grant execute on function public.set_purchase_no_trip(uuid, boolean) to authenticated;

-- 2. Searching the conversations.
-- Words as they are compared: small letters, without the accents of Portuguese. One character stays one character.
create function public.fold(p text) returns text
language sql immutable parallel safe set search_path = ''
as $$
  select translate(lower(p), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn')
$$;
revoke all on function public.fold(text) from public, anon;
grant execute on function public.fold(text) to authenticated, service_role;

-- The member's own conversations of the app that have the words, in their title or in what was said, newest first.
-- `first`: what the person wrote first, for one without a title. `said`: how many messages it has.
-- `hit`: a piece of the newest message that has the words, in one line, with "…" where it was cut; null when only
-- the title has them. `hit_at`: when that message was written. Under two characters, nothing.
create function public.talk_search(p_query text, p_limit integer default 20)
returns table (id uuid, title text, first text, updated_at timestamptz, said integer, hit text, hit_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  with q as (
    select public.fold(btrim(coalesce(p_query, ''))) as needle
  ),
  c as (
    select c.id, c.title, c.updated_at
    from public.conversations c
    where c.owner_id = (select auth.uid()) and c.channel = 'app'
  ),
  m as (
    select distinct on (m.conversation_id)
           m.conversation_id, m.content, m.created_at, position(q.needle in public.fold(m.content)) as at
    from public.messages m
    join c on c.id = m.conversation_id
    cross join q
    where length(q.needle) >= 2
      and m.role in ('user', 'assistant')
      and position(q.needle in public.fold(m.content)) > 0
    order by m.conversation_id, m.created_at desc
  )
  select c.id, c.title,
         (select f.content from public.messages f
           where f.conversation_id = c.id and f.role = 'user' order by f.created_at limit 1),
         c.updated_at,
         (select count(*)::integer from public.messages s
           where s.conversation_id = c.id and s.role in ('user', 'assistant')),
         case when m.conversation_id is not null then
           case when m.at > 41 then '…' else '' end
           || btrim(regexp_replace(substr(m.content, greatest(m.at - 40, 1), 160), '\s+', ' ', 'g'))
           || case when greatest(m.at - 40, 1) + 160 <= length(m.content) then '…' else '' end
         end,
         m.created_at
  from c
  cross join q
  left join m on m.conversation_id = c.id
  where length(q.needle) >= 2
    and (m.conversation_id is not null or position(q.needle in public.fold(coalesce(c.title, ''))) > 0)
    and exists (select 1 from public.messages s where s.conversation_id = c.id and s.role = 'user')
  order by c.updated_at desc, c.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
$$;
revoke all on function public.talk_search(text, integer) from public, anon;
grant execute on function public.talk_search(text, integer) to authenticated;

-- 3. The subcategory of an imported row.
-- The same function and the same arguments. A row may now have "subcategory_id": it is given to the purchase,
-- every instalment of it. It has to be of the row's category, or nothing of the statement is written.
create or replace function public.statement_import_apply(
  p_bank text,
  p_invoice_due_on date,
  p_file_name text,
  p_rows jsonb,
  p_invoice_total numeric default null,
  p_invoice_closed_on date default null
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_import uuid;
  v_sub uuid;
  v_ids uuid[];
  x jsonb;
begin
  if nullif(btrim(p_bank), '') is null or p_invoice_due_on is null then
    raise exception 'bank and invoice due date are required';
  end if;
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) = 0 then
    raise exception 'no rows to import';
  end if;

  insert into public.statement_imports (bank, invoice_due_on, file_name, invoice_total, invoice_closed_on)
  values (btrim(p_bank), p_invoice_due_on, nullif(btrim(p_file_name), ''), p_invoice_total, p_invoice_closed_on)
  returning id into v_import;

  for x in select * from jsonb_array_elements(p_rows) loop
    select array_agg(a.transaction_id) into v_ids
    from public.add_transaction(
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
    ) a;
    v_sub := nullif(x ->> 'subcategory_id', '')::uuid;
    if v_sub is not null then
      update public.transactions t set subcategory_id = v_sub where t.id = any(v_ids);
    end if;
  end loop;
  return v_import;
end $$;
