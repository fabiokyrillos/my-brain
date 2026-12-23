-- Who paid, a repetition in one go, several transactions changed at once (migration
-- 20261223160428_phase15_payer_bulk.sql), on invented rows. Run against the local stack: npx supabase test db
begin;
select plan(66);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste');
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Teste Um'),
  ('00000000-0000-0000-0000-0000000000c2', 'expense', 'Teste Dois'),
  ('00000000-0000-0000-0000-0000000000d1', 'income', 'Teste Entrada'),
  ('00000000-0000-0000-0000-0000000000d2', 'income', 'Teste Outra');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.ids(variadic n integer[]) returns uuid[] language sql immutable as $$ select array_agg(pg_temp.id(x)) from unnest(n) x $$;

set local role authenticated;
select pg_temp.sign_in('a1');

-- 1. Who paid. One payer in three spellings, the latest "Fonte Azul"; another; two with none, one of them only spaces.
insert into public.transactions (id, kind, occurred_on, description, amount, category_id, payment_method, counterparty) values
  (pg_temp.id(1), 'income', '2025-01-10', 'Aula de teste', 100.10, '00000000-0000-0000-0000-0000000000d1', null, 'FONTE AZUL'),
  (pg_temp.id(2), 'income', '2025-02-10', 'Aula de teste', 200.20, '00000000-0000-0000-0000-0000000000d1', 'pix', ' fonte azul '),
  (pg_temp.id(3), 'income', '2025-03-10', 'Outra aula', 300.30, '00000000-0000-0000-0000-0000000000d1', null, 'Fonte Azul'),
  (pg_temp.id(4), 'income', '2025-03-11', 'Venda de teste', 50.05, '00000000-0000-0000-0000-0000000000d2', null, 'Pagador Verde'),
  (pg_temp.id(5), 'income', '2025-03-12', 'Sem nome', 900.00, '00000000-0000-0000-0000-0000000000d1', null, null),
  (pg_temp.id(6), 'income', '2025-03-13', 'Só espaços', 1.01, '00000000-0000-0000-0000-0000000000d1', null, '  '),
  (pg_temp.id(7), 'expense', '2025-03-14', 'Loja fonte azul', 7.70, '00000000-0000-0000-0000-0000000000c1', 'pix', null);

select results_eq(
  $$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'counterparty', 'income')$$,
  $$values ('', 901.01::numeric, 2::bigint), ('Fonte Azul', 600.60::numeric, 3::bigint), ('Pagador Verde', 50.05::numeric, 1::bigint)$$,
  'by who paid: one row whatever the capitals, the latest spelling; an empty label for those with none');
select results_eq(
  $$select label, total from public.finance_totals('2025-01-01', '2025-02-28', 'counterparty', 'income')$$,
  $$values ('fonte azul', 300.30::numeric)$$,
  'by who paid: the latest spelling of the period');
select is(
  (select sum(total) from public.finance_totals('2025-01-01', '2025-12-31', 'counterparty', 'income')),
  (select total from public.finance_totals('2025-01-01', '2025-12-31', 'total', 'income')),
  'by who paid: the rows add up to the total of the incomes');
select results_eq(
  $$select total, items from public.finance_totals('2025-01-01', '2025-12-31', 'total', 'income', p_query => 'FONTE az')$$,
  $$values (600.60::numeric, 3::bigint)$$,
  'finance_totals: the search finds who paid');
select results_eq(
  $$select id from public.finance_list('2025-01-01', '2025-12-31', p_query => 'fonte azul')$$,
  $$values (pg_temp.id(7)), (pg_temp.id(3)), (pg_temp.id(2)), (pg_temp.id(1))$$,
  'finance_list: the search finds who paid, and still the description');
select results_eq(
  $$select id from public.finance_list('2025-01-01', '2025-12-31', p_query => 'aula')$$,
  $$values (pg_temp.id(3)), (pg_temp.id(2)), (pg_temp.id(1))$$,
  'finance_list: a search in the description alone, as before');
select is_empty(
  $$select 1 from public.finance_list('2025-01-01', '2025-12-31', p_query => 'ninguém assim')$$,
  'finance_list: a row with no payer is not found by any search');
select results_eq(
  $$select label, total, items from public.finance_totals('2025-01-01', '2025-12-31', 'category', 'income')$$,
  $$values ('Teste Entrada', 1501.61::numeric, 5::bigint), ('Teste Outra', 50.05::numeric, 1::bigint)$$,
  'the other groups: category');
