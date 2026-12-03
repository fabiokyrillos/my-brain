-- The household summary My Brain shows on its Hoje page (ADR-198).
--
-- Applied as plain SQL to the shared Supabase project (see AGENTS.md); idempotent.
-- Same contract as brain_queries.sql: every figure is computed here, the caller's
-- own session and the casa RLS policies decide what is visible (SECURITY
-- INVOKER), and there is no dynamic SQL.
--
-- p_today is the owner's local date. The month runs from its first day to
-- p_today inclusive: an instalment dated later in the month is not spent yet.
create or replace function casa.brain_home_summary(p_today date default current_date)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_today date := coalesce(p_today, current_date);
  v_month_start date := date_trunc('month', v_today)::date;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if casa.get_user_household_id(auth.uid()) is null then
    return jsonb_build_object('has_household', false);
  end if;

  return jsonb_build_object(
    'has_household', true,
    'today', v_today,
    'month_start', v_month_start,
    'expense_total', (
      select coalesce(sum(e.amount), 0) from casa.expenses e
      where e.date between v_month_start and v_today
    ),
    'expense_count', (
      select count(*) from casa.expenses e
      where e.date between v_month_start and v_today
    ),
    'income_total', (
      select coalesce(sum(i.amount), 0) from casa.incomes i
      where i.date between v_month_start and v_today
    ),
    'chores_overdue_count', (
      select count(*) from casa.organization o where o.next_due_date < v_today
    ),
    'chores_overdue', coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'days_overdue', x.days_overdue) order by x.days_overdue desc, x.title)
      from (
        select o.title, (v_today - o.next_due_date) as days_overdue
        from casa.organization o
        where o.next_due_date < v_today
        order by o.next_due_date asc, o.title
        limit 3
      ) x
    ), '[]'::jsonb),
    'chores_due_today', (
      select count(*) from casa.organization o where o.next_due_date = v_today
    ),
    'shopping_open_count', (
      select count(*)
      from casa.shopping_list_items i
      join casa.shopping_lists l on l.id = i.list_id
      where l.status = 'active' and i.is_checked = false
    ),
    'next_trip', (
      select jsonb_build_object(
        'name', d.name,
        'start_date', v.start_date,
        'end_date', v.end_date,
        'days_until', v.start_date - v_today
      )
      from casa.destination_visits v
      join casa.destinations d on d.id = v.destination_id
      where v.start_date >= v_today
      order by v.start_date asc, d.name
      limit 1
    )
  );
end;
$$;

revoke all on function casa.brain_home_summary(date) from public, anon;
grant execute on function casa.brain_home_summary(date) to authenticated, service_role;

notify pgrst, 'reload schema';
