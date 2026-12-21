-- Money computed in SQL (migration 20261221021939_phase3_finance.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(20);

insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000a1', 'expense', 'Alimentação'),
  ('00000000-0000-0000-0000-0000000000a2', 'expense', 'Transporte'),
  ('00000000-0000-0000-0000-0000000000b1', 'income', 'Salário');

-- March and April 2025: a refund, three methods, an income that must never reach an expense total.
insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method) values
  ('expense', '2025-03-05', 'Supermercado Exemplo', 100.00, '00000000-0000-0000-0000-0000000000a1', 'credit_card'),
  ('expense', '2025-03-10', 'Padaria da Esquina', 50.50, '00000000-0000-0000-0000-0000000000a1', 'pix'),
  ('expense', '2025-03-15', 'Gasolina posto', 30.00, '00000000-0000-0000-0000-0000000000a2', 'cash'),
  ('expense', '2025-03-20', 'Estorno supermercado', -20.00, '00000000-0000-0000-0000-0000000000a1', 'credit_card'),
  ('expense', '2025-04-02', 'Gasolina', 40.00, '00000000-0000-0000-0000-0000000000a2', 'boleto_debit');
insert into public.transactions (kind, occurred_on, description, amount, category_id, counterparty) values
  ('income', '2025-03-01', 'Salário março', 1000.00, '00000000-0000-0000-0000-0000000000b1', 'Empresa Exemplo');

-- A month's total: 100 + 50.50 + 30 − 20.
select results_eq(
  $$select total, items from public.finance_totals('2025-03-01', '2025-03-31', 'total', 'expense')$$,
  $$values (160.50::numeric, 4::bigint)$$,
  'a month''s expense total, refund included');

select results_eq(
  $$select total from public.finance_totals('2025-03-01', '2025-03-31', 'total', 'income')$$,
  $$values (1000.00::numeric)$$,
  'incomes are totalled on their own');

select results_eq(
  $$select total from public.finance_totals('2025-03-01', '2025-03-31', 'total', 'expense', 'Alimentação')$$,
  $$values (130.50::numeric)$$,
  'a refund lowers its category''s total (100 + 50.50 − 20)');

select results_eq(
  $$select label, total, items from public.finance_totals('2025-03-01', '2025-03-31', 'category', 'expense')$$,
  $$values ('Alimentação', 130.50::numeric, 3::bigint), ('Transporte', 30.00::numeric, 1::bigint)$$,
  'grouped by category, largest first');

select results_eq(
  $$select label, total from public.finance_totals('2025-03-01', '2025-04-30', 'month', 'expense')$$,
  $$values ('2025-03', 160.50::numeric), ('2025-04', 40.00::numeric)$$,
  'grouped by month, in month order');

select results_eq(
  $$select label, total from public.finance_totals('2025-03-01', '2025-03-31', 'method', 'expense')$$,
  $$values ('credit_card', 80.00::numeric), ('pix', 50.50::numeric), ('cash', 30.00::numeric)$$,
  'grouped by payment method');

select results_eq(
  $$select total from public.finance_totals('2025-03-01', '2025-03-31', 'total', 'expense', p_method => 'pix')$$,
  $$values (50.50::numeric)$$,
  'filter: payment method');

select results_eq(
  $$select total, items from public.finance_totals('2025-03-01', '2025-04-30', 'total', 'expense', p_query => 'gasolina')$$,
  $$values (70.00::numeric, 2::bigint)$$,
  'filter: text in the description, case ignored');

select results_eq(
  $$select total from public.finance_totals('2025-03-01', '2025-03-31', 'total', 'expense', 'alimentação')$$,
  $$values (130.50::numeric)$$,
  'filter: category name, case ignored');

select is_empty(
  $$select * from public.finance_totals('2025-03-01', '2025-03-31', 'total', 'expense', 'Transporte', 'pix')$$,
  'filters combine: no row, no total');

select results_eq(
  $$select description from public.finance_list('2025-03-01', '2025-03-31', 'expense', p_limit => 2)$$,
  $$values ('Estorno supermercado'), ('Gasolina posto')$$,
  'finance_list: one kind, newest first, limited');

