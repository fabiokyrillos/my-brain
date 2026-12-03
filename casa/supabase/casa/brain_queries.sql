-- Read-only query functions that let My Brain's chat answer from Casa Amor data.
--
-- Applied as plain SQL to the shared Supabase project (see AGENTS.md); idempotent.
--
-- Contract (consumed by my-brain `src/features/chat/household-*.ts`):
--   * The model never writes SQL. It fills a small JSON request; these functions
--     validate it and run fixed, parameterised statements.
--   * Every sum, count and average is computed here, never by the model.
--   * SECURITY INVOKER: the caller's own session and the casa RLS policies decide
--     what is visible. A user with no household gets empty results.
--   * No dynamic SQL. LIKE wildcards in search terms are escaped.

create or replace function casa.brain_fold(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(
    lower(coalesce(p_text, '')),
    'áàâãäéèêëíìîïóòôõöúùûüçñ',
    'aaaaaeeeeiiiiooooouuuucn'
  )
$$;

-- The vocabulary the planner may choose from: real categories and chore titles.
create or replace function casa.brain_vocabulary()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select jsonb_build_object(
    'has_household', casa.get_user_household_id(auth.uid()) is not null,
    'expense_categories', coalesce((
      select jsonb_agg(c order by c)
      from (select distinct category as c from casa.expenses where coalesce(category, '') <> '') x
    ), '[]'::jsonb),
    'income_categories', coalesce((
      select jsonb_agg(c order by c)
      from (select distinct category as c from casa.incomes where coalesce(category, '') <> '') x
    ), '[]'::jsonb),
    'chores', coalesce((
      select jsonb_agg(t order by t)
      from (select distinct title as t from casa.organization where coalesce(title, '') <> '') x
    ), '[]'::jsonb)
  )
$$;

-- Expenses or incomes: totals, groups, recent rows and (optionally) the
-- paid/remaining split of entries that still have future-dated rows.
--
-- p_request:
--   kind            'expense' | 'income'                      (required)
--   terms           text[]   matched in the description, OR'd  (max 8)
--   categories      text[]   exact category names, OR'd       (max 12)
--   since, until    'YYYY-MM-DD' | null
--   today           'YYYY-MM-DD' the owner's local date        (default current_date)
--   include_future  boolean  count rows dated after today      (default false)
--   group_by        'none' | 'category' | 'month' | 'description'
--   want_schedule   boolean  return the paid/remaining split   (default false)
create or replace function casa.brain_query_finances(p_request jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_kind text := p_request ->> 'kind';
  v_group text := coalesce(p_request ->> 'group_by', 'none');
  v_today date := coalesce((p_request ->> 'today')::date, current_date);
  v_since date := (p_request ->> 'since')::date;
  v_until date := (p_request ->> 'until')::date;
  v_future boolean := coalesce((p_request ->> 'include_future')::boolean, false);
  v_schedule boolean := coalesce((p_request ->> 'want_schedule')::boolean, false);
  v_terms text[];
  v_categories text[];
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if v_kind is null or v_kind not in ('expense', 'income') then
    raise exception 'kind must be expense or income' using errcode = '22023';
  end if;
  if v_group not in ('none', 'category', 'month', 'description') then
    raise exception 'unsupported group_by' using errcode = '22023';
  end if;
  if jsonb_typeof(coalesce(p_request -> 'terms', '[]'::jsonb)) <> 'array'
     or jsonb_typeof(coalesce(p_request -> 'categories', '[]'::jsonb)) <> 'array' then
    raise exception 'terms and categories must be arrays' using errcode = '22023';
  end if;

  select coalesce(array_agg(pattern), '{}') into v_terms
  from (
    select '%' || replace(replace(replace(casa.brain_fold(btrim(t)), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
    from jsonb_array_elements_text(coalesce(p_request -> 'terms', '[]'::jsonb)) as t
    where length(btrim(t)) between 2 and 60
    limit 8
  ) s;

  select coalesce(array_agg(casa.brain_fold(btrim(c))), '{}') into v_categories
  from (
    select c
    from jsonb_array_elements_text(coalesce(p_request -> 'categories', '[]'::jsonb)) as c
    where length(btrim(c)) between 1 and 80
    limit 12
  ) s;

  if not v_future then
    v_until := least(coalesce(v_until, v_today), v_today);
  end if;

  with base as (
    select e.date, e.description, e.category, e.origin, e.amount,
           casa.brain_fold(e.description) as match_text
    from casa.expenses e
    where v_kind = 'expense'
    union all
    select i.date, i.description, i.category, i.account as origin, i.amount,
           casa.brain_fold(concat_ws(' ', i.description, i.provider)) as match_text
    from casa.incomes i
    where v_kind = 'income'
  ),
  matched as (
    select b.*
    from base b
    where (cardinality(v_terms) = 0 or b.match_text like any (v_terms))
      and (cardinality(v_categories) = 0 or casa.brain_fold(b.category) = any (v_categories))
  ),
  windowed as (
    select m.*
    from matched m
    where (v_since is null or m.date >= v_since)
      and (v_until is null or m.date <= v_until)
  ),
  grouped as (
    select
      case v_group
        when 'category' then w.category
        when 'month' then to_char(w.date, 'YYYY-MM')
        when 'description' then w.description
      end as key,
      round(sum(w.amount), 2) as total,
      count(*) as n
    from windowed w
    where v_group <> 'none'
    group by 1
  ),
  schedule as (
    select
      m.description,
      count(*) filter (where m.date <= v_today) as paid_count,
      coalesce(round(sum(m.amount) filter (where m.date <= v_today), 2), 0) as paid_total,
      count(*) filter (where m.date > v_today) as remaining_count,
      coalesce(round(sum(m.amount) filter (where m.date > v_today), 2), 0) as remaining_total,
      case when min(m.amount) = max(m.amount) then min(m.amount) end as installment_amount,
      min(m.date) as first_date,
      min(m.date) filter (where m.date > v_today) as next_date,
      max(m.date) as last_date
    from matched m
    where v_schedule
    group by m.description
    having count(*) filter (where m.date > v_today) > 0
  )
  select jsonb_build_object(
    'kind', v_kind,
    'period', jsonb_build_object('since', v_since, 'until', v_until, 'today', v_today, 'include_future', v_future),
    'count', (select count(*) from windowed),
    'total', (select coalesce(round(sum(amount), 2), 0) from windowed),
    'average', (select round(avg(amount), 2) from windowed),
    'first_date', (select min(date) from windowed),
    'last_date', (select max(date) from windowed),
    'group_by', v_group,
    'groups', coalesce((
      select jsonb_agg(jsonb_build_object('key', g.key, 'total', g.total, 'count', g.n) order by g.ord)
      from (
        select key, total, n,
               row_number() over (order by case when v_group = 'month' then key end, total desc, key) as ord
        from grouped
      ) g
      where g.ord <= 24
    ), '[]'::jsonb),
    'groups_total', (select count(*) from grouped),
    'recent', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', r.date, 'description', r.description, 'category', r.category,
        'origin', r.origin, 'amount', r.amount) order by r.date desc, r.amount desc)
      from (select * from windowed order by date desc, amount desc limit 10) r
    ), '[]'::jsonb),
    'largest', coalesce((
      select jsonb_agg(jsonb_build_object(
        'date', r.date, 'description', r.description, 'category', r.category,
        'origin', r.origin, 'amount', r.amount) order by r.amount desc, r.date desc)
      from (select * from windowed order by amount desc, date desc limit 5) r
    ), '[]'::jsonb),
    'schedule', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.remaining_total desc, s.description)
      from (select * from schedule order by remaining_total desc, description limit 10) s
    ), '[]'::jsonb),
    'schedule_total', (select count(*) from schedule)
  ) into v_result;

  return v_result;
