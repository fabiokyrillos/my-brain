-- Subcategories (migration 20261223213639_phase20_subcategories.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(78);

create temp table t on commit drop as select public.finance_today() as today;
grant select on t to authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste');
insert into public.countries (code, name, flag) values ('PT', 'Portugal', '🇵🇹') on conflict (code) do nothing;
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Teste Um'),
  ('00000000-0000-0000-0000-0000000000c2', 'expense', 'Teste Dois'),
  ('00000000-0000-0000-0000-0000000000d1', 'income', 'Teste Entrada');
insert into public.categories (kind, name) values ('expense', 'Viagens') on conflict do nothing;

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.ids(variadic n integer[]) returns uuid[] language sql immutable as $$ select array_agg(pg_temp.id(x)) from unnest(n) x $$;

set local role authenticated;
select pg_temp.sign_in('a1');

-- 51 and 52 are of the first category, 53 of the second, with the name of 51.
insert into public.subcategories (id, category_id, name) values
  (pg_temp.id(51), '00000000-0000-0000-0000-0000000000c1', 'Água'),
  (pg_temp.id(52), '00000000-0000-0000-0000-0000000000c1', 'Bebida'),
  (pg_temp.id(53), '00000000-0000-0000-0000-0000000000c2', 'Água');

-- 1. The table: names.
select throws_ok($$insert into public.subcategories (category_id, name) values ('00000000-0000-0000-0000-0000000000c1', 'BEBIDA')$$, '23505', null, 'a name is once in its category, whatever the capitals');
select throws_ok($$update public.subcategories set name = 'água' where id = pg_temp.id(52)$$, '23505', null, 'renamed to one that exists: refused');
select throws_ok($$insert into public.subcategories (category_id, name) values ('00000000-0000-0000-0000-0000000000c1', '')$$, '23514', null, 'an empty name: refused');
select throws_ok($$insert into public.subcategories (category_id, name) values ('00000000-0000-0000-0000-0000000000c1', ' Teste')$$, '23514', null, 'a name with spaces around it: refused');
select throws_ok($$update public.subcategories set name = repeat('x', 41) where id = pg_temp.id(52)$$, '23514', null, 'renamed to 41 characters: refused');

-- 2. subcategory_add.
select is(public.subcategory_add('00000000-0000-0000-0000-0000000000c1', 'bebida'), pg_temp.id(52), 'add: the one that exists, whatever the capitals');
select is(public.subcategory_add('00000000-0000-0000-0000-0000000000c1', '  Bebida '), pg_temp.id(52), 'add: the one that exists, without the spaces');
create temp table made on commit drop as select public.subcategory_add('00000000-0000-0000-0000-0000000000c1', '  Novo nome ') as spaces, public.subcategory_add('00000000-0000-0000-0000-0000000000c2', repeat('y', 40)) as longest;
select is((select name from public.subcategories, made where id = spaces), 'Novo nome', 'add: a new one, without the spaces');
select is((select count(*)::integer from public.subcategories where category_id = '00000000-0000-0000-0000-0000000000c1'), 3, 'add: one more, and only one');
select isnt(public.subcategory_add('00000000-0000-0000-0000-0000000000c2', 'Bebida'), pg_temp.id(52), 'add: the same name in another category is another');
select is((select name from public.subcategories, made where id = longest), repeat('y', 40), 'add: 40 characters');
select throws_ok($$select public.subcategory_add('00000000-0000-0000-0000-0000000000c1', repeat('y', 41))$$, '22023', null, 'add refused: 41 characters');
select throws_ok($$select public.subcategory_add('00000000-0000-0000-0000-0000000000c1', '   ')$$, '22023', null, 'add refused: only spaces');
select throws_ok($$select public.subcategory_add('00000000-0000-0000-0000-0000000000c1', null)$$, '22023', null, 'add refused: nothing');
select throws_ok($$select public.subcategory_add('00000000-0000-0000-0000-0000000000ff', 'Teste')$$, '22023', null, 'add refused: a category that does not exist');

-- 3. A transaction and its subcategory. 1 and 2 have "Água", 3 "Bebida", 4 none, all of the first category; 5 is of the
-- second with its "Água", 6 with none; 7 is an income.
insert into public.transactions (id, kind, occurred_on, description, amount, category_id, payment_method, counterparty, subcategory_id) values
  (pg_temp.id(1), 'expense', '2025-01-10', 'Compra um', 10.10, '00000000-0000-0000-0000-0000000000c1', 'pix', null, pg_temp.id(51)),
  (pg_temp.id(2), 'expense', '2025-02-10', 'Compra dois', 20.20, '00000000-0000-0000-0000-0000000000c1', 'cash', null, pg_temp.id(51)),
  (pg_temp.id(3), 'expense', '2025-02-11', 'Compra um', 30.30, '00000000-0000-0000-0000-0000000000c1', 'pix', null, pg_temp.id(52)),
  (pg_temp.id(4), 'expense', '2025-02-12', 'Compra tres', 99.99, '00000000-0000-0000-0000-0000000000c1', 'pix', null, null),
  (pg_temp.id(5), 'expense', '2025-02-13', 'Compra um', 5.05, '00000000-0000-0000-0000-0000000000c2', 'pix', null, pg_temp.id(53)),
  (pg_temp.id(6), 'expense', '2025-02-14', 'Compra dois', 6.06, '00000000-0000-0000-0000-0000000000c2', 'cash', null, null),
  (pg_temp.id(7), 'income', '2025-02-15', 'Entrada', 700.00, '00000000-0000-0000-0000-0000000000d1', null, 'Fonte Azul', null);
create function pg_temp.sub(n integer) returns uuid language sql as $$ select subcategory_id from public.transactions where id = pg_temp.id(n) $$;
-- Everything but the time of the last change, to compare before and after.
create function pg_temp.every(variadic but integer[] default '{}') returns text language sql as $$
  select string_agg((to_jsonb(t) - 'updated_at')::text, '|' order by t.id) from public.transactions t where t.id <> all (select pg_temp.id(x) from unnest(but) x)
$$;
create temp table was on commit drop as select pg_temp.every() as rows, pg_temp.every(1) as but_one, pg_temp.every(1, 2) as but_two;

select throws_ok($$update public.transactions set subcategory_id = pg_temp.id(53) where id = pg_temp.id(1)$$, '23503', null, 'refused: a subcategory of another category');
select throws_ok($$insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method, subcategory_id) values ('expense', '2025-01-01', 'X', 1, '00000000-0000-0000-0000-0000000000c2', 'pix', pg_temp.id(51))$$, '23503', null, 'refused: a new row with a subcategory of another category');
select throws_ok($$update public.transactions set category_id = '00000000-0000-0000-0000-0000000000c2', subcategory_id = pg_temp.id(52) where id = pg_temp.id(1)$$, '23503', null, 'refused: a new category with a subcategory that is not of it');
select is(pg_temp.every(), (select rows from was), 'refused: every row as it was');
update public.transactions set category_id = '00000000-0000-0000-0000-0000000000c2' where id = pg_temp.id(1);
select is(pg_temp.sub(1), null, 'the category changed: the subcategory is let go of');
update public.transactions set category_id = '00000000-0000-0000-0000-0000000000c1', subcategory_id = pg_temp.id(51) where id = pg_temp.id(1);
select is(pg_temp.sub(1), pg_temp.id(51), 'both changed at once: the subcategory of the new category stays');
update public.transactions set category_id = '00000000-0000-0000-0000-0000000000c1', description = 'Compra um' where id = pg_temp.id(1);
select is(pg_temp.sub(1), pg_temp.id(51), 'the same category written again: the subcategory stays');
select is(pg_temp.every(), (select rows from was), 'and nothing else changed');

