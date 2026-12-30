-- Phase 64: what the household usually says of a name, to fill in a new transaction.
-- Two reads, for who is signed in, under the rules of the rows. Nothing is written, and no row or table changes.

create function public.launch_suggestions(p_kind text, p_text text, p_limit integer default 5)
returns table (name text, uses integer, last_on date, category_id uuid, subcategory_id uuid, payment_method text, bank text, counterparty text)
language sql
stable
set search_path to ''
as $function$
  -- A purchase in instalments is one use; what is still to come is none.
  with said as (
    select public.fold(btrim(t.description)) as k, t.*
    from public.transactions t
    where t.kind = p_kind
      and coalesce(t.installment_number, 1) = 1
      and t.occurred_on <= public.finance_today()
      and length(btrim(coalesce(p_text, ''))) >= 2
      and strpos(public.fold(btrim(t.description)), public.fold(btrim(p_text))) > 0
  ), names as (
    select s.k, count(*)::integer as uses, max(s.occurred_on) as last_on,
           (array_agg(btrim(s.description) order by s.occurred_on desc, s.created_at desc, s.id))[1] as name
    from said s group by s.k
  ), chosen as (
    select n.* from names n
    order by n.k = public.fold(btrim(p_text)) desc,
             strpos(n.k, public.fold(btrim(p_text))) = 1 desc,
             strpos(' ' || n.k, ' ' || public.fold(btrim(p_text))) > 0 desc,
             n.last_on desc, n.uses desc, n.k
    limit least(greatest(coalesce(p_limit, 5), 1), 10)
  ), recent as (
    -- The last ten of each name say what is usual now.
    select r.* from (
      select s.*, row_number() over (partition by s.k order by s.occurred_on desc, s.created_at desc, s.id) as nth
      from said s join chosen c on c.k = s.k
    ) r where r.nth <= 10
  )
  select c.name, c.uses, c.last_on, cat.category_id, cat.subcategory_id, pay.payment_method, pay.bank, who.counterparty
  from chosen c
  left join lateral (
    select r.category_id, r.subcategory_id from recent r
    join public.categories g on g.id = r.category_id and g.is_active and g.kind = p_kind
    where r.k = c.k
    group by r.category_id, r.subcategory_id order by count(*) desc, min(r.nth) limit 1
  ) cat on true
  left join lateral (
    select r.payment_method, r.bank from recent r
    where r.k = c.k and r.payment_method is not null
    group by r.payment_method, r.bank order by count(*) desc, min(r.nth) limit 1
  ) pay on true
  left join lateral (
    select r.counterparty from recent r where r.k = c.k and r.counterparty is not null order by r.nth limit 1
  ) who on true
  order by c.k = public.fold(btrim(p_text)) desc,
           strpos(c.k, public.fold(btrim(p_text))) = 1 desc,
           strpos(' ' || c.k, ' ' || public.fold(btrim(p_text))) > 0 desc,
           c.last_on desc, c.uses desc, c.k;
$function$;

create function public.launch_categories()
returns table (category_id uuid, uses integer)
language sql
stable
set search_path to ''
as $function$
  select t.category_id, count(*)::integer
  from public.transactions t join public.categories c on c.id = t.category_id and c.is_active
  where coalesce(t.installment_number, 1) = 1
    and t.occurred_on > public.finance_today() - 180
    and t.occurred_on <= public.finance_today()
  group by t.category_id
  order by 2 desc, 1;
$function$;

revoke all on function public.launch_suggestions(text, text, integer) from public, anon;
revoke all on function public.launch_categories() from public, anon;
grant execute on function public.launch_suggestions(text, text, integer) to authenticated, service_role;
grant execute on function public.launch_categories() to authenticated, service_role;

comment on function public.launch_suggestions(text, text, integer) is
  'The names already launched that hold what is typed, the likeliest first, each with the category, the way of paying and the payer that its last ten uses say.';
comment on function public.launch_categories() is
  'How many times each active category was used in the last 180 days, the most first.';