end;
$$;

-- House chores (the "Organização" section): schedule and who did each one last.
--
-- p_request:
--   titles  text[]  exact chore titles from brain_vocabulary(); empty = all
--   today   'YYYY-MM-DD' the owner's local date (default current_date)
create or replace function casa.brain_query_chores(p_request jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_today date := coalesce((p_request ->> 'today')::date, current_date);
  v_titles text[];
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if jsonb_typeof(coalesce(p_request -> 'titles', '[]'::jsonb)) <> 'array' then
    raise exception 'titles must be an array' using errcode = '22023';
  end if;

  select coalesce(array_agg(casa.brain_fold(btrim(t))), '{}') into v_titles
  from (
    select t
    from jsonb_array_elements_text(coalesce(p_request -> 'titles', '[]'::jsonb)) as t
    where length(btrim(t)) between 1 and 120
    limit 12
  ) s;

  select jsonb_build_object(
    'today', v_today,
    'chores', coalesce(jsonb_agg(c.item order by c.title), '[]'::jsonb)
  ) into v_result
  from (
    select o.title, jsonb_build_object(
      'title', o.title,
      'frequency_days', o.frequency_days,
      'next_due_date', o.next_due_date,
      'days_overdue', greatest(v_today - o.next_due_date, 0),
      'completions', (select count(*) from casa.organization_records r where r.organization_id = o.id),
      'recent', coalesce((
        select jsonb_agg(jsonb_build_object(
          'date', x.completed_date, 'by', x.completed_by, 'notes', x.notes)
          order by x.completed_date desc, x.created_at desc)
        from (
          select r.completed_date, r.completed_by, r.notes, r.created_at
          from casa.organization_records r
          where r.organization_id = o.id
          order by r.completed_date desc, r.created_at desc
          limit 5
        ) x
      ), '[]'::jsonb)
    ) as item
    from casa.organization o
    where cardinality(v_titles) = 0 or casa.brain_fold(o.title) = any (v_titles)
    order by o.title
    limit 12
  ) c;

  return v_result;
end;
$$;

revoke all on function casa.brain_fold(text) from public, anon;
revoke all on function casa.brain_vocabulary() from public, anon;
revoke all on function casa.brain_query_finances(jsonb) from public, anon;
revoke all on function casa.brain_query_chores(jsonb) from public, anon;
grant execute on function casa.brain_fold(text) to authenticated, service_role;
grant execute on function casa.brain_vocabulary() to authenticated, service_role;
grant execute on function casa.brain_query_finances(jsonb) to authenticated, service_role;
grant execute on function casa.brain_query_chores(jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