-- 4. finance_list and finance_totals: the column, the filter, the group.
select results_eq($$select id, subcategory from public.finance_list('2025-01-01', '2025-12-31', 'expense')$$,
  $$values (pg_temp.id(6), null::text), (pg_temp.id(5), 'Água'), (pg_temp.id(4), null), (pg_temp.id(3), 'Bebida'), (pg_temp.id(2), 'Água'), (pg_temp.id(1), 'Água')$$,
  'finance_list: the subcategory of each row, and none');
create function pg_temp.listed(sub text, category text default null, method text default null, query text default null, what text default null, first date default '2025-01-01') returns text language sql as $$
  select coalesce(string_agg(right(l.id::text, 1), ' ' order by l.occurred_on), '') from public.finance_list(first, '2025-12-31', 'expense', category, method, query, false, 100, null, what, sub) l
$$;
create function pg_temp.summed(sub text, category text default null, method text default null, query text default null, what text default null, first date default '2025-01-01') returns numeric language sql as $$
  select x.total from public.finance_totals(first, '2025-12-31', 'total', 'expense', category, method, query, false, null, what, sub) x
$$;
select is(pg_temp.listed('Água', 'Teste Um'), '1 2', 'list: a subcategory of a category');
select is(pg_temp.listed(' áGUA ', 'teste um'), '1 2', 'list: whatever the capitals and the spaces');
select is(pg_temp.listed('Água'), '1 2 5', 'list: the name alone, of any category');
select is(pg_temp.listed('', 'Teste Um'), '4', 'list: none');
select is(pg_temp.listed('Águ', 'Teste Um'), '', 'list: a part of a name is no subcategory');
select is(pg_temp.listed('Água', 'Teste Um', 'pix'), '1', 'list: with the method');
select is(pg_temp.listed('Água', 'Teste Um', null, 'dois'), '2', 'list: with the search');
select is(pg_temp.listed('Água', 'Teste Um', null, null, 'Compra um'), '1', 'list: with the description');
select is(pg_temp.listed('Água', 'Teste Um', first => '2025-02-01'), '2', 'list: with the period');
select is(pg_temp.listed(null), '1 2 3 4 5 6', 'list: not asked, every row');
select is(pg_temp.summed('Água', 'Teste Um'), 30.30, 'totals: a subcategory of a category');
select is(pg_temp.summed(' áGUA ', 'teste um'), 30.30, 'totals: whatever the capitals and the spaces');
select is(pg_temp.summed('', 'Teste Um'), 99.99, 'totals: none');
select is(pg_temp.summed('Água', 'Teste Um', 'pix'), 10.10, 'totals: with the method');
select is(pg_temp.summed('Água', 'Teste Um', null, 'dois'), 20.20, 'totals: with the search');
select is(pg_temp.summed('Água', 'Teste Um', null, null, 'Compra um'), 10.10, 'totals: with the description');
select is(pg_temp.summed('Água', 'Teste Um', first => '2025-02-01'), 20.20, 'totals: with the period');
select results_eq($$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'subcategory', 'expense', 'Teste Um')$$,
  $$values ('', 99.99::numeric, 1::bigint), ('Água', 30.30, 2), ('Bebida', 30.30, 1)$$,
  'by subcategory: an empty label for none, the largest first');