select results_eq(
  $$select count(*) from public.finance_list('2025-03-01', '2025-03-31')$$,
  $$values (5::bigint)$$,
  'finance_list: both kinds when no kind is given');

-- The stop at today (America/Recife): a row dated tomorrow is left out unless the future is asked for.
insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method) values
  ('expense', public.finance_today(), 'Teste de hoje', 10.00, '00000000-0000-0000-0000-0000000000a2', 'pix'),
  ('expense', public.finance_today() + 1, 'Teste de amanhã', 7.00, '00000000-0000-0000-0000-0000000000a2', 'pix');

select results_eq(
  $$select total from public.finance_totals(public.finance_today() - 1, public.finance_today() + 1, 'total', 'expense')$$,
  $$values (10.00::numeric)$$,
  'totals stop at today');

select results_eq(
  $$select total from public.finance_totals(public.finance_today() - 1, public.finance_today() + 1, 'total', 'expense',
                                            p_include_future => true)$$,
  $$values (17.00::numeric)$$,
  'p_include_future counts the rows after today');

select results_eq(
  $$select count(*) from public.finance_list(public.finance_today() - 1, public.finance_today() + 1)$$,
  $$values (1::bigint)$$,
  'finance_list stops at today too');

-- Instalment plans on both sides of today: one of known size, one whose first instalments predate the records,
-- one already finished.
insert into public.installment_plans (id, description, installments) values
  ('00000000-0000-0000-0000-0000000000c1', 'Geladeira exemplo', 5),
  ('00000000-0000-0000-0000-0000000000c2', 'Sofá exemplo', null),
  ('00000000-0000-0000-0000-0000000000c3', 'Fone exemplo', 2);
insert into public.transactions
  (kind, occurred_on, description, amount, category_id, payment_method, installment_plan_id, installment_number)
select 'expense', public.finance_today() + d, 'Parcela exemplo', a, '00000000-0000-0000-0000-0000000000a2',
       'credit_card', p::uuid, n
from (values
  ('00000000-0000-0000-0000-0000000000c1', -60, 200.00, 1),
  ('00000000-0000-0000-0000-0000000000c1', -30, 200.00, 2),
  ('00000000-0000-0000-0000-0000000000c1', 0, 200.00, 3),
  ('00000000-0000-0000-0000-0000000000c1', 30, 200.00, 4),
  ('00000000-0000-0000-0000-0000000000c1', 60, 200.00, 5),
  ('00000000-0000-0000-0000-0000000000c2', -10, 90.00, 7),
  ('00000000-0000-0000-0000-0000000000c2', 20, 90.00, 8),
  ('00000000-0000-0000-0000-0000000000c3', -90, 50.00, 1),
  ('00000000-0000-0000-0000-0000000000c3', -60, 50.00, 2)
) as v(p, d, a, n);

select results_eq(
  $$select installment_amount, installments, total_is_known, paid, remaining, remaining_amount,
           next_on - public.finance_today(), last_on - public.finance_today()
    from public.installment_overview('Geladeira')$$,
  $$values (200.00::numeric, 5, true, 3, 2, 400.00::numeric, 30, 60)$$,
  'a plan: today''s instalment is paid; two left, 400 to pay, next in 30 days, last in 60');

select results_eq(
  $$select installments, total_is_known, paid, remaining, remaining_amount from public.installment_overview('sofá')$$,
  $$values (2, false, 1, 1, 90.00::numeric)$$,
  'a plan of unknown size counts the instalments on record');

select is_empty(
  $$select * from public.installment_overview('Fone')$$,
  'a finished plan is not open');

select results_eq(
  $$select paid, remaining, remaining_amount, next_on from public.installment_overview('Fone', false)$$,
  $$values (2, 0, 0::numeric, null::date)$$,
  'a finished plan, when asked for: all paid, nothing left');

select results_eq(
  $$select total from public.finance_totals(public.finance_today() - 90, public.finance_today() + 90, 'total', 'expense',
                                            p_query => 'Parcela exemplo')$$,
  $$values (790.00::numeric)$$,
  'instalments count in totals only up to today (200 × 3 + 90 + 50 × 2)');

select * from finish();
rollback;
