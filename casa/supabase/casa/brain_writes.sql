-- Household writes confirmed in My Brain's Conversar (ADR-199).
--
-- Applied as plain SQL to the shared Supabase project (see AGENTS.md); idempotent.
--
-- The contract, on top of brain_queries.sql's:
--   * Nothing here is called by a model. My Brain shows the owner a proposal and
--     calls brain_apply_write only from the owner's click on "Confirmar".
--   * SECURITY INVOKER: the caller's own session and the casa RLS policies decide
--     what may be written, exactly as when Casa's own screens write.
--   * Every request carries an id, and an id is applied at most once. A second
--     call with the same id changes nothing and returns what the first one did.
--     casa.brain_writes is that memory, and the audit trail of these writes.
--   * A confirmed write can be undone by the owner (ADR-202): brain_undo_write
--     removes exactly the row that write created, at most once, and records
--     that it did. casa.brain_write_undos is that memory.
--   * No dynamic SQL. Every value is bound, bounded and checked here; a category,
--     a chore or a person must already exist in the household's own records.

create table if not exists casa.brain_writes (
  request_id uuid primary key,
  kind text not null check (kind in ('expense', 'income', 'chore_done', 'shopping_item', 'shopping_items', 'import_batch', 'cancelled')),
  user_id uuid not null,
  household_id uuid not null,
  request jsonb not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);

-- A table created before ADR-202 carries the narrower check.
alter table casa.brain_writes drop constraint if exists brain_writes_kind_check;
alter table casa.brain_writes add constraint brain_writes_kind_check
  check (kind in ('expense', 'income', 'chore_done', 'shopping_item', 'shopping_items', 'import_batch', 'cancelled'));

alter table casa.brain_writes enable row level security;

-- One row per write that was undone. Append-only, like the writes themselves.
create table if not exists casa.brain_write_undos (
  request_id uuid primary key references casa.brain_writes (request_id),
  user_id uuid not null,
  household_id uuid not null,
  result jsonb not null,
  created_at timestamptz not null default now()
);

alter table casa.brain_write_undos enable row level security;

drop policy if exists "household reads brain write undos" on casa.brain_write_undos;
create policy "household reads brain write undos" on casa.brain_write_undos
  for select to authenticated
  using (household_id = casa.get_user_household_id(auth.uid()));

drop policy if exists "member records own brain write undo" on casa.brain_write_undos;
create policy "member records own brain write undo" on casa.brain_write_undos
  for insert to authenticated
  with check (user_id = auth.uid() and household_id = casa.get_user_household_id(auth.uid()));

revoke all on casa.brain_write_undos from public, anon;
grant select, insert on casa.brain_write_undos to authenticated;
grant all on casa.brain_write_undos to service_role;

drop policy if exists "household reads brain writes" on casa.brain_writes;
create policy "household reads brain writes" on casa.brain_writes
  for select to authenticated
  using (household_id = casa.get_user_household_id(auth.uid()));

drop policy if exists "member records own brain write" on casa.brain_writes;
create policy "member records own brain write" on casa.brain_writes
  for insert to authenticated
  with check (user_id = auth.uid() and household_id = casa.get_user_household_id(auth.uid()));

revoke all on casa.brain_writes from public, anon;
grant select, insert on casa.brain_writes to authenticated;
grant all on casa.brain_writes to service_role;

-- What a proposal may be built from: the accounts expenses were recorded under
-- and the people chores were recorded for, most used first, and the caller's
-- own display name.
create or replace function casa.brain_write_vocabulary()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'has_household', casa.get_user_household_id(auth.uid()) is not null,
    'me', coalesce((select p.display_name from casa.profiles p where p.user_id = auth.uid() limit 1), ''),
    -- ADR-203: the accounts incomes were recorded under, most used first.
    'income_accounts', coalesce((
      select jsonb_agg(x.account order by x.n desc, x.account)
      from (
        select i.account, count(*) as n
        from casa.incomes i
        where coalesce(i.account, '') <> ''
        group by 1
        order by 2 desc, 1
        limit 6
      ) x
    ), '[]'::jsonb),
    'people', coalesce((
      select jsonb_agg(x.who order by x.n desc, x.who)
      from (
        select r.completed_by as who, count(*) as n
        from casa.organization_records r
        where coalesce(r.completed_by, '') <> ''
        group by 1
        order by 2 desc, 1
        limit 12
      ) x
    ), '[]'::jsonb)
  )