select results_eq(
  $$select label, total from public.finance_totals('2025-01-01', '2025-12-31', 'month', 'income')$$,
  $$values ('2025-01', 100.10::numeric), ('2025-02', 200.20::numeric), ('2025-03', 1251.36::numeric)$$,
  'the other groups: month, in month order');
select results_eq(
  $$select label, total from public.finance_totals('2025-01-01', '2025-12-31', 'method', 'income')$$,
  $$values ('none', 1351.46::numeric), ('pix', 200.20::numeric)$$,
  'the other groups: method');
select results_eq(
  $$select label, total from public.finance_totals('2025-01-01', '2025-02-28', 'description', 'income')$$,
  $$values ('Aula de teste', 300.30::numeric)$$,
  'the other groups: description');

-- 2. A repetition. 2027 is not a leap year, 2028 is.
create function pg_temp.monthly(what text, times integer, month_end boolean, first date, category uuid default '00000000-0000-0000-0000-0000000000d1') returns text
language sql as $$
  select string_agg(m.on_date::text, ' ' order by m.on_date)
  from public.add_transaction_monthly(times, month_end, 'income', first, what, 12.34, category, p_counterparty => ' Fonte Azul ') m
$$;
select is(pg_temp.monthly('Mensal um', 4, false, '2027-01-31'), '2027-01-31 2027-02-28 2027-03-31 2027-04-30', 'monthly: from the 31st, the last day of a shorter month, and the 31st again');
select is(pg_temp.monthly('Mensal dois', 2, false, '2028-01-31'), '2028-01-31 2028-02-29', 'monthly: a leap year');
select is(pg_temp.monthly('Mensal tres', 3, false, '2027-04-30'), '2027-04-30 2027-05-30 2027-06-30', 'monthly: the same day');
select is(pg_temp.monthly('Mensal quatro', 3, true, '2027-04-30'), '2027-04-30 2027-05-31 2027-06-30', 'monthly: the last day of each month');
select is(pg_temp.monthly('Mensal cinco', 3, true, '2027-02-28'), '2027-02-28 2027-03-31 2027-04-30', 'monthly: the last day of each month, from February');
select is(pg_temp.monthly('Mensal seis', 1, false, '2027-05-05'), '2027-05-05', 'monthly: one month');
select is(array_length(string_to_array(pg_temp.monthly('Mensal sete', 13, false, '2027-05-05'), ' '), 1), 13, 'monthly: thirteen months');
select results_eq(
  $$select distinct kind, amount, counterparty, source, installment_plan_id is null from public.transactions where description = 'Mensal um'$$,
  $$values ('income', 12.34::numeric, 'Fonte Azul', 'app', true)$$,
  'monthly: each has what was given, who paid without its spaces, and no plan');
select throws_ok($$select pg_temp.monthly('Mensal nao', 14, false, '2027-05-05')$$, '22023', null, 'monthly refused: fourteen months');
select throws_ok($$select pg_temp.monthly('Mensal nao', 0, false, '2027-05-05')$$, '22023', null, 'monthly refused: none');
select throws_ok($$select pg_temp.monthly('Mensal nao', null, false, '2027-05-05')$$, '22023', null, 'monthly refused: no number');
select throws_ok($$select pg_temp.monthly('Mensal nao', 3, false, '2027-05-05', '00000000-0000-0000-0000-0000000000c1')$$, 'P0001', null, 'monthly refused: a category of the other kind');
select is_empty($$select 1 from public.transactions where description = 'Mensal nao'$$, 'monthly refused: no row is left');

-- 3. Several at once: 11 and 12 on the card, 13 by pix, 14 an instalment; 1 to 6 are the incomes above.
insert into public.installment_plans (id, description, installments) values ('00000000-0000-0000-0000-0000000000f1', 'Parcelada teste', 2);
insert into public.transactions (id, kind, occurred_on, description, amount, category_id, payment_method, bank, installment_plan_id, installment_number) values
  (pg_temp.id(11), 'expense', '2025-05-01', 'Loja A', 11.00, '00000000-0000-0000-0000-0000000000c1', 'credit_card', 'Banco Um', null, null),
  (pg_temp.id(12), 'expense', '2025-05-02', 'Loja B', 12.00, '00000000-0000-0000-0000-0000000000c2', 'credit_card', 'Banco Dois', null, null),
  (pg_temp.id(13), 'expense', '2025-05-03', 'Loja C', 13.00, '00000000-0000-0000-0000-0000000000c1', 'pix', null, null, null),
  (pg_temp.id(14), 'expense', '2025-05-04', 'Parcelada teste', 14.00, '00000000-0000-0000-0000-0000000000c1', 'credit_card', 'Banco Um', '00000000-0000-0000-0000-0000000000f1', 1);
