-- A CSV of expenses or incomes, imported from My Brain's Conversar (task 1.1,
-- ADR-209). The file is the owner's own, filled in Casa's template; My Brain
-- parses it, and this file decides everything that is a figure or a fact
-- about the household's records.
--
-- Applied as plain SQL to the shared Supabase project; idempotent.
--
-- The contract, on top of brain_writes.sql's:
--   * Nothing here is called by a model, and nothing here writes. The batch is
--     written by casa.brain_apply_write (kind 'import_batch') on the owner's
--     confirmation, and undone by casa.brain_undo_write.
--   * SECURITY INVOKER, empty search_path, no dynamic SQL: the caller's own
--     session and Casa's RLS decide what is read, exactly as in Casa's screens.
--   * Every line is checked here again (casa.brain_import_check_line), the same
--     check the write applies. The file's text is data: it is bound as a value
--     and compared, never executed or used as a pattern.
--   * A duplicate is Casa's own rule (same date, same amount, same description,
--     ignoring case, accents and outer spaces), one existing row for one line:
--     casa.brain_import_match, shared by the preview and the write.

-- The merchant in a description: folded, without an instalment marker, a card
-- processor's prefix ("pg *", "ifd*"), digits and punctuation.
--   'IFD*Hapoke Parcela 2/3' -> 'hapoke'
create or replace function casa.brain_merchant_key(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select btrim(regexp_replace(
    regexp_replace(
      regexp_replace(
        casa.brain_fold(coalesce(p_text, '')),
        '(parcela|parc\.?)\s*\d{1,2}\s*(/|de)\s*\d{1,2}|\m\d{1,2}\s*/\s*\d{1,2}\s*$', ' ', 'g'),
      '^\s*[a-z0-9]{1,6}\s*\*\s*', ' '),
    '[^a-z]+', ' ', 'g'))
$$;

-- One line of a batch, checked and normalised, or an exception (22023).
--   i            the line's number in the file, 1 or more
--   date         'YYYY-MM-DD', at most two years either side of today (an
--                instalment plan is entered ahead; an old invoice, late)
--   description  1 to 200 characters once trimmed
--   amount       above 0 and at most 1,000,000, rounded to cents
create or replace function casa.brain_import_check_line(p_line jsonb, p_today date)
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  v_i int;
  v_date date;
  v_description text;
  v_amount numeric;
begin
  if jsonb_typeof(p_line) is distinct from 'object' then
    raise exception 'each line must be an object' using errcode = '22023';
  end if;
  begin
    v_i := (p_line ->> 'i')::int;
  exception when others then
    raise exception 'i must be a line number' using errcode = '22023';
  end;
  if v_i is null or v_i < 1 then
    raise exception 'i must be a line number' using errcode = '22023';
  end if;
  -- Only the ISO form: '03/12/2026' would be read as whichever of March or
  -- December the server's DateStyle says.
  if coalesce(p_line ->> 'date', '') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'dates must be YYYY-MM-DD' using errcode = '22023';
  end if;
  begin
    v_date := (p_line ->> 'date')::date;
  exception when others then
    raise exception 'dates must be YYYY-MM-DD' using errcode = '22023';
  end;
  if p_today is null or v_date < p_today - 731 or v_date > p_today + 731 then
    raise exception 'date must be within two years of today' using errcode = '22023';
  end if;
  v_description := btrim(coalesce(p_line ->> 'description', ''));
  if char_length(v_description) < 1 or char_length(v_description) > 200 then
    raise exception 'description must have 1 to 200 characters' using errcode = '22023';
  end if;
  begin
    v_amount := round((p_line ->> 'amount')::numeric, 2);
  exception when others then
    raise exception 'amount must be a number' using errcode = '22023';
  end;
  if v_amount is null or v_amount <= 0 or v_amount > 1000000 then
    raise exception 'amount must be above 0 and at most 1000000' using errcode = '22023';
  end if;
  return jsonb_build_object('i', v_i, 'date', v_date, 'description', v_description, 'amount', v_amount);
end;
$$;

-- The existing row a line duplicates, or null: same date, same amount, same
-- folded description. p_exclude holds rows already answering for an earlier
-- line of the same batch, so one existing row matches one line: a file with
-- two identical coffees, against a household that recorded one, flags one.
create or replace function casa.brain_import_match(
  p_kind text, p_date date, p_amount numeric, p_description text, p_exclude uuid[]
)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select case
    when p_kind = 'expense' then (
      select jsonb_build_object('id', e.id, 'date', e.date, 'description', e.description, 'amount', e.amount)
      from casa.expenses e
      where e.date = p_date and e.amount = p_amount
        and casa.brain_fold(btrim(e.description)) = casa.brain_fold(btrim(p_description))
        and e.id <> all (coalesce(p_exclude, '{}'::uuid[]))
      order by e.created_at, e.id
      limit 1)
    when p_kind = 'income' then (
      select jsonb_build_object('id', i.id, 'date', i.date, 'description', i.description, 'amount', i.amount)
      from casa.incomes i
      where i.date = p_date and i.amount = p_amount
        and casa.brain_fold(btrim(i.description)) = casa.brain_fold(btrim(p_description))
        and i.id <> all (coalesce(p_exclude, '{}'::uuid[]))
      order by i.created_at, i.id
      limit 1)
  end
$$;

-- What a batch would be, before anything is written.
--
-- p_request { kind: expense|income, today, sha256,
--             lines: [{ i, date, description, amount, category }] }   1 to 5000
--   category is the file's own, or empty.
--
-- Returns, every figure computed here:
--   lines[]    { i, amount, category, basis, suggestion, duplicate }
--     category   the household's spelling of the file's category (basis
--                'file'); for a line with no category in the file, the one its
--                history suggests (basis 'exact' same description, 'merchant'
--                same merchant, 'word' same first word); null when the file
--                names a category the household does not use (basis
--                'unknown_file', the history's guess in `suggestion`) or when
--                nothing suggests one
--     duplicate  the existing row it repeats (date, description, amount) or null
--   summary    what the batch writes as proposed, duplicates and lines with no
--              category left out: { lines, count, total, duplicates {count,
--              total}, uncategorized, by_category [{category, count, total}] }
--   already    { at } when a batch of this same file was written and not undone
--   vocabulary { categories, origins, accounts }, most used first
create or replace function casa.brain_import_preview(p_request jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_kind text := p_request ->> 'kind';
  v_lines jsonb := p_request -> 'lines';
  v_today date;
  v_resolved jsonb;
  v_entry jsonb;
  v_line jsonb;
  v_i int;
  v_seen int[] := '{}';
  v_claimed uuid[] := '{}';
  v_match jsonb;
  v_pick jsonb;
  v_category text;
  v_basis text;
  v_suggestion text;
  v_out jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if casa.get_user_household_id(auth.uid()) is null then
    raise exception 'no household' using errcode = '42501';
  end if;
  if p_request is null or jsonb_typeof(p_request) <> 'object' then
    raise exception 'request is required' using errcode = '22023';
  end if;
  if v_kind is null or v_kind not in ('expense', 'income') then
    raise exception 'kind must be expense or income' using errcode = '22023';
  end if;
  if coalesce(p_request ->> 'today', '') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'dates must be YYYY-MM-DD' using errcode = '22023';
  end if;
  v_today := (p_request ->> 'today')::date;
  if jsonb_typeof(v_lines) is distinct from 'array'
     or jsonb_array_length(v_lines) not between 1 and 5000 then
    raise exception 'lines must be a list of 1 to 5000' using errcode = '22023';
  end if;

  -- The category each line would take, in one read of the household's history.
  -- Within a rank: most rows, then the most recent, then the name.
  with l as (
    select (e ->> 'i')::int as i,
           casa.brain_fold(btrim(e ->> 'description')) as d,
           casa.brain_merchant_key(e ->> 'description') as m,
           nullif(casa.brain_fold(btrim(coalesce(e ->> 'category', ''))), '') as fc
    from jsonb_array_elements(v_lines) e
    where jsonb_typeof(e) = 'object' and (e ->> 'i') ~ '^\d{1,6}$'
  ),
  h as (
    select casa.brain_fold(btrim(x.description)) as d, casa.brain_merchant_key(x.description) as m,
           x.category, count(*) as n, max(x.date) as last
    from casa.expenses x
    where v_kind = 'expense'
    group by 1, 2, 3
    union all
    select casa.brain_fold(btrim(x.description)), casa.brain_merchant_key(x.description),
           x.category, count(*), max(x.date)
    from casa.incomes x
    where v_kind = 'income'
    group by 1, 2, 3
  ),
  k as (
    select casa.brain_fold(h.category) as f, h.category, sum(h.n) as n, max(h.last) as last
    from h group by 1, 2
  ),
  c as (
    select l.i, k.category, 0 as r, 'file' as basis, k.n, k.last
    from l join k on k.f = l.fc
    union all
    select l.i, h.category, 1, 'exact', sum(h.n), max(h.last)
    from l join h on h.d = l.d
    group by 1, 2
    union all
    select l.i, h.category, 2, 'merchant', sum(h.n), max(h.last)
    from l join h on l.m <> '' and h.m = l.m
    group by 1, 2
    union all
    select l.i, h.category, 3, 'word', sum(h.n), max(h.last)
    from l join h on char_length(split_part(l.m, ' ', 1)) >= 4
                 and split_part(h.m, ' ', 1) = split_part(l.m, ' ', 1)
    group by 1, 2
  )
  select coalesce(jsonb_object_agg(s.i::text, jsonb_build_object('category', s.category, 'basis', s.basis)), '{}'::jsonb)
    into v_resolved
  from (select distinct on (c.i) c.* from c order by c.i, c.r, c.n desc, c.last desc nulls last, c.category) s;

  -- Line by line in file order: the check, and the duplicate, one row each.
  for v_entry in
    select e from jsonb_array_elements(v_lines) e
    order by case when (e ->> 'i') ~ '^\d{1,6}$' then (e ->> 'i')::int end nulls first
  loop
    v_line := casa.brain_import_check_line(v_entry, v_today);
    v_i := (v_line ->> 'i')::int;
    if v_i = any (v_seen) then
      raise exception 'line numbers must be unique' using errcode = '22023';
    end if;
    v_seen := v_seen || v_i;

    v_match := casa.brain_import_match(v_kind, (v_line ->> 'date')::date, (v_line ->> 'amount')::numeric,
                                       v_line ->> 'description', v_claimed);
    if v_match is not null then
      v_claimed := v_claimed || (v_match ->> 'id')::uuid;
    end if;

    v_pick := v_resolved -> v_i::text;
    v_category := v_pick ->> 'category';
    v_basis := v_pick ->> 'basis';
    v_suggestion := null;
    -- The owner named a category the household does not use: his word is not
    -- replaced by a guess. The line waits for his choice, the guess beside it.
    if nullif(btrim(coalesce(v_entry ->> 'category', '')), '') is not null and v_basis is distinct from 'file' then
      v_suggestion := v_category;
      v_category := null;
      v_basis := 'unknown_file';
    end if;

    v_out := v_out || jsonb_build_object(
      'i', v_i,
      'amount', (v_line ->> 'amount')::numeric,
      'category', v_category,
      'basis', v_basis,
      'suggestion', v_suggestion,
      'duplicate', v_match - 'id'
    );
  end loop;

  return jsonb_build_object(
    'lines', v_out,
    'summary', (
      select jsonb_build_object(
        'lines', count(*),
        'count', count(*) filter (where o -> 'duplicate' = 'null'::jsonb and o ->> 'category' is not null),
        'total', coalesce(sum((o ->> 'amount')::numeric)
                   filter (where o -> 'duplicate' = 'null'::jsonb and o ->> 'category' is not null), 0),
        'duplicates', jsonb_build_object(
          'count', count(*) filter (where o -> 'duplicate' <> 'null'::jsonb),
          'total', coalesce(sum((o ->> 'amount')::numeric) filter (where o -> 'duplicate' <> 'null'::jsonb), 0)),
        'uncategorized', count(*) filter (where o -> 'duplicate' = 'null'::jsonb and o ->> 'category' is null),
        'by_category', coalesce((
          select jsonb_agg(jsonb_build_object('category', g.category, 'count', g.n, 'total', g.t)
                           order by g.t desc, g.category)
          from (
            select o2 ->> 'category' as category, count(*) as n, sum((o2 ->> 'amount')::numeric) as t
            from jsonb_array_elements(v_out) o2
            where o2 -> 'duplicate' = 'null'::jsonb and o2 ->> 'category' is not null
            group by 1
          ) g), '[]'::jsonb)
      )
      from jsonb_array_elements(v_out) o
    ),
    'already', (
      select jsonb_build_object('at', w.created_at)
      from casa.brain_writes w
      where w.kind = 'import_batch'
        and w.request #>> '{file,sha256}' = p_request ->> 'sha256'
        and not exists (select 1 from casa.brain_write_undos u where u.request_id = w.request_id)
      order by w.created_at desc
      limit 1
    ),
    'vocabulary', jsonb_build_object(
      'categories', coalesce((
        select jsonb_agg(x.category order by x.n desc, x.category)
        from (
          select e.category, count(*) as n from casa.expenses e where v_kind = 'expense' group by 1
          union all
          select i.category, count(*) from casa.incomes i where v_kind = 'income' group by 1
          order by 2 desc, 1
          limit 80
        ) x), '[]'::jsonb),
      'origins', coalesce((
        select jsonb_agg(x.origin order by x.n desc, x.origin)
        from (
          select e.origin, count(*) as n from casa.expenses e
          where v_kind = 'expense' and btrim(coalesce(e.origin, '')) <> ''
          group by 1 order by 2 desc, 1 limit 20
        ) x), '[]'::jsonb),
      'accounts', coalesce((
        select jsonb_agg(x.account order by x.n desc, x.account)
        from (
          select i.account, count(*) as n from casa.incomes i
          where v_kind = 'income' and btrim(coalesce(i.account, '')) <> ''
          group by 1 order by 2 desc, 1 limit 20
        ) x), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function casa.brain_merchant_key(text) from public, anon;
revoke all on function casa.brain_import_check_line(jsonb, date) from public, anon;
revoke all on function casa.brain_import_match(text, date, numeric, text, uuid[]) from public, anon;
revoke all on function casa.brain_import_preview(jsonb) from public, anon;
grant execute on function casa.brain_merchant_key(text) to authenticated, service_role;
grant execute on function casa.brain_import_check_line(jsonb, date) to authenticated, service_role;
grant execute on function casa.brain_import_match(text, date, numeric, text, uuid[]) to authenticated, service_role;
grant execute on function casa.brain_import_preview(jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
