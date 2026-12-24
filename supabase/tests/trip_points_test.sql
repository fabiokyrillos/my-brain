-- Miles and points are of a trip only when given by hand (migration 20261224014013_trip_points_not_by_dates.sql), on
-- invented rows. Run against the local stack: npx supabase test db
begin;
select plan(25);

create temp table t on commit drop as select public.finance_today() as today;
grant select on t to authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste');
insert into public.countries (code, name, flag) values ('PT', 'Portugal', '🇵🇹') on conflict (code) do nothing;
insert into public.categories (kind, name) values ('expense', 'Viagens') on conflict do nothing;
insert into public.categories (kind, name) values ('expense', 'Outra Teste');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);

create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.category(name text) returns uuid language sql as $$ select c.id from public.categories c where c.kind = 'expense' and c.name = $1 $$;
-- A name has one row in a category whatever its capitals, so each writing of it is given to the same row in its turn.
insert into public.subcategories (id, category_id, name) values
  (pg_temp.id(51), pg_temp.category('Viagens'), 'Milhas e pontos'),
  (pg_temp.id(52), pg_temp.category('Viagens'), 'Teste Hotel'),
  (pg_temp.id(53), pg_temp.category('Outra Teste'), 'Milhas e pontos');

insert into public.cities (id, name, country_code) values (pg_temp.id(61), 'Cidade Um', 'PT');
insert into public.trips (id, title) values (pg_temp.id(71), 'Teste uma'), (pg_temp.id(72), 'Teste outra');
insert into public.trip_stops (trip_id, city_id, starts_on, ends_on)
select pg_temp.id(v.trip), pg_temp.id(61), today + v.a, today + v.b from t, (values (71, -40, -30), (72, 20, 30)) v (trip, a, b);

create function pg_temp.buy(what text, amount numeric, installments integer default null, category text default 'Viagens') returns void language sql as $$
  select 1 from public.add_transaction('expense', (select today - 35 from t), what, amount, pg_temp.category(category), case when installments is null then 'pix' else 'credit_card' end, installments, installments is not null)
$$;
select pg_temp.buy('Jantar', 80.80);
select pg_temp.buy('Pontos', 300.30);
select pg_temp.buy('Parcelada', 600.00, 6);
select pg_temp.buy('De fora', 40.40, null, 'Outra Teste');

create function pg_temp.of(what text) returns text language sql as $$ select concat_ws(' ', right(p.trip_id::text, 2), p.how) from public.trip_purchases() p where p.description = what $$;
-- Gives a subcategory to a purchase, or to one instalment of it.
create function pg_temp.sort(what text, sub integer, number integer default null) returns void language sql as $$
  update public.transactions set subcategory_id = pg_temp.id(sub) where description = what and (number is null or installment_number = number)
$$;
create function pg_temp.any_one(what text) returns uuid language sql as $$ select id from public.transactions where description = what order by occurred_on desc limit 1 $$;
-- trip_spend and trip_breakdown, against sums made here from what trip_purchases says.
create function pg_temp.agree() returns boolean language sql as $$
  select not exists (
    select 1 from public.trips x
    left join public.trip_spend() s on s.trip_id = x.id
    left join lateral (select sum(p.total) as total, sum(p.paid) as paid, count(*) as n, count(*) filter (where p.how = 'linked') as linked from public.trip_purchases() p where p.trip_id = x.id) p on true
    left join lateral (select sum(b.total) as total, sum(b.items) as n from public.trip_breakdown(x.id) b) b on true
    where (s.total, s.paid, s.purchases::bigint) is distinct from (p.total, p.paid, nullif(p.n, 0)) or s.by_hand::bigint is distinct from case when p.n > 0 then p.linked end
       or (b.total, b.n::bigint) is distinct from (p.total, nullif(p.n, 0)))
$$;
create function pg_temp.spent(trip integer) returns numeric language sql as $$ select s.total from public.trip_spend() s where s.trip_id = pg_temp.id(trip) $$;

select is(pg_temp.of('Jantar'), '71 dates', 'a purchase of Viagens inside the days of a trip is of it by its dates');
select is(pg_temp.of('Pontos'), '71 dates', 'so is one that nobody has classified');
select is(pg_temp.of('Parcelada'), '71 dates', 'and one in instalments');
select is(pg_temp.spent(71), 981.10, 'the trip cost the three');
select ok(pg_temp.agree(), 'and the three functions say the same');

select pg_temp.sort('Jantar', 52);
select is(pg_temp.of('Jantar'), '71 dates', 'another subcategory changes nothing');
select pg_temp.sort('Pontos', 51);
select is(pg_temp.of('Pontos'), '', 'with "Milhas e pontos" it is of no trip, and still listed');
select is(pg_temp.spent(71), 680.80, 'the trip cost is without it');
select is_empty($$select 1 from public.trip_breakdown(pg_temp.id(71)) where lower(label) = 'milhas e pontos'$$, 'and so is what it was spent on');
select ok(pg_temp.agree(), 'the three functions say the same');
update public.subcategories set name = 'MILHAS E PONTOS' where id = pg_temp.id(51);
select is(pg_temp.of('Pontos'), '', 'whatever the capitals: all of them');
update public.subcategories set name = 'milhas E Pontos' where id = pg_temp.id(51);
select is(pg_temp.of('Pontos'), '', 'whatever the capitals: some of them');

select pg_temp.sort('Parcelada', 51, 4);
select is((select concat_ws(' ', p.total, p.installments, p.trip_id, p.how) from public.trip_purchases() p where p.description = 'Parcelada'), '600.00 6', 'on one instalment, the whole purchase is of no trip');
select is(pg_temp.spent(71), 80.80, 'and none of it is in the cost');

select public.set_purchase_trip(pg_temp.any_one('Pontos'), pg_temp.id(71));
select is(pg_temp.of('Pontos'), '71 linked', 'given by hand, it is of that trip');
select public.set_purchase_trip(pg_temp.any_one('Parcelada'), pg_temp.id(72));
select is(pg_temp.of('Parcelada'), '72 linked', 'also of one whose days do not hold it, whole');
select is(pg_temp.spent(71) || ' ' || pg_temp.spent(72), '381.10 600.00', 'each trip cost what is of it');
select is((select b.total from public.trip_breakdown(pg_temp.id(71)) b where b.label = 'milhas E Pontos'), 300.30, 'and the points are in what it was spent on');
select ok(pg_temp.agree(), 'the three functions say the same');
select public.set_purchase_trip(pg_temp.any_one('Pontos'), null);
select is(pg_temp.of('Pontos'), '', 'taken back, it is of no trip again, and not by its dates');

update public.subcategories set name = 'Teste Pontos' where id = pg_temp.id(51);
select is(pg_temp.of('Pontos'), '71 dates', 'with another name the subcategory is as any other');
update public.subcategories set name = 'Milhas e pontos extras' where id = pg_temp.id(51);
select is(pg_temp.of('Pontos'), '71 dates', 'and so is a longer name that begins with it');

select pg_temp.sort('De fora', 53);
select is(pg_temp.of('De fora'), null, 'of another category it is not listed');
select public.set_purchase_trip(pg_temp.any_one('De fora'), pg_temp.id(71));
select is(pg_temp.of('De fora'), '71 linked', 'but by hand, as any other');
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is_empty('select 1 from public.trip_purchases()', 'non-member: no purchase');

select * from finish();
rollback;
