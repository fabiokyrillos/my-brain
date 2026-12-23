-- Entering money (migrations 20261221052416_phase3b_entry_import.sql and 20261223125543_phase13_invoice.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(36);

insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Compras Teste'),
  ('00000000-0000-0000-0000-0000000000c2', 'income', 'Renda Teste');

-- add_transaction: one row.
create temp table one on commit drop as
  select * from public.add_transaction('expense', '2025-05-10', '  Loja Exemplo  ', 50.00,
    '00000000-0000-0000-0000-0000000000c1', 'pix', p_source => 'whatsapp');
select results_eq(
  $$select t.description, t.amount, t.payment_method, t.source, t.installment_plan_id is null
    from public.transactions t join one on one.transaction_id = t.id$$,
  $$values ('Loja Exemplo', 50.00::numeric, 'pix', 'whatsapp', true)$$,
  'one row: description trimmed, method and source kept, no plan');

-- add_transaction: 100.00 in 3 by total from 31 January: the month-end clamp and the cents on the first.
create temp table three on commit drop as
  select * from public.add_transaction('expense', '2025-01-31', 'Compra Parcelada Exemplo', 100.00,
    '00000000-0000-0000-0000-0000000000c1', 'credit_card', 3, true, p_bank => 'Banco Exemplo');
select results_eq(
  $$select number, on_date, row_amount from three order by number$$,
  $$values (1, '2025-01-31'::date, 33.34::numeric), (2, '2025-02-28'::date, 33.33::numeric), (3, '2025-03-31'::date, 33.33::numeric)$$,
  'instalments by total: same day each month (last day of a short month), cents on the first');
select is((select sum(row_amount) from three), 100.00::numeric, 'instalments by total add up to the total');
select is((select count(distinct plan_id) from three), 1::bigint, 'one plan for the purchase');
select results_eq(
  $$select p.installments, p.description from public.installment_plans p where p.id = (select plan_id from three limit 1)$$,
  $$values (3, 'Compra Parcelada Exemplo')$$,
  'the plan knows its size');
select is(
  (select count(*) from public.transactions where installment_plan_id = (select plan_id from three limit 1) and bank = 'Banco Exemplo'),
  3::bigint, 'every instalment carries the bank');

-- add_transaction: 6 instalments of 25.00 (not the total), from 29 February 2024 (leap year).
create temp table six on commit drop as
  select * from public.add_transaction('expense', '2024-02-29', 'Seis Vezes Exemplo', 25.00,
    '00000000-0000-0000-0000-0000000000c1', 'credit_card', 6, false);
select results_eq(
  $$select count(*), sum(row_amount), min(on_date), max(on_date) from six$$,
  $$values (6::bigint, 150.00::numeric, '2024-02-29'::date, '2024-07-29'::date)$$,
  'instalments by instalment amount: six rows of 25.00');

-- Refusals.
select throws_ok(
  $$select public.add_transaction('expense', '2025-05-10', 'X', 0, '00000000-0000-0000-0000-0000000000c1', 'pix')$$,
  'P0001', 'amount must be positive', 'refused: an amount that is not positive');
select throws_ok(
  $$select public.add_transaction('expense', '2025-05-10', 'X', -5, '00000000-0000-0000-0000-0000000000c1', 'pix')$$,
  'P0001', 'amount must be positive', 'refused: a negative amount');
select throws_ok(
  $$select public.add_transaction('expense', '2025-05-10', 'X', 10, '00000000-0000-0000-0000-0000000000c2', 'pix')$$,
  'P0001', 'category does not exist for kind expense', 'refused: a category of the other kind');
select throws_ok(
  $$select public.add_transaction('expense', '2025-05-10', 'X', 10, '00000000-0000-0000-0000-0000000000c1', 'pix', 3)$$,
  'P0001', 'only a card expense can be paid in instalments', 'refused: instalments off the card');
select throws_ok(
  $$select public.add_transaction('income', '2025-05-10', 'X', 10, '00000000-0000-0000-0000-0000000000c2', 'credit_card', 3)$$,
  'P0001', 'only a card expense can be paid in instalments', 'refused: an income in instalments');
select throws_ok(
  $$select public.add_transaction('expense', '2025-05-10', 'X', 10, '00000000-0000-0000-0000-0000000000c1', 'credit_card', 49)$$,
  'P0001', 'instalments must be between 2 and 48', 'refused: more than 48 instalments');
select throws_ok(
  $$select public.add_transaction('expense', '2025-05-10', '   ', 10, '00000000-0000-0000-0000-0000000000c1', 'pix')$$,
  'P0001', 'date and description are required', 'refused: an empty description');

-- delete_installment_plan: every instalment and the plan.
select is(public.delete_installment_plan((select plan_id from six limit 1)), 6, 'delete_installment_plan returns the rows deleted');
select is(
  (select count(*) from public.installment_plans where id = (select plan_id from six limit 1)) +
  (select count(*) from public.transactions where description = 'Seis Vezes Exemplo'),
  0::bigint, 'the plan and its rows are gone');

-- statement_import_check: the four statuses. On record: a single card purchase on 2025-01-31 of 33.34
-- (instalment 1 of the plan above) and instalment 2 on 2025-02-28 of 33.33.
select results_eq(
  $$select row_no, status, match_on, match_amount from public.statement_import_check('[
     {"row_no": 1, "occurred_on": "2025-06-01", "amount": 10.00, "installment_number": ""},
     {"row_no": 2, "occurred_on": "2025-01-31", "amount": 33.34, "installment_number": null},
     {"row_no": 3, "occurred_on": "2025-01-31", "amount": 33.33, "installment_number": "2"},
     {"row_no": 4, "occurred_on": "2025-01-31", "amount": 34.33, "installment_number": "3"},
     {"row_no": 5, "occurred_on": "2025-01-31", "amount": 34.34, "installment_number": "3"},
     {"row_no": 6, "occurred_on": "2025-02-15", "amount": 20.00, "installment_number": "2"},
     {"row_no": 7, "occurred_on": "2025-05-10", "amount": 50.00, "installment_number": ""}
   ]'::jsonb)$$,
  $$values
     (1, 'new', null::date, null::numeric),
     (2, 'duplicate', '2025-01-31'::date, 33.34::numeric),
     (3, 'installment_found', '2025-02-28'::date, 33.33::numeric),
     (4, 'installment_found', '2025-03-31'::date, 33.33::numeric),
     (5, 'installment_missing', null::date, null::numeric),
     (6, 'installment_missing', null::date, null::numeric),
     (7, 'new', null::date, null::numeric)$$,
  'check: new, duplicate, instalment found (within 1.00), instalment missing (over 1.00, or nothing), PIX is not a card match');
select is(
  (select count(*) from public.statement_import_check('[{"row_no": 1, "occurred_on": "2025-01-31", "amount": 33.35}]'::jsonb) where status = 'new'),
  1::bigint, 'check: a purchase (not an instalment) needs the exact amount');

-- statement_import_apply: a single row and a purchase in 4 from instalment 1 that runs into the future.
create temp table imp on commit drop as
  select public.statement_import_apply('Banco Exemplo', '2026-12-10', 'fatura_exemplo.csv', jsonb_build_array(
    jsonb_build_object('occurred_on', '2026-11-20', 'description', 'Mercado Exemplo', 'amount', '80.00',
      'category_id', '00000000-0000-0000-0000-0000000000c1', 'installments', null, 'card_last4', '1234',
      'statement_text', 'MERCADO EXEMPLO 20/11'),
    jsonb_build_object('occurred_on', '2026-11-25', 'description', 'Loja Parcelada', 'amount', '40.00',
      'category_id', '00000000-0000-0000-0000-0000000000c1', 'installments', 4, 'card_last4', '',
      'statement_text', 'LOJA PARCELADA 01/04'))) as id;
select results_eq(
  $$select count(*), sum(amount), max(occurred_on), count(*) filter (where source = 'file' and payment_method = 'credit_card' and bank = 'Banco Exemplo')
    from public.transactions where import_id = (select id from imp)$$,
  $$values (5::bigint, 240.00::numeric, '2027-02-25'::date, 5::bigint)$$,
  'apply: 1 row + 4 instalments, future months included, all card, file, the bank');
select is(
  (select count(*) from public.installment_plans where import_id = (select id from imp) and installments = 4),
  1::bigint, 'apply: the plan belongs to the import');
select results_eq(
  $$select card_last4, statement_text from public.transactions where import_id = (select id from imp) and description = 'Mercado Exemplo'$$,
  $$values ('1234', 'MERCADO EXEMPLO 20/11')$$,
  'apply: card and statement text kept; an empty card is null');

select results_eq(
  $$select invoice_total, invoice_closed_on from public.statement_imports where id = (select id from imp)$$,
  $$values (null::numeric, null::date)$$,
  'apply with four arguments: no total and no closing day');

-- The same with six arguments: what the invoice asks to be paid, and the day it closed.
create temp table imp6 on commit drop as
  select public.statement_import_apply('Banco Exemplo', '2027-01-10', 'seis.csv', jsonb_build_array(
    jsonb_build_object('occurred_on', '2026-12-05', 'description', 'Seis Argumentos', 'amount', '12.00',
      'category_id', '00000000-0000-0000-0000-0000000000c1')), 310.45, '2027-01-10') as id;
select results_eq(
  $$select bank, invoice_due_on, file_name, invoice_total, invoice_closed_on from public.statement_imports where id = (select id from imp6)$$,
  $$values ('Banco Exemplo', '2027-01-10'::date, 'seis.csv', 310.45::numeric, '2027-01-10'::date)$$,
  'apply with six arguments: both are kept; it may close on the day it is due');
select results_eq(
  $$select count(*), sum(amount) from public.transactions where import_id = (select id from imp6)$$,
  $$values (1::bigint, 12.00::numeric)$$,
  'the total of the invoice launches nothing');
select is(
  (select count(*) from pg_proc where proname = 'statement_import_apply'), 1::bigint, 'one statement_import_apply, not two');

-- The two checks of the table, by a plain write and through the function, which then leaves nothing.
select throws_ok(
  $$insert into public.statement_imports (bank, invoice_due_on, invoice_total) values ('X', '2026-12-10', -0.01)$$,
  '23514', null, 'refused: a negative total');
select throws_ok(
  $$insert into public.statement_imports (bank, invoice_due_on, invoice_closed_on) values ('X', '2026-12-10', '2026-12-11')$$,
  '23514', null, 'refused: closed after it is due');
select throws_ok(
  $$select public.statement_import_apply('Banco Exemplo', '2026-12-10', 'g.csv', jsonb_build_array(
      jsonb_build_object('occurred_on', '2026-11-21', 'description', 'Fica Fora', 'amount', '10.00',
        'category_id', '00000000-0000-0000-0000-0000000000c1')), -1)$$,
  '23514', null, 'apply refuses a negative total');
select throws_ok(
  $$select public.statement_import_apply('Banco Exemplo', '2026-12-10', 'g.csv', jsonb_build_array(
      jsonb_build_object('occurred_on', '2026-11-21', 'description', 'Fica Fora', 'amount', '10.00',
        'category_id', '00000000-0000-0000-0000-0000000000c1')), 1, '2026-12-11')$$,
  '23514', null, 'apply refuses a closing day after the due date');
select is(
  (select count(*) from public.transactions where description = 'Fica Fora') +
  (select count(*) from public.statement_imports where file_name = 'g.csv'),
  0::bigint, 'and leaves nothing behind');

-- All or nothing: the second row has a category of the other kind.
select throws_ok(
  $$select public.statement_import_apply('Banco Exemplo', '2026-12-10', 'f.csv', jsonb_build_array(
      jsonb_build_object('occurred_on', '2026-11-21', 'description', 'Fica Fora', 'amount', '10.00',
        'category_id', '00000000-0000-0000-0000-0000000000c1'),
      jsonb_build_object('occurred_on', '2026-11-22', 'description', 'Errada', 'amount', '10.00',
        'category_id', '00000000-0000-0000-0000-0000000000c2')))$$,
  'P0001', 'category does not exist for kind expense', 'apply fails on one bad row');
select is(
  (select count(*) from public.transactions where description = 'Fica Fora') +
  (select count(*) from public.statement_imports where file_name = 'f.csv'),
  0::bigint, 'a failed apply leaves nothing behind');

-- The undo: deleting the import takes its rows and plans.
delete from public.statement_imports where id = (select id from imp);
select is(
  (select count(*) from public.transactions where description in ('Mercado Exemplo', 'Loja Parcelada')) +
  (select count(*) from public.installment_plans where description = 'Loja Parcelada'),
  0::bigint, 'undo: deleting the import deletes its transactions and plans');

-- A signed-in user who is not a member sees and writes nothing.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is((select count(*) from public.transactions), 0::bigint, 'non-member: sees no transaction');
select throws_ok(
  $$select public.add_transaction('expense', '2025-05-10', 'X', 10, '00000000-0000-0000-0000-0000000000c1', 'pix')$$,
  'P0001', 'category does not exist for kind expense', 'non-member: add_transaction refused (no category is visible)');
select throws_ok(
  $$insert into public.statement_imports (bank, invoice_due_on) values ('X', '2026-01-01')$$,
  '42501', null, 'non-member: cannot create an import');
reset role;

select * from finish();
rollback;