$$;

-- p_request, by kind:
--   expense     { kind, description, amount, date, category, today }
--   chore_done  { kind, title, date, by, today }
--   income      { kind, description, amount, date, category, account, today }
--   shopping_item { kind, name, quantity }   onto the newest active list
--   shopping_items { kind, items: [{ name, quantity }] }   up to 12, same list
--   import_batch { kind, today, file: { name, sha256, kind: expense|income },
--                  default_origin, default_account,
--                  lines: [{ i, date, description, amount, category, type,
--                            origin, account, provider, force, skip }] }   1 to 5000
--                (task 1.1, ADR-209; see brain_import.sql). A line with skip
--                is a repeated line the owner left unticked: it reserves the
--                row it repeats, as the preview did, and is never written.
--   cancelled   { kind }
-- today is the owner's local date; dates are 'YYYY-MM-DD'.
create or replace function casa.brain_apply_write(p_request_id uuid, p_request jsonb)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_household uuid;
  v_kind text := p_request ->> 'kind';
  v_today date;
  v_date date;
  v_name text;
  v_existing jsonb;
  v_result jsonb;
  v_description text;
  v_amount numeric;
  v_category text;
  v_title text;
  v_by text;
  v_matches int;
  v_chore casa.organization%rowtype;
  v_expense_id uuid;
  v_next date;
  v_record_id uuid;
  v_item text;
  v_quantity text;
  v_list_id uuid;
  v_list_name text;
  v_item_id uuid;
  v_account text;
  v_income_id uuid;
  v_entry jsonb;
  v_added jsonb := '[]'::jsonb;
  v_skipped jsonb := '[]'::jsonb;
  v_file_kind text;
  v_spellings jsonb;
  v_origins jsonb;
  v_accounts jsonb;
  v_default_origin text;
  v_default_account text;
  v_line jsonb;
  v_i int;
  v_seen int[] := '{}';
  v_claimed uuid[] := '{}';
  v_ids uuid[] := '{}';
  v_match jsonb;
  v_type text;
  v_origin text;
  v_provider text;
  v_row_id uuid;
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  v_household := casa.get_user_household_id(v_user);
  if v_household is null then
    raise exception 'no household' using errcode = '42501';
  end if;
  if p_request_id is null or p_request is null or jsonb_typeof(p_request) <> 'object' then
    raise exception 'request_id and request are required' using errcode = '22023';
  end if;
  if v_kind is null or v_kind not in ('expense', 'income', 'chore_done', 'shopping_item', 'shopping_items', 'import_batch', 'cancelled') then
    raise exception 'unknown kind' using errcode = '22023';
  end if;

  -- Applied before: say what happened then, and touch nothing.
  select w.result into v_existing from casa.brain_writes w where w.request_id = p_request_id;
  if found then
    return v_existing || jsonb_build_object('already', true);
  end if;

  if v_kind = 'cancelled' then
    v_result := jsonb_build_object('kind', 'cancelled');
  elsif v_kind = 'shopping_items' then
    -- Several items in one confirmation (ADR-203). One already open on the
    -- list, or named twice, is skipped and reported; nothing added is a refusal.
    select coalesce(nullif(p.display_name, ''), 'Usuário') into v_name
    from casa.profiles p where p.user_id = v_user limit 1;
    v_name := coalesce(v_name, 'Usuário');
    if jsonb_typeof(p_request -> 'items') is distinct from 'array'
       or jsonb_array_length(p_request -> 'items') not between 1 and 12 then
      raise exception 'items must be a list of 1 to 12' using errcode = '22023';
    end if;
    select l.id, l.name into v_list_id, v_list_name
    from casa.shopping_lists l
    where l.status = 'active'
    order by l.created_at desc, l.id
    limit 1;
    if v_list_id is null then
      raise exception 'no active shopping list' using errcode = '22023';
    end if;
    for v_entry in select e from jsonb_array_elements(p_request -> 'items') as e loop
      if jsonb_typeof(v_entry) <> 'object' then
        raise exception 'each item must be an object' using errcode = '22023';
      end if;
      v_item := regexp_replace(btrim(coalesce(v_entry ->> 'name', '')), '\s+', ' ', 'g');
      if char_length(v_item) < 1 or char_length(v_item) > 120 then
        raise exception 'name must have 1 to 120 characters' using errcode = '22023';
      end if;
      v_quantity := nullif(btrim(coalesce(v_entry ->> 'quantity', '')), '');
      if char_length(coalesce(v_quantity, '')) > 30 then
        raise exception 'quantity must have at most 30 characters' using errcode = '22023';
      end if;
      if exists (
        select 1 from casa.shopping_list_items i
        where i.list_id = v_list_id and i.is_checked = false
          and casa.brain_fold(i.name) = casa.brain_fold(v_item)
      ) then
        v_skipped := v_skipped || to_jsonb(v_item);
      else
        insert into casa.shopping_list_items (list_id, name, quantity, is_checked, user_id, household_id, created_by_name)
        values (v_list_id, v_item, v_quantity, false, v_user, v_household, v_name)
        returning id into v_item_id;
        v_added := v_added || jsonb_build_object('id', v_item_id, 'name', v_item, 'quantity', v_quantity);
      end if;
    end loop;
    if jsonb_array_length(v_added) = 0 then
      raise exception 'already on the list' using errcode = '22023';
    end if;
    v_result := jsonb_build_object('kind', 'shopping_items', 'list', v_list_name, 'items', v_added, 'skipped', v_skipped);
  elsif v_kind = 'shopping_item' then
    select coalesce(nullif(p.display_name, ''), 'Usuário') into v_name
    from casa.profiles p where p.user_id = v_user limit 1;
    v_name := coalesce(v_name, 'Usuário');
    v_item := regexp_replace(btrim(coalesce(p_request ->> 'name', '')), '\s+', ' ', 'g');
    if char_length(v_item) < 1 or char_length(v_item) > 120 then
      raise exception 'name must have 1 to 120 characters' using errcode = '22023';
    end if;
    v_quantity := nullif(btrim(coalesce(p_request ->> 'quantity', '')), '');
    if char_length(coalesce(v_quantity, '')) > 30 then
      raise exception 'quantity must have at most 30 characters' using errcode = '22023';
    end if;
    -- The list the household is filling now. None open: nothing to add to.
    select l.id, l.name into v_list_id, v_list_name
    from casa.shopping_lists l
    where l.status = 'active'
    order by l.created_at desc, l.id
    limit 1;
    if v_list_id is null then
      raise exception 'no active shopping list' using errcode = '22023';
    end if;
    if exists (
      select 1 from casa.shopping_list_items i
      where i.list_id = v_list_id and i.is_checked = false
        and casa.brain_fold(i.name) = casa.brain_fold(v_item)
    ) then
      raise exception 'already on the list' using errcode = '22023';
    end if;
    insert into casa.shopping_list_items (list_id, name, quantity, is_checked, user_id, household_id, created_by_name)
    values (v_list_id, v_item, v_quantity, false, v_user, v_household, v_name)
    returning id into v_item_id;
    v_result := jsonb_build_object(
      'kind', 'shopping_item',
      'item', jsonb_build_object('id', v_item_id, 'name', v_item, 'quantity', v_quantity, 'list', v_list_name)
    );
  elsif v_kind = 'import_batch' then
    -- A CSV the owner confirmed in Conversar (task 1.1, ADR-209). Every line
    -- is checked as casa.brain_import_preview checked it; one line that fails
    -- refuses the whole batch, so nothing is half-written. A line that repeats
    -- a row already in Casa is written only when the owner ticked it (force);
    -- otherwise it is skipped and reported, which covers a row written between
    -- the preview and this click.
    --
    -- Lines are matched in file order, one existing row per line, exactly as
    -- the preview matched them. So the preview's reservations hold whatever is
    -- ticked, the repeated lines the owner left unticked are sent too, marked
    -- skip: each reserves the row it repeats and writes nothing. Without them
    -- an identical later line would take that row and be skipped in their
    -- place. New lines left unticked are not sent; they reserved nothing.
    if coalesce(p_request ->> 'today', '') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'dates must be YYYY-MM-DD' using errcode = '22023';
    end if;
    v_today := (p_request ->> 'today')::date;
    v_file_kind := p_request #>> '{file,kind}';
    if v_file_kind is null or v_file_kind not in ('expense', 'income') then
      raise exception 'file kind must be expense or income' using errcode = '22023';
    end if;
    if jsonb_typeof(p_request -> 'lines') is distinct from 'array'
       or jsonb_array_length(p_request -> 'lines') not between 1 and 5000 then
      raise exception 'lines must be a list of 1 to 5000' using errcode = '22023';
    end if;
    select coalesce(nullif(p.display_name, ''), 'Usuário') into v_name
    from casa.profiles p where p.user_id = v_user limit 1;
    v_name := coalesce(v_name, 'Usuário');

    -- The household's own spellings, read once: folded name -> most used spelling.
    select coalesce(jsonb_object_agg(s.f, s.category), '{}'::jsonb) into v_spellings
    from (
      select distinct on (casa.brain_fold(x.category)) casa.brain_fold(x.category) as f, x.category
      from (
        select e.category, count(*) as n from casa.expenses e where v_file_kind = 'expense' group by 1
        union all
        select i.category, count(*) from casa.incomes i where v_file_kind = 'income' group by 1
      ) x
      order by casa.brain_fold(x.category), x.n desc, x.category
    ) s;
    select coalesce(jsonb_object_agg(s.f, s.origin), '{}'::jsonb) into v_origins
    from (
      select distinct on (casa.brain_fold(x.origin)) casa.brain_fold(x.origin) as f, x.origin
      from (select e.origin, count(*) as n from casa.expenses e where btrim(coalesce(e.origin, '')) <> '' group by 1) x
      order by casa.brain_fold(x.origin), x.n desc, x.origin
    ) s;
    select coalesce(jsonb_object_agg(s.f, s.account), '{}'::jsonb) into v_accounts
    from (
      select distinct on (casa.brain_fold(x.account)) casa.brain_fold(x.account) as f, x.account
      from (select i.account, count(*) as n from casa.incomes i where btrim(coalesce(i.account, '')) <> '' group by 1) x
      order by casa.brain_fold(x.account), x.n desc, x.account
    ) s;
    v_default_origin := btrim(coalesce(p_request ->> 'default_origin', ''));
    v_default_account := btrim(coalesce(p_request ->> 'default_account', ''));

    for v_entry in
      select e from jsonb_array_elements(p_request -> 'lines') e
      order by case when (e ->> 'i') ~ '^\d{1,6}$' then (e ->> 'i')::int end nulls first
    loop
      v_line := casa.brain_import_check_line(v_entry, v_today);
      v_i := (v_line ->> 'i')::int;
      if v_i = any (v_seen) then
        raise exception 'line numbers must be unique' using errcode = '22023';
      end if;
      v_seen := v_seen || v_i;

      if (v_entry ->> 'skip') = 'true' then
        v_match := casa.brain_import_match(v_file_kind, (v_line ->> 'date')::date, (v_line ->> 'amount')::numeric,
                                           v_line ->> 'description', v_claimed || v_ids);
        if v_match is not null then
          v_claimed := v_claimed || (v_match ->> 'id')::uuid;
        end if;
        v_skipped := v_skipped || to_jsonb(v_i);
        continue;
      end if;

      v_category := v_spellings ->> casa.brain_fold(btrim(coalesce(v_entry ->> 'category', '')));
      if v_category is null then
        raise exception 'category is not one the household uses' using errcode = '22023';
      end if;

      if v_file_kind = 'expense' then
        v_type := coalesce(nullif(btrim(coalesce(v_entry ->> 'type', '')), ''), 'Despesa');
        if v_type not in ('Despesa', 'Aporte') then
          raise exception 'type must be Despesa or Aporte' using errcode = '22023';
        end if;
        -- The line's origin, else the batch's; in the household's spelling when
        -- it already uses it. Casa's own import takes any origin, so does this.
        v_origin := coalesce(nullif(btrim(coalesce(v_entry ->> 'origin', '')), ''), v_default_origin);
        if char_length(v_origin) > 60 then
          raise exception 'origin must have at most 60 characters' using errcode = '22023';
        end if;
        v_origin := coalesce(v_origins ->> casa.brain_fold(v_origin), v_origin);
      else
        v_account := coalesce(nullif(btrim(coalesce(v_entry ->> 'account', '')), ''), v_default_account);
        if char_length(v_account) < 1 or char_length(v_account) > 120 then
          raise exception 'account must have 1 to 120 characters' using errcode = '22023';
        end if;
        v_account := coalesce(v_accounts ->> casa.brain_fold(v_account), v_account);
        v_provider := nullif(btrim(coalesce(v_entry ->> 'provider', '')), '');
        if char_length(coalesce(v_provider, '')) > 120 then
          raise exception 'provider must have at most 120 characters' using errcode = '22023';
        end if;
      end if;

      v_match := casa.brain_import_match(v_file_kind, (v_line ->> 'date')::date, (v_line ->> 'amount')::numeric,
                                         v_line ->> 'description', v_claimed || v_ids);
      if v_match is not null then
        v_claimed := v_claimed || (v_match ->> 'id')::uuid;
        if (v_entry ->> 'force') is distinct from 'true' then
          v_skipped := v_skipped || to_jsonb(v_i);
          continue;
        end if;
      end if;

      if v_file_kind = 'expense' then
        insert into casa.expenses (date, description, category, origin, amount, type, user_id, household_id, created_by_name)
        values ((v_line ->> 'date')::date, v_line ->> 'description', v_category, v_origin,
                (v_line ->> 'amount')::numeric, v_type, v_user, v_household, v_name)
        returning id into v_row_id;
      else
        insert into casa.incomes (date, account, provider, description, category, amount, user_id, household_id, created_by_name)
        values ((v_line ->> 'date')::date, v_account, v_provider, v_line ->> 'description', v_category,
                (v_line ->> 'amount')::numeric, v_user, v_household, v_name)
        returning id into v_row_id;
      end if;
      v_ids := v_ids || v_row_id;
    end loop;

    if coalesce(array_length(v_ids, 1), 0) = 0 then
      raise exception 'nothing to import' using errcode = '22023';
    end if;

    -- What was written, summed from the rows themselves.
    with w as (
      select e.category, e.amount from casa.expenses e where v_file_kind = 'expense' and e.id = any (v_ids)
      union all
      select i.category, i.amount from casa.incomes i where v_file_kind = 'income' and i.id = any (v_ids)
    )
    select jsonb_build_object(
      'kind', 'import_batch',
      'file_kind', v_file_kind,
      'ids', to_jsonb(v_ids),
      'skipped', v_skipped,
      'count', (select count(*) from w),
      'total', (select coalesce(sum(w.amount), 0) from w),
      'by_category', coalesce((
        select jsonb_agg(jsonb_build_object('category', g.category, 'count', g.n, 'total', g.t) order by g.t desc, g.category)
        from (select w.category, count(*) as n, sum(w.amount) as t from w group by 1) g
      ), '[]'::jsonb)
    ) into v_result;
  else
    -- Only the ISO form: '03/12/2026' would otherwise be read as a date too,
    -- and as whichever of March or December the server's DateStyle says.
    if coalesce(p_request ->> 'date', '') !~ '^\d{4}-\d{2}-\d{2}$'
       or coalesce(p_request ->> 'today', '0000-00-00') !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'dates must be YYYY-MM-DD' using errcode = '22023';
    end if;
    begin
      v_today := (p_request ->> 'today')::date;
      v_date := (p_request ->> 'date')::date;
    exception when others then
      raise exception 'dates must be YYYY-MM-DD' using errcode = '22023';
    end;
    if v_date is null then
      raise exception 'date is required' using errcode = '22023';
    end if;
    select coalesce(nullif(p.display_name, ''), 'Usuário') into v_name
    from casa.profiles p where p.user_id = v_user limit 1;
    v_name := coalesce(v_name, 'Usuário');

    if v_kind = 'expense' then
      v_description := btrim(coalesce(p_request ->> 'description', ''));
      if char_length(v_description) < 1 or char_length(v_description) > 200 then
        raise exception 'description must have 1 to 200 characters' using errcode = '22023';
      end if;
      begin
        v_amount := round((p_request ->> 'amount')::numeric, 2);
      exception when others then
        raise exception 'amount must be a number' using errcode = '22023';
      end;
      if v_amount is null or v_amount <= 0 or v_amount > 1000000 then
        raise exception 'amount must be above 0 and at most 1000000' using errcode = '22023';
      end if;
      -- Up to a year back, never ahead: an instalment plan is entered in Casa.
      if v_date > v_today or v_date < v_today - 366 then
        raise exception 'date must be within the last year and not in the future' using errcode = '22023';
      end if;
      -- The category as the household already spells it.
      select e.category into v_category
      from casa.expenses e
      where casa.brain_fold(e.category) = casa.brain_fold(p_request ->> 'category')
      group by e.category
      order by count(*) desc, e.category
      limit 1;
      if v_category is null then
        raise exception 'category is not one the household uses' using errcode = '22023';
      end if;

      insert into casa.expenses (date, description, category, origin, amount, type, user_id, household_id, created_by_name)
      values (v_date, v_description, v_category, '', v_amount, 'Despesa', v_user, v_household, v_name)
      returning id into v_expense_id;

      v_result := jsonb_build_object(
        'kind', 'expense',
        'expense', jsonb_build_object(
          'id', v_expense_id, 'date', v_date, 'description', v_description,
          'category', v_category, 'amount', v_amount
        )
      );
    elsif v_kind = 'income' then
      v_description := btrim(coalesce(p_request ->> 'description', ''));
      if char_length(v_description) < 1 or char_length(v_description) > 200 then
        raise exception 'description must have 1 to 200 characters' using errcode = '22023';
      end if;
      begin
        v_amount := round((p_request ->> 'amount')::numeric, 2);
      exception when others then
        raise exception 'amount must be a number' using errcode = '22023';
      end;
      if v_amount is null or v_amount <= 0 or v_amount > 1000000 then
        raise exception 'amount must be above 0 and at most 1000000' using errcode = '22023';
      end if;
      if v_date > v_today or v_date < v_today - 366 then
        raise exception 'date must be within the last year and not in the future' using errcode = '22023';
      end if;
      -- Category and account as the household already spells them, among its incomes.
      select i.category into v_category
      from casa.incomes i
      where casa.brain_fold(i.category) = casa.brain_fold(p_request ->> 'category')
      group by i.category
      order by count(*) desc, i.category
      limit 1;
      if v_category is null then
        raise exception 'category is not one the household uses for incomes' using errcode = '22023';
      end if;
      select i.account into v_account
      from casa.incomes i
      where casa.brain_fold(i.account) = casa.brain_fold(p_request ->> 'account')
      group by i.account
      order by count(*) desc, i.account
      limit 1;
      if v_account is null then
        raise exception 'account is not one the household records incomes under' using errcode = '22023';
      end if;

      insert into casa.incomes (date, account, description, category, amount, user_id, household_id, created_by_name)
      values (v_date, v_account, v_description, v_category, v_amount, v_user, v_household, v_name)
      returning id into v_income_id;

      v_result := jsonb_build_object(
        'kind', 'income',
        'income', jsonb_build_object(
          'id', v_income_id, 'date', v_date, 'description', v_description,
          'category', v_category, 'account', v_account, 'amount', v_amount
        )
      );
    else
      v_title := p_request ->> 'title';
      select count(*) into v_matches from casa.organization o
      where casa.brain_fold(o.title) = casa.brain_fold(v_title);
      if v_matches <> 1 then
        raise exception 'title must name exactly one chore' using errcode = '22023';
      end if;
      select o.* into v_chore from casa.organization o
      where casa.brain_fold(o.title) = casa.brain_fold(v_title);
      if v_date > v_today or v_date < v_today - 60 then
        raise exception 'date must be within the last 60 days and not in the future' using errcode = '22023';
      end if;
      -- Who did it: the caller, or a name the household already records chores for.
      v_by := btrim(coalesce(p_request ->> 'by', ''));
      if v_by = '' then
        v_by := v_name;
      elsif casa.brain_fold(v_by) <> casa.brain_fold(v_name) then
        select r.completed_by into v_by
        from casa.organization_records r
        where casa.brain_fold(r.completed_by) = casa.brain_fold(v_by)
        group by r.completed_by
        order by count(*) desc
        limit 1;
        if v_by is null then
          raise exception 'by is not someone the household records chores for' using errcode = '22023';
        end if;
      else
        v_by := v_name;
      end if;

      v_next := v_date + v_chore.frequency_days;
      insert into casa.organization_records (organization_id, completed_date, completed_by, user_id, household_id, created_by_name)
      values (v_chore.id, v_date, v_by, v_user, v_household, v_name)
      returning id into v_record_id;
      -- As Casa's own screen does: the next date counts from the day it was done.
      update casa.organization o
      set next_due_date = v_next, status = 'pending', updated_at = now()
      where o.id = v_chore.id;

      v_result := jsonb_build_object(
        'kind', 'chore_done',
        'chore', jsonb_build_object(
          'title', v_chore.title, 'completed_date', v_date, 'by', v_by, 'next_due_date', v_next,
          -- What an undo needs (ADR-202): the row this wrote and the date it moved.
          'record_id', v_record_id, 'chore_id', v_chore.id,
          'previous_next_due_date', v_chore.next_due_date, 'previous_status', v_chore.status
        )
      );
    end if;
  end if;

  -- The record of this request. A concurrent call with the same id loses here:
  -- its statement fails as a whole, so its own insert above is undone with it.
  insert into casa.brain_writes (request_id, kind, user_id, household_id, request, result)
  values (p_request_id, v_kind, v_user, v_household, p_request, v_result);

  return v_result || jsonb_build_object('already', false);