select is((select sum(total) from public.finance_totals('2025-01-01', '2025-12-31', 'subcategory', 'expense', 'Teste Um')),
  (select total from public.finance_totals('2025-01-01', '2025-12-31', 'total', 'expense', 'Teste Um')), 'by subcategory: the rows add up to the total');
select results_eq($$select label, total from public.finance_totals('2025-01-01', '2025-12-31', 'month', 'expense', 'Teste Um', p_subcategory => 'água')$$,
  $$values ('2025-01', 10.10::numeric), ('2025-02', 20.20)$$, 'by month, of one subcategory');
select results_eq($$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'category', 'expense')$$,
  $$values ('Teste Um', 160.59::numeric, 4::bigint), ('Teste Dois', 11.11, 2)$$, 'the earlier groups: category');
select results_eq($$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'method', 'expense', 'Teste Um')$$,
  $$values ('pix', 140.39::numeric, 3::bigint), ('cash', 20.20, 1)$$, 'the earlier groups: method');
select results_eq($$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'description', 'expense', 'Teste Um')$$,
  $$values ('Compra tres', 99.99::numeric, 1::bigint), ('Compra um', 40.40, 2), ('Compra dois', 20.20, 1)$$, 'the earlier groups: description');
select results_eq($$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'counterparty', 'income')$$,
  $$values ('Fonte Azul', 700.00::numeric, 1::bigint)$$, 'the earlier groups: who paid');

