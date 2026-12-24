-- Miles and points are bought for travel in general: they only count towards a
-- trip when linked by hand, never because the purchase date falls inside it.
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
           coalesce(bool_or(lower(sc.name) = 'milhas e pontos'), false) as points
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
         case when p.linked is not null then 'linked' when d.trip_id is not null then 'dates' end
  from p
  left join lateral (
    select r.trip_id from r
    where p.linked is null and p.travel and not p.points
      and p.first_on between r.starts_on and r.ends_on
    order by r.starts_on, r.trip_id limit 1
  ) d on true
  where p.travel or p.linked is not null
  order by p.first_on desc, p.description
$function$;