end;
$$;

-- Undo a confirmed write (ADR-202): remove exactly the row it created.
--   * At most once per request id; a second call returns what the first did.
--   * An expense or a shopping item is deleted if it is still there (a bought
--     item is left alone). An imported batch deletes the rows it wrote, by id,
--     and nothing else (ADR-209). A chore completion is deleted, and the chore goes
--     back to the date it had only if nothing has moved it since.
--   * A cancellation, and a chore completion written before this existed
--     (it carries no row id), cannot be undone here.
create or replace function casa.brain_undo_write(p_request_id uuid)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_household uuid;
  v_write casa.brain_writes%rowtype;
  v_existing jsonb;
  v_deleted int := 0;
  v_restored boolean := false;
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  v_household := casa.get_user_household_id(v_user);
  if v_household is null then
    raise exception 'no household' using errcode = '42501';
  end if;
  select w.* into v_write from casa.brain_writes w where w.request_id = p_request_id;
  if not found then
    raise exception 'unknown request' using errcode = '22023';
  end if;
  select u.result into v_existing from casa.brain_write_undos u where u.request_id = p_request_id;
  if found then
    return v_existing || jsonb_build_object('already', true);
  end if;

  if v_write.kind = 'expense' then
    delete from casa.expenses e where e.id::text = v_write.result #>> '{expense,id}';
    get diagnostics v_deleted = row_count;
  elsif v_write.kind = 'income' then
    delete from casa.incomes i where i.id::text = v_write.result #>> '{income,id}';
    get diagnostics v_deleted = row_count;
  elsif v_write.kind = 'shopping_item' then
    delete from casa.shopping_list_items i
    where i.id::text = v_write.result #>> '{item,id}' and i.is_checked = false;
    get diagnostics v_deleted = row_count;
  elsif v_write.kind = 'shopping_items' then
    delete from casa.shopping_list_items i
    where i.is_checked = false and i.id::text in (
      select e ->> 'id' from jsonb_array_elements(v_write.result -> 'items') as e
    );
    get diagnostics v_deleted = row_count;
  elsif v_write.kind = 'import_batch' then
    -- The whole batch and only the batch: the rows whose ids it recorded.
    if v_write.result ->> 'file_kind' = 'income' then
      delete from casa.incomes i
      where i.id::text in (select jsonb_array_elements_text(v_write.result -> 'ids'));
    else
      delete from casa.expenses e
      where e.id::text in (select jsonb_array_elements_text(v_write.result -> 'ids'));
    end if;
    get diagnostics v_deleted = row_count;
  elsif v_write.kind = 'chore_done' and (v_write.result #>> '{chore,record_id}') is not null then
    delete from casa.organization_records r where r.id::text = v_write.result #>> '{chore,record_id}';
    get diagnostics v_deleted = row_count;
    if v_deleted > 0 then
      update casa.organization o
      set next_due_date = (v_write.result #>> '{chore,previous_next_due_date}')::date,
          status = coalesce(v_write.result #>> '{chore,previous_status}', o.status),
          updated_at = now()
      where o.id::text = v_write.result #>> '{chore,chore_id}'
        and o.next_due_date = (v_write.result #>> '{chore,next_due_date}')::date
        and (v_write.result #>> '{chore,previous_next_due_date}') is not null;
      v_restored := found;
    end if;
  else
    raise exception 'this request cannot be undone' using errcode = '22023';
  end if;

  v_result := jsonb_build_object('kind', v_write.kind, 'deleted', v_deleted, 'restored', v_restored);
  -- A concurrent call with the same id loses here and its deletes go with it.
  insert into casa.brain_write_undos (request_id, user_id, household_id, result)
  values (p_request_id, v_user, v_household, v_result);
  return v_result || jsonb_build_object('already', false);
end;
$$;

-- What became of each of these requests: nothing for one never applied.
-- `undone` is true once brain_undo_write ran for it; `undoable` says whether
-- it could run (a cancellation and an old chore completion cannot).
-- `removed` is true for an expense this wrote that is no longer in Casa: the
-- household deleted it there afterwards, and the proposal must not go on
-- saying it is recorded. A chore completion carries no row id, so it is never
-- reported as removed.
create or replace function casa.brain_write_status(p_request_ids uuid[])
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when auth.uid() is null then '{}'::jsonb
    else coalesce((
      select jsonb_object_agg(
        w.request_id::text,
        -- A batch's ids stay in the table; the page needs its totals, not them.
        (case when w.kind = 'import_batch' then w.result - 'ids' else w.result end) || jsonb_build_object(
          'at', w.created_at,
          'removed', (w.kind = 'expense' and not exists (
            select 1 from casa.expenses e where e.id::text = w.result #>> '{expense,id}'
          )) or (w.kind = 'income' and not exists (
            select 1 from casa.incomes i where i.id::text = w.result #>> '{income,id}'
          )) or (w.kind = 'shopping_item' and not exists (
            select 1 from casa.shopping_list_items i where i.id::text = w.result #>> '{item,id}'
          )) or (w.kind = 'shopping_items' and not exists (
            select 1 from casa.shopping_list_items i
            where i.id::text in (select e ->> 'id' from jsonb_array_elements(w.result -> 'items') as e)
          )) or (w.kind = 'import_batch' and not exists (
            select 1 from casa.expenses e
            where w.result ->> 'file_kind' = 'expense'
              and e.id::text in (select jsonb_array_elements_text(w.result -> 'ids'))
          ) and not exists (
            select 1 from casa.incomes i
            where w.result ->> 'file_kind' = 'income'
              and i.id::text in (select jsonb_array_elements_text(w.result -> 'ids'))
          )),
          'undone', exists (select 1 from casa.brain_write_undos u where u.request_id = w.request_id),
          'undoable', w.kind in ('expense', 'income', 'shopping_item', 'shopping_items', 'import_batch')
            or (w.kind = 'chore_done' and (w.result #>> '{chore,record_id}') is not null)
        )
      )
      from casa.brain_writes w
      where w.request_id = any ((coalesce(p_request_ids, '{}'::uuid[]))[1:200])
    ), '{}'::jsonb)
  end
$$;

revoke all on function casa.brain_write_vocabulary() from public, anon;
revoke all on function casa.brain_apply_write(uuid, jsonb) from public, anon;
revoke all on function casa.brain_write_status(uuid[]) from public, anon;
revoke all on function casa.brain_undo_write(uuid) from public, anon;
grant execute on function casa.brain_undo_write(uuid) to authenticated, service_role;
grant execute on function casa.brain_write_vocabulary() to authenticated, service_role;
grant execute on function casa.brain_apply_write(uuid, jsonb) to authenticated, service_role;
grant execute on function casa.brain_write_status(uuid[]) to authenticated, service_role;

notify pgrst, 'reload schema';
