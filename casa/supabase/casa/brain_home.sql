-- The household summary My Brain shows on its Hoje page (ADR-198).
--
-- Applied as plain SQL to the shared Supabase project (see AGENTS.md); idempotent.
-- Same contract as brain_queries.sql: every figure is computed here, the caller's
-- own session and the casa RLS policies decide what is visible (SECURITY
-- INVOKER), and there is no dynamic SQL.
--
-- p_today is the owner's local date. The month runs from its first day to
-- p_today inclusive: an instalment dated later in the month is not spent yet.
--
-- Notices (ADR-200), each a short list with its full count beside it:
--   dates_upcoming  important dates in the next 14 days; a recurring one is
--                   read at its next anniversary.
--   budgets_tight   this month's budgets at 80% or more, by spending to date.
--   plans_ending    instalment plans whose last instalment falls in this
--                   month. A plan is a description with three or more rows of
--                   one same amount, at least two of them entered more than 25
--                   days ahead of their date: that is how a plan is typed in,
--                   and how a monthly bill is not. It is a remark that a plan
--                   ends, never a reminder to pay: instalments are card
--                   charges, and the card is paid whole.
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
  v_month_end date := (date_trunc('month', v_today) + interval '1 month - 1 day')::date;
  v_dates jsonb;
  v_dates_count int;
  v_budgets jsonb;
  v_budgets_count int;
  v_plans jsonb;
  v_plans_count int;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  if casa.get_user_household_id(auth.uid()) is null then
    return jsonb_build_object('has_household', false);
  end if;

  with occurrence as (
    select d.title, d.category,
      case
        when not coalesce(d.is_recurring, false) then d.event_date
        when (d.event_date + make_interval(years => extract(year from v_today)::int - extract(year from d.event_date)::int))::date >= v_today
          then (d.event_date + make_interval(years => extract(year from v_today)::int - extract(year from d.event_date)::int))::date
        else (d.event_date + make_interval(years => extract(year from v_today)::int - extract(year from d.event_date)::int + 1))::date
      end as next_date
    from casa.important_dates d
  ), near as (
    select o.title, o.category, o.next_date, (o.next_date - v_today) as days_until,
           row_number() over (order by o.next_date, o.title) as ord
    from occurrence o
    where o.next_date between v_today and v_today + 14
  )
  select coalesce(jsonb_agg(jsonb_build_object('title', n.title, 'category', n.category, 'date', n.next_date, 'days_until', n.days_until) order by n.ord) filter (where n.ord <= 3), '[]'::jsonb),
         count(*)
  into v_dates, v_dates_count
  from near n;

  with tight as (
    select b.category, b.amount as budget, s.spent, round(s.spent / b.amount * 100)::int as percent
    from casa.budgets b
    cross join lateral (
      select coalesce(round(sum(e.amount), 2), 0) as spent
      from casa.expenses e
      where e.date between v_month_start and v_today
        and lower(btrim(e.category)) = lower(btrim(b.category))
    ) s
    where b.month = v_month_start and b.amount > 0 and s.spent >= b.amount * 0.8
  ), ranked as (
    select t.*, row_number() over (order by t.percent desc, t.category) as ord from tight t
  )
  select coalesce(jsonb_agg(jsonb_build_object('category', r.category, 'budget', r.budget, 'spent', r.spent, 'percent', r.percent) order by r.ord) filter (where r.ord <= 3), '[]'::jsonb),
         count(*)
  into v_budgets, v_budgets_count
  from ranked r;

  with plan as (
    select e.description, count(*) as installments, min(e.amount) as installment_amount,
           round(sum(e.amount), 2) as total, max(e.date) as last_date
    from casa.expenses e
    group by e.description
    having count(*) >= 3
       and min(e.amount) = max(e.amount)
       and count(*) filter (where e.created_at::date < e.date - 25) >= 2
       and max(e.date) between v_month_start and v_month_end
  ), ranked as (
    select p.*, row_number() over (order by p.total desc, p.description) as ord from plan p
  )
  select coalesce(jsonb_agg(jsonb_build_object('description', r.description, 'installments', r.installments, 'installment_amount', r.installment_amount, 'total', r.total, 'last_date', r.last_date) order by r.ord) filter (where r.ord <= 3), '[]'::jsonb),
         count(*)
  into v_plans, v_plans_count
  from ranked r;

  return jsonb_build_object(
    'has_household', true,
    'dates_upcoming', v_dates,
    'dates_upcoming_count', v_dates_count,
    'budgets_tight', v_budgets,
    'budgets_tight_count', v_budgets_count,
    'plans_ending', v_plans,
    'plans_ending_count', v_plans_count,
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
