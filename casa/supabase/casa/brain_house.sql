-- The rest of the household, for Conversar (ADR-201): what is left to buy,
-- trips, important dates, recurring costs, the meal plan and the open notes.
--
-- Applied as plain SQL to the shared Supabase project; idempotent. Same
-- contract as brain_queries.sql: fixed statements, every count computed here,
-- SECURITY INVOKER under Casa's RLS, no dynamic SQL. It reads and never writes.
--
-- p_request:
--   topics  text[]  any of: shopping, trips, dates, recurring, meals, notes,
--                   tips, checklist. Only the topics asked for are read.
--   terms   text[]  for tips: words a destination or a tip title must contain
--                   (any of them). Empty = every tip.
--   today   'YYYY-MM-DD' the owner's local date (default current_date)
create or replace function casa.brain_query_house(p_request jsonb)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_today date;
  v_topics text[];
  v_terms text[];
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if coalesce(p_request ->> 'today', '') <> '' and (p_request ->> 'today') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'today must be YYYY-MM-DD' using errcode = '22023';
  end if;
  v_today := coalesce((p_request ->> 'today')::date, current_date);
  if jsonb_typeof(coalesce(p_request -> 'topics', '[]'::jsonb)) <> 'array' then
    raise exception 'topics must be an array' using errcode = '22023';
  end if;
  select coalesce(array_agg(distinct t), '{}') into v_topics
  from jsonb_array_elements_text(coalesce(p_request -> 'topics', '[]'::jsonb)) as t
  where t in ('shopping', 'trips', 'dates', 'recurring', 'meals', 'notes', 'tips', 'checklist');
  if jsonb_typeof(coalesce(p_request -> 'terms', '[]'::jsonb)) <> 'array' then
    raise exception 'terms must be an array' using errcode = '22023';
  end if;
  select coalesce(array_agg(casa.brain_fold(btrim(t))), '{}') into v_terms
  from (
    select t from jsonb_array_elements_text(coalesce(p_request -> 'terms', '[]'::jsonb)) as t
    where length(btrim(t)) between 2 and 60
    limit 6
  ) s;

  if casa.get_user_household_id(auth.uid()) is null then
    return jsonb_build_object('has_household', false);
  end if;

  v_result := jsonb_build_object('has_household', true, 'today', v_today, 'topics', to_jsonb(v_topics));

  if 'shopping' = any (v_topics) then
    v_result := v_result || jsonb_build_object('shopping', (
      select jsonb_build_object(
        'open_count', count(*),
        'estimated_total', coalesce(round(sum(x.estimated_price), 2), 0),
        'priced_count', count(x.estimated_price),
        'items', coalesce(jsonb_agg(jsonb_build_object(
          'name', x.name, 'quantity', x.quantity, 'category', x.category, 'list', x.list_name,
          'estimated_price', x.estimated_price) order by x.ord) filter (where x.ord <= 40), '[]'::jsonb)
      )
      from (
        select i.name, i.quantity, i.category, i.estimated_price, l.name as list_name,
               row_number() over (order by l.created_at desc, i.created_at, i.name) as ord
        from casa.shopping_list_items i
        join casa.shopping_lists l on l.id = i.list_id
        where l.status = 'active' and i.is_checked = false
      ) x
    ));
  end if;

  if 'trips' = any (v_topics) then
    v_result := v_result || jsonb_build_object('trips', jsonb_build_object(
      'upcoming', coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', x.name, 'start_date', x.start_date, 'end_date', x.end_date,
          'days_until', greatest(x.start_date - v_today, 0), 'in_progress', x.start_date <= v_today,
          'checklist_total', x.checklist_total, 'checklist_open', x.checklist_open) order by x.start_date, x.name)
        from (
          select d.name, v.start_date, v.end_date,
                 (select count(*) from casa.trip_checklist_items c where c.visit_id = v.id) as checklist_total,
                 (select count(*) from casa.trip_checklist_items c where c.visit_id = v.id and not coalesce(c.is_checked, false)) as checklist_open
          from casa.destination_visits v
          join casa.destinations d on d.id = v.destination_id
          where coalesce(v.end_date, v.start_date) >= v_today
          order by v.start_date, d.name
          limit 5
        ) x
      ), '[]'::jsonb),
      'past', coalesce((
        select jsonb_agg(jsonb_build_object('name', x.name, 'start_date', x.start_date, 'end_date', x.end_date) order by x.start_date desc, x.name)
        from (
          select d.name, v.start_date, v.end_date
          from casa.destination_visits v
          join casa.destinations d on d.id = v.destination_id
          where coalesce(v.end_date, v.start_date) < v_today
          order by v.start_date desc, d.name
          limit 5
        ) x
      ), '[]'::jsonb),
      'past_count', (select count(*) from casa.destination_visits v where coalesce(v.end_date, v.start_date) < v_today),
      'destinations', coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', x.name, 'tips', x.tips, 'tips_want_to_go', x.want, 'tips_must_see', x.must) order by x.name)
        from (
          select d.name,
                 (select count(*) from casa.tips t where t.destination_id = d.id) as tips,
                 (select count(*) from casa.tips t where t.destination_id = d.id and t.status = 'want_to_go') as want,
                 (select count(*) from casa.tips t where t.destination_id = d.id and coalesce(t.is_must_see, false)) as must
          from casa.destinations d
          order by d.name
          limit 20
        ) x
      ), '[]'::jsonb)
    ));
  end if;

  if 'dates' = any (v_topics) then
    v_result := v_result || jsonb_build_object('dates', (
      select jsonb_build_object(
        'count', count(*),
        'items', coalesce(jsonb_agg(jsonb_build_object(
          'title', x.title, 'category', x.category, 'recurring', x.recurring,
          'original_date', x.event_date, 'next_date', x.next_date,
          'days_until', x.next_date - v_today) order by x.ord) filter (where x.ord <= 30), '[]'::jsonb)
      )
      from (
        select o.*, row_number() over (order by (o.next_date < v_today), o.next_date, o.title) as ord
        from (
          select d.title, d.category, d.event_date, coalesce(d.is_recurring, false) as recurring,
            case
              when not coalesce(d.is_recurring, false) then d.event_date
              when (d.event_date + make_interval(years => extract(year from v_today)::int - extract(year from d.event_date)::int))::date >= v_today
                then (d.event_date + make_interval(years => extract(year from v_today)::int - extract(year from d.event_date)::int))::date
              else (d.event_date + make_interval(years => extract(year from v_today)::int - extract(year from d.event_date)::int + 1))::date
            end as next_date
          from casa.important_dates d
        ) o
      ) x
    ));
  end if;

  if 'recurring' = any (v_topics) then
    v_result := v_result || jsonb_build_object('recurring', (
      select jsonb_build_object(
        'active_count', count(*),
        'fixed_count', count(*) filter (where x.cost_type = 'fixed'),
        'variable_count', count(*) filter (where x.cost_type = 'variable'),
        'credit_card_count', count(*) filter (where x.credit_card),
        'items', coalesce(jsonb_agg(jsonb_build_object(
          'name', x.expense_name, 'category', x.expense_category, 'due_day', x.due_day,
          'cost_type', x.cost_type, 'credit_card', x.credit_card) order by x.ord) filter (where x.ord <= 40), '[]'::jsonb)
      )
      from (
        select r.expense_name, r.expense_category, r.due_day, r.cost_type, coalesce(r.is_credit_card, false) as credit_card,
               row_number() over (order by r.due_day nulls last, r.expense_name) as ord
        from casa.recurring_costs r
        where coalesce(r.is_active, true)
      ) x
    ));
  end if;

  if 'meals' = any (v_topics) then
    v_result := v_result || jsonb_build_object('meals', jsonb_build_object(
      'since', v_today,
      'until', v_today + 7,
      'items', coalesce((
        select jsonb_agg(jsonb_build_object('date', x.date, 'meal_type', x.meal_type, 'description', x.description) order by x.date, x.meal_type)
        from (
          select m.date, m.meal_type, m.description
          from casa.meal_plans m
          where m.date between v_today and v_today + 7
          order by m.date, m.meal_type
          limit 40
        ) x
      ), '[]'::jsonb)
    ));
  end if;

  if 'notes' = any (v_topics) then
    v_result := v_result || jsonb_build_object('notes', (
      select jsonb_build_object(
        'open_count', count(*),
        'items', coalesce(jsonb_agg(jsonb_build_object('content', left(x.content, 300), 'created', x.created_at::date) order by x.ord) filter (where x.ord <= 15), '[]'::jsonb)
      )
      from (
        select n.content, n.created_at, row_number() over (order by n.created_at desc) as ord
        from casa.shared_notes n
        where not coalesce(n.is_done, false)
      ) x
    ));
  end if;

  -- Travel tips, by item (ADR-203). Titles and a few facts; the long texts stay in Casa.
  if 'tips' = any (v_topics) then
    v_result := v_result || jsonb_build_object('tips', (
      select jsonb_build_object(
        'count', count(*),
        'want_to_go_count', count(*) filter (where x.status = 'want_to_go'),
        'items', coalesce(jsonb_agg(jsonb_build_object(
          'title', left(x.title, 160), 'destination', x.destination, 'status', x.status,
          'must_see', x.must_see, 'priority', x.priority, 'cost', left(x.cost, 60)) order by x.ord) filter (where x.ord <= 25), '[]'::jsonb)
      )
      from (
        select t.title, d.name as destination, t.status, coalesce(t.is_must_see, false) as must_see, t.priority, t.cost,
               row_number() over (order by (t.status = 'want_to_go') desc, coalesce(t.is_must_see, false) desc, d.name, t.title) as ord
        from casa.tips t
        join casa.destinations d on d.id = t.destination_id
        where cardinality(v_terms) = 0 or exists (
          select 1 from unnest(v_terms) q
          where position(q in casa.brain_fold(d.name || ' ' || t.title)) > 0
        )
      ) x
    ));
  end if;

  -- The checklist of the trips in progress or ahead: what is still open, by item.
  if 'checklist' = any (v_topics) then
    v_result := v_result || jsonb_build_object('checklist', coalesce((
      select jsonb_agg(jsonb_build_object(
        'trip', x.name, 'start_date', x.start_date,
        'total', (select count(*) from casa.trip_checklist_items c where c.visit_id = x.id),
        'open', (select count(*) from casa.trip_checklist_items c where c.visit_id = x.id and not coalesce(c.is_checked, false)),
        'open_items', coalesce((
          select jsonb_agg(jsonb_build_object('title', left(i.title, 160), 'category', i.category) order by i.category nulls last, i.title)
          from (
            select c.title, c.category from casa.trip_checklist_items c
            where c.visit_id = x.id and not coalesce(c.is_checked, false)
            order by c.category nulls last, c.title
            limit 40
          ) i
        ), '[]'::jsonb)) order by x.start_date, x.name)
      from (
        select v.id, d.name, v.start_date
        from casa.destination_visits v
        join casa.destinations d on d.id = v.destination_id
        where coalesce(v.end_date, v.start_date) >= v_today
        order by v.start_date, d.name
        limit 3
      ) x
    ), '[]'::jsonb));
  end if;

  return v_result;
end;
$$;

revoke all on function casa.brain_query_house(jsonb) from public, anon;
grant execute on function casa.brain_query_house(jsonb) to authenticated, service_role;

notify pgrst, 'reload schema';