-- Everything but the time of the last change, to compare before and after.
create function pg_temp.every(variadic but integer[] default '{}') returns text language sql as $$
  select string_agg((to_jsonb(t) - 'updated_at')::text, '|' order by t.id) from public.transactions t where t.id <> all (select pg_temp.id(x) from unnest(but) x)
$$;
create temp table was on commit drop as select pg_temp.every() as rows;
create temp table back (step text, rows jsonb) on commit drop;

insert into back select 'category', public.transactions_bulk_set(pg_temp.ids(11, 12, 13), 3, '{"category_id": "00000000-0000-0000-0000-0000000000c2"}');
select results_eq($$select category_id, description, payment_method, bank from public.transactions where id = any (pg_temp.ids(11, 12, 13)) order by id$$,
  $$values ('00000000-0000-0000-0000-0000000000c2'::uuid, 'Loja A', 'credit_card', 'Banco Um'), ('00000000-0000-0000-0000-0000000000c2', 'Loja B', 'credit_card', 'Banco Dois'), ('00000000-0000-0000-0000-0000000000c2', 'Loja C', 'pix', null)$$,
  'bulk: the category, and nothing else of them');
select is((select jsonb_array_length(rows) from back), 3, 'bulk: answers one row for each');
select results_eq($$select x ->> 'id', x ->> 'category_id' from back, jsonb_array_elements(rows) x order by 1$$,
  $$values (pg_temp.id(11)::text, '00000000-0000-0000-0000-0000000000c1'), (pg_temp.id(12)::text, '00000000-0000-0000-0000-0000000000c2'), (pg_temp.id(13)::text, '00000000-0000-0000-0000-0000000000c1')$$,
  'bulk: answers what each row was');
select is(public.transactions_bulk_restore((select rows from back where step = 'category')), 3, 'restore: how many went back');
select is(pg_temp.every(), (select rows from was), 'restore: every row as it was');

insert into back select 'description', public.transactions_bulk_set(pg_temp.ids(11, 12), 2, '{"description": "  Loja Única "}');
select results_eq($$select description from public.transactions where id = any (pg_temp.ids(11, 12, 13)) order by id$$, $$values ('Loja Única'), ('Loja Única'), ('Loja C')$$, 'bulk: the description, without its spaces');
select is(public.transactions_bulk_restore((select rows from back where step = 'description')), 2, 'restore: the descriptions');
select is(pg_temp.every(), (select rows from was), 'restore: every row as it was, after the description');

insert into back select 'method', public.transactions_bulk_set(pg_temp.ids(11, 12, 13), 3, '{"payment_method": "cash"}');
select results_eq($$select payment_method, bank from public.transactions where id = any (pg_temp.ids(11, 12, 13)) order by id$$, $$values ('cash', null::text), ('cash', null), ('cash', null)$$, 'bulk: a method that is not the card empties the bank');
select is(public.transactions_bulk_restore((select rows from back where step = 'method')), 3, 'restore: the methods');
select is(pg_temp.every(), (select rows from was), 'restore: every row as it was, the banks too');
insert into back select 'card', public.transactions_bulk_set(pg_temp.ids(11, 13), 2, '{"payment_method": "credit_card"}');
select results_eq($$select payment_method, bank from public.transactions where id = any (pg_temp.ids(11, 13)) order by id$$, $$values ('credit_card', 'Banco Um'), ('credit_card', null)$$, 'bulk: the card keeps the bank there was');
select is(public.transactions_bulk_restore((select rows from back where step = 'card')), 2, 'restore: from the card');

insert into back select 'payer', public.transactions_bulk_set(pg_temp.ids(4, 5), 2, '{"counterparty": " Fonte Nova "}');
select results_eq($$select counterparty from public.transactions where id = any (pg_temp.ids(4, 5)) order by id$$, $$values ('Fonte Nova'), ('Fonte Nova')$$, 'bulk: who paid, without its spaces');
select is(public.transactions_bulk_restore((select rows from back where step = 'payer')), 2, 'restore: who paid');
insert into back select 'no payer', public.transactions_bulk_set(pg_temp.ids(3, 4), 2, '{"counterparty": ""}');
select results_eq($$select counterparty from public.transactions where id = any (pg_temp.ids(3, 4)) order by id$$, $$values (null::text), (null)$$, 'bulk: an empty payer takes it away');
select is(public.transactions_bulk_restore((select rows from back where step = 'no payer')), 2, 'restore: who had paid');