-- 5. Many at once.
create temp table back (step text, rows jsonb) on commit drop;
insert into back select 'set', public.transactions_bulk_set(pg_temp.ids(1, 4), 2, jsonb_build_object('subcategory_id', pg_temp.id(52)));
select is(array[pg_temp.sub(1), pg_temp.sub(4)], pg_temp.ids(52, 52), 'bulk: the subcategory');
select is((select jsonb_object_agg(right(x ->> 'id', 1), x ->> 'subcategory_id') from back, jsonb_array_elements(rows) x), jsonb_build_object('1', pg_temp.id(51), '4', null), 'bulk: answers what each row had');
select is(public.transactions_bulk_restore((select rows from back where step = 'set')), 2, 'restore: how many went back');
select is(pg_temp.every(), (select rows from was), 'restore: every row as it was');
insert into back select 'none', public.transactions_bulk_set(pg_temp.ids(1, 2), 2, '{"subcategory_id": ""}');
select is(array[pg_temp.sub(1), pg_temp.sub(2)], array[null, null]::uuid[], 'bulk: empty takes it away');
select is(pg_temp.every(1, 2), (select but_two from was), 'bulk: no other row changed');
insert into back select 'both', public.transactions_bulk_set(pg_temp.ids(3, 5), 2, jsonb_build_object('category_id', '00000000-0000-0000-0000-0000000000c2', 'subcategory_id', pg_temp.id(53)));
select is(array[pg_temp.sub(3), pg_temp.sub(5)], pg_temp.ids(53, 53), 'bulk: with a new category, one of that category');
select is(public.transactions_bulk_restore((select rows from back where step = 'both')) + public.transactions_bulk_restore((select rows from back where step = 'none')), 4, 'restore: the two');
select is(pg_temp.every(), (select rows from was), 'restore: category and subcategory as they were');
insert into back select 'category', public.transactions_bulk_set(pg_temp.ids(1, 4), 2, '{"category_id": "00000000-0000-0000-0000-0000000000c2"}');
select is(pg_temp.sub(1), null, 'bulk: the category alone lets go of the subcategory');
select is(public.transactions_bulk_restore((select rows from back where step = 'category')), 2, 'restore: from another category');
select is(pg_temp.every(), (select rows from was), 'restore: the subcategory that went is back');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(1, 5), 2, jsonb_build_object('subcategory_id', pg_temp.id(51)))$$, '22023', null, 'bulk refused: not the category of every one');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(1, 2), 2, jsonb_build_object('category_id', '00000000-0000-0000-0000-0000000000c2', 'subcategory_id', pg_temp.id(51)))$$, '22023', null, 'bulk refused: not of the new category');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(1), 1, jsonb_build_object('subcategory_id', pg_temp.id(999)))$$, '22023', null, 'bulk refused: a subcategory that does not exist');
select is(pg_temp.every(), (select rows from was), 'bulk refused: every row as it was');
select public.transactions_bulk_restore(jsonb_build_array(jsonb_build_object('id', pg_temp.id(1), 'category_id', '00000000-0000-0000-0000-0000000000c1', 'description', 'Compra um', 'payment_method', 'pix')));
select is(pg_temp.every(), (select rows from was), 'restore: a row of before, without the key, keeps its subcategory');