insert into back select 'all', public.transactions_bulk_set(pg_temp.ids(4, 5), 2, '{"category_id": "00000000-0000-0000-0000-0000000000d2", "description": "Tudo", "payment_method": "", "counterparty": "Fonte Nova"}');
select results_eq($$select distinct category_id, description, payment_method, counterparty from public.transactions where id = any (pg_temp.ids(4, 5))$$,
  $$values ('00000000-0000-0000-0000-0000000000d2'::uuid, 'Tudo', null::text, 'Fonte Nova')$$, 'bulk: the four at once; an income may have no method');
select is(public.transactions_bulk_restore((select rows from back where step = 'all')), 2, 'restore: the four');
insert into back select 'instalment', public.transactions_bulk_set(pg_temp.ids(13, 14), 2, '{"description": "Com parcela"}');
select results_eq($$select description, payment_method, bank from public.transactions where id = pg_temp.id(14)$$, $$values ('Com parcela', 'credit_card', 'Banco Um')$$, 'bulk: an instalment takes a description');
select is(public.transactions_bulk_restore((select rows from back where step = 'instalment')), 2, 'restore: the instalment');

-- Refused, and nothing changed by any of them.
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(11, 12), 3, '{"description": "X"}')$$, 'P0001', 'the selection changed', 'refused: another number than expected');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(11, 999), 2, '{"description": "X"}')$$, 'P0001', 'the selection changed', 'refused: a transaction that is gone');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(11, 11), 2, '{"description": "X"}')$$, 'P0001', 'the selection changed', 'refused: the same id twice');
select throws_ok($$select public.transactions_bulk_set((select array_agg(pg_temp.id(n)) from generate_series(1, 501) n), 501, '{"description": "X"}')$$, '22023', null, 'refused: 501 ids');
select throws_ok($$select public.transactions_bulk_set('{}', 0, '{"description": "X"}')$$, '22023', null, 'refused: no id');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(11), 1, '{}')$$, '22023', null, 'refused: nothing to change');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(11), 1, '{"description": "X", "amount": 1}')$$, '22023', null, 'refused: a key that is not of the four');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(11), 1, '{"category_id": "00000000-0000-0000-0000-0000000000d1"}')$$, '22023', null, 'refused: a category of the other kind');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(4, 11), 2, '{"category_id": "00000000-0000-0000-0000-0000000000c1"}')$$, '22023', null, 'refused: a category for both kinds');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(11), 1, '{"description": "  "}')$$, '22023', null, 'refused: an empty description');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(11), 1, jsonb_build_object('description', repeat('x', 301)))$$, '22023', null, 'refused: a description of 301 characters');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(4, 11), 2, '{"counterparty": "X"}')$$, '22023', null, 'refused: a payer for an expense');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(13, 14), 2, '{"payment_method": "pix"}')$$, '22023', null, 'refused: a method for an instalment');
select throws_ok($$select public.transactions_bulk_restore((select rows || '[{"id": "00000000-0000-0000-0000-000000000999", "category_id": "00000000-0000-0000-0000-0000000000c1", "description": "X"}]'::jsonb from back where step = 'method'))$$, 'P0001', 'the selection changed', 'restore refused: a row that is gone');
select is(pg_temp.every(), (select rows from was), 'refused: every row still as it was');

-- An account that is not a member, and no account.
select pg_temp.sign_in('dead');
select is_empty($$select 1 from public.finance_totals('2025-01-01', '2025-12-31', 'counterparty', 'income')$$, 'non-member: no payer');
select throws_ok($$select public.transactions_bulk_set(pg_temp.ids(11, 12), 2, '{"description": "X"}')$$, 'P0001', 'the selection changed', 'non-member: changes nothing');
select throws_ok($$select public.transactions_bulk_restore('[{"id": "00000000-0000-0000-0000-000000000011", "category_id": "00000000-0000-0000-0000-0000000000c1", "description": "X"}]')$$, 'P0001', 'the selection changed', 'non-member: puts nothing back');
set local role anon;
select throws_ok($$select public.transactions_bulk_set('{}', 0, '{}')$$, '42501', null, 'signed out: no bulk change');
select throws_ok($$select public.transactions_bulk_restore('[]')$$, '42501', null, 'signed out: puts nothing back');
select throws_ok($$select public.add_transaction_monthly(1, false, 'income', '2027-01-01', 'X', 1, '00000000-0000-0000-0000-0000000000d1')$$, '42501', null, 'signed out: no repetition');

select * from finish();
rollback;