-- 6. A subcategory renamed and deleted.
update public.subcategories set name = 'Outro nome' where id = pg_temp.id(51);
select is(pg_temp.listed('outro nome', 'Teste Um'), '1 2', 'renamed: its transactions have the new name');
delete from public.subcategories where id = pg_temp.id(51);
select is(array[pg_temp.sub(1), pg_temp.sub(2)], array[null, null]::uuid[], 'deleted: its transactions stay, with none');
select is(pg_temp.every(1, 2), (select but_two from was), 'deleted: no other row changed');

-- 7. trip_breakdown. By dates, by hand and in instalments, the last with the subcategory on its second instalment only.
insert into public.cities (id, name, country_code) values (pg_temp.id(61), 'Cidade Um', 'PT');
insert into public.trips (id, title) values (pg_temp.id(71), 'Teste viagem'), (pg_temp.id(72), 'Teste outra');
insert into public.trip_stops (trip_id, city_id, starts_on, ends_on) select pg_temp.id(71), pg_temp.id(61), today - 40, today - 30 from t;
create function pg_temp.buy(what text, days integer, amount numeric, sub text default null, installments integer default null) returns uuid language plpgsql as $$
declare v_category uuid := (select c.id from public.categories c where c.kind = 'expense' and c.name = 'Viagens'); v_ids uuid[];
begin
  select array_agg(a.transaction_id order by a.on_date) into v_ids
    from public.add_transaction('expense', (select today + days from t), what, amount, v_category, case when installments is null then 'pix' else 'credit_card' end, installments, installments is not null) a;
  if sub is not null then
    update public.transactions set subcategory_id = public.subcategory_add(v_category, sub) where id = v_ids[case when installments is null then 1 else 2 end];
  end if;
  return v_ids[1];
end $$;
select pg_temp.buy('Dentro um', -39, 10.10, 'Teste cama'), pg_temp.buy('Dentro dois', -38, 20.20, 'Teste cama'), pg_temp.buy('Dentro tres', -37, 5.05), pg_temp.buy('Em seis', -36, 100.00, 'Teste passagem', 6);
select public.set_purchase_trip(pg_temp.buy('De longe', -200, 1000.00, 'Teste passagem'), pg_temp.id(71));
select results_eq($$select label, total, items from public.trip_breakdown(pg_temp.id(71))$$,
  $$values ('Teste passagem', 1100.00::numeric, 2::bigint), ('Teste cama', 30.30, 2), ('', 5.05, 1)$$,
  'trip: its purchases by subcategory; one in instalments is whole, under the first subcategory any of them has');
select is((select sum(total) from public.trip_breakdown(pg_temp.id(71))), (select s.total from public.trip_spend() s where s.trip_id = pg_temp.id(71)), 'trip: adds up to trip_spend');
select is_empty($$select 1 from public.trip_breakdown(pg_temp.id(72))$$, 'trip: nothing for one with no purchase');

-- 8. An account that is not a member, and no account.
select pg_temp.sign_in('dead');
select is_empty($$select 1 from public.subcategories$$, 'non-member: no subcategory');
select throws_ok($$insert into public.subcategories (category_id, name) values ('00000000-0000-0000-0000-0000000000c1', 'X')$$, '42501', null, 'non-member: saves none');
select throws_ok($$select public.subcategory_add('00000000-0000-0000-0000-0000000000c1', 'X')$$, '22023', null, 'non-member: adds none');
select is_empty($$select 1 from public.trip_breakdown(pg_temp.id(71))$$, 'non-member: nothing of a trip');
set local role anon;
select throws_ok($$select 1 from public.subcategories$$, '42501', null, 'signed out: no subcategory');
select throws_ok($$select public.subcategory_add('00000000-0000-0000-0000-0000000000c1', 'X')$$, '42501', null, 'signed out: adds none');
select throws_ok($$select 1 from public.trip_breakdown('00000000-0000-0000-0000-000000000071')$$, '42501', null, 'signed out: nothing of a trip');

select * from finish();
rollback;
