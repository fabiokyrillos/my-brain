-- What leaves the account in a month (migrations 20261225141117_phase34_account_month.sql and
-- 20261225153856_phase34_1_given_up_and_cards_total.sql), on invented rows. Run against the local stack: npx supabase test db
-- No check depends on the day it runs: what is past stands in 2001, what is ahead in 2091 and 2092, and the current month
-- is told from today itself. Only the averages of the costs of every month, and the last statement of a card that was given
-- up, stand in the months just before this one.
begin;
select plan(112);

create temp table t on commit drop as
select public.finance_today() as today, date_trunc('month', public.finance_today())::date as m0,
       (date_trunc('month', public.finance_today()) - interval '1 month')::date as m1,
       (date_trunc('month', public.finance_today()) - interval '2 months')::date as m2,
       (date_trunc('month', public.finance_today()) - interval '3 months')::date as m3,
       (date_trunc('month', public.finance_today()) + interval '1 month - 1 day')::date as last;
grant select on t to authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b1', 'Bruno Teste');
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-000000000000', 'expense', 'Teste Gasto'),
  ('00000000-0000-0000-0000-0000000000c2', 'income', 'Teste Entrada');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
-- A statement with its number, bank, due day, closing day and total.
create function pg_temp.statement(n integer, bank text, due date, closed date default null, total numeric default null) returns void language sql as $$
  insert into public.statement_imports (id, bank, invoice_due_on, invoice_closed_on, invoice_total, created_at) values (pg_temp.id(n), bank, due, closed, total, timestamptz '2001-01-01 00:00:00Z' + make_interval(secs => n))
$$;
-- An expense on a card: its bank and card, and the statement it came in, when it came in one.
create function pg_temp.card(what text, on_day date, amount numeric, bank text default null, card text default null, n integer default null) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method, bank, card_last4, import_id)
  values ('expense', on_day, what, amount, pg_temp.id(0), 'credit_card', bank, card, pg_temp.id(n))
$$;
create function pg_temp.paid(what text, on_day date, amount numeric, method text default 'pix') returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method) values ('expense', on_day, what, amount, pg_temp.id(0), method)
$$;
create function pg_temp.came(on_day date, amount numeric) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id) values ('income', on_day, 'Entrada', amount, '00000000-0000-0000-0000-0000000000c2')
$$;
create function pg_temp.cost(called text, method text, active boolean default true) returns void language sql as $$
  insert into public.recurring_costs (name, category_id, payment_method, is_active) values (called, pg_temp.id(0), method, active)
$$;
create function pg_temp.clear() returns void language sql as $$
  delete from public.transactions; delete from public.statement_imports; delete from public.recurring_costs
$$;
-- One key of the answer, by its path; and the forecast as "cards | other_cards | card_recurring | direct_later | direct_recurring | total".
create function pg_temp.said(m date, variadic path text[]) returns jsonb language sql as $$ select public.account_month(m) #> path $$;
create function pg_temp.pair(j jsonb) returns text language sql immutable as $$ select concat_ws('/', trim_scale((j ->> 'total')::numeric), j ->> 'items') $$;
create function pg_temp.ahead(m date) returns text language sql as $$
  select concat_ws(' | ', coalesce((select string_agg((c.value ->> 'bank') || ' ' || pg_temp.pair(c.value), ', ' order by c.ordinality) from jsonb_array_elements(f -> 'cards') with ordinality c), '-'),
    pg_temp.pair(f -> 'other_cards'), pg_temp.pair(f -> 'card_recurring'), pg_temp.pair(f -> 'direct_later'), pg_temp.pair(f -> 'direct_recurring'), trim_scale((f ->> 'total')::numeric))
  from (select public.account_month(m) -> 'forecast' as f) x
$$;
create function pg_temp.lacks(m date) returns text language sql as $$
  select coalesce(string_agg(concat(x.value ->> 'bank', ' ', x.value ->> 'have', '/', x.value ->> 'usual'), ', ' order by x.ordinality), '-') from jsonb_array_elements(public.account_month(m) -> 'missing') with ordinality x
$$;

-- What the invoices of a month are foreseen to be, and whether that and the total are each the sum of their parts.
create function pg_temp.foreseen(m date) returns text language sql as $$
  select concat_ws(' ', trim_scale((f ->> 'cards_total')::numeric),
    case when (f ->> 'cards_total')::numeric = (select coalesce(sum((c ->> 'total')::numeric), 0) from jsonb_array_elements(f -> 'cards') c) + (f #>> '{other_cards,total}')::numeric + (f #>> '{card_recurring,total}')::numeric
           and (f ->> 'total')::numeric = (f ->> 'cards_total')::numeric + (f #>> '{direct_later,total}')::numeric + (f #>> '{direct_recurring,total}')::numeric
         then 'adds up' else 'does not add up' end)
  from (select public.account_month(m) -> 'forecast' as f) x
$$;

-- 0. Who may run it.
select ok(has_function_privilege('authenticated', 'public.account_month(date)', 'execute'), 'a signed-in account may run account_month');
select ok(not has_function_privilege('anon', 'public.account_month(date)', 'execute'), 'anon may not');
select ok((select not p.prosecdef and p.provolatile = 's' from pg_proc p where p.oid = 'public.account_month(date)'::regprocedure), 'it reads as who calls it, and writes nothing');

set local role anon;
select throws_ok($$select public.account_month('2001-06-01')$$, '42501', null, 'anon is refused');
reset role;
set local role authenticated;
select pg_temp.sign_in('dead');
select throws_ok($$select public.account_month('2001-06-01')$$, '42501', 'only a member has an account', 'an account that is not a member is refused');
select pg_temp.sign_in('a1');
select throws_ok($$select public.account_month(null)$$, '22023', 'which month', 'no month: refused');

-- 1. A month with nothing at all.
select is(public.account_month('2001-06-17') - 'today',
  '{"month": "2001-06-01", "state": "past", "invoices": [], "invoices_total": 0, "invoices_without_total": 0, "direct": [], "direct_total": 0, "income_total": 0, "income_items": 0, "out_total": 0, "left": 0, "missing": [], "forecast": null, "total": 0}'::jsonb,
  'a past month with nothing: every key, at zero');
select is(pg_temp.said('2001-06-17', 'today'), (select to_jsonb(today) from t), 'today is that of the house');

-- 2. A past month.
select pg_temp.statement(3, 'Banco Dois', '2001-06-20', '2001-06-12', 300.10);
select pg_temp.statement(2, 'Banco Um', '2001-06-20', '2001-06-13', 20.05);
select pg_temp.statement(4, 'Banco Um', '2001-06-20', '2001-06-13', 7);
select pg_temp.statement(1, 'Banco Zeta', '2001-06-01', '2001-05-22', 1000);
select pg_temp.statement(5, 'Banco Alfa', '2001-06-30', '2001-06-20', 0.01);
select pg_temp.statement(6, 'Banco Alfa', '2001-05-31', '2001-05-20', 5000);
select pg_temp.statement(7, 'Banco Alfa', '2001-07-01', '2001-06-21', 5000);
select pg_temp.card('Compra', '2001-06-02', 11, 'Banco Dois', '2222', 3);
select pg_temp.card('Compra', '2001-06-03', 12, 'Banco Dois', '1111', 3);
select pg_temp.card('Parcela que vem depois', '2001-07-03', 12, 'Banco Dois', '1111', 3);
select pg_temp.card('Compra', '2001-06-03', 12, 'Banco Dois', '0003', 3);
select pg_temp.card('Compra', '2001-06-03', 12, 'Banco Um', '4444', 2);
select pg_temp.card('Sem cartao', '2001-06-03', 12, 'Banco Um', null, 4);
select is((select string_agg(right(x ->> 'id', 1), ' ') from jsonb_array_elements(pg_temp.said('2001-06-01', 'invoices')) x), '1 3 2 4 5', 'the statements due in the month, by day, then bank, then when they were imported; the last day of the month is in, those of the day before and after it are not');
select is(pg_temp.said('2001-06-01', 'invoices', '1'),
  jsonb_build_object('id', pg_temp.id(3), 'bank', 'Banco Dois', 'cards', '["0003", "1111", "2222"]'::jsonb, 'due_on', '2001-06-20', 'closed_on', '2001-06-12', 'total', 300.10),
  'a statement: the cards of its rows, each once and in order, its days and the total it prints');
select is(pg_temp.said('2001-06-01', 'invoices', '2', 'cards'), '["4444"]'::jsonb, 'one card');
select is(pg_temp.said('2001-06-01', 'invoices', '3', 'cards'), '[]'::jsonb, 'rows that name no card: none');
select is(pg_temp.said('2001-06-01', 'invoices', '0', 'cards'), '[]'::jsonb, 'a statement with no row: none');
select is(pg_temp.said('2001-06-01', 'invoices_total'), '1327.16'::jsonb, 'their sum is that of what they print, never of their rows');
select is(pg_temp.said('2001-06-01', 'invoices_without_total'), '0'::jsonb, 'each has its total');

select pg_temp.paid('Primeiro dia', '2001-06-01', 10.10);
select pg_temp.paid('Ultimo dia', '2001-06-30', 20.20);
select pg_temp.paid('Antes', '2001-05-31', 999);
select pg_temp.paid('Depois', '2001-07-01', 999);
select pg_temp.paid('Conta', '2001-06-15', 50, 'boleto_debit');
select pg_temp.paid('Feira', '2001-06-15', 30.30, 'cash');
select is(pg_temp.said('2001-06-01', 'direct'),
  '[{"method": "boleto_debit", "total": 50, "items": 1}, {"method": "cash", "total": 30.30, "items": 1}, {"method": "pix", "total": 30.30, "items": 2}]'::jsonb,
  'what was paid with no card in the month, by method, the largest first and two alike by name; nothing of a card');
select is(pg_temp.said('2001-06-01', 'direct_total'), '110.60'::jsonb, 'its sum');
select pg_temp.paid('Estorno', '2001-06-16', -40, 'boleto_debit');
select is(pg_temp.said('2001-06-01', 'direct', '2'), '{"method": "boleto_debit", "total": 10, "items": 2}'::jsonb, 'a refund lowers its method, and is one more row');
select is(pg_temp.said('2001-06-01', 'direct_total'), '70.60'::jsonb, 'and the sum');

select is(pg_temp.said('2001-06-01', 'left'), '-1397.76'::jsonb, 'with no income, what is left is below zero');
select pg_temp.came('2001-06-01', 1500);
select pg_temp.came('2001-06-30', 500.50);
select pg_temp.came('2001-05-31', 9000);
select pg_temp.came('2001-07-01', 9000);
select is(pg_temp.said('2001-06-01', 'income_total'), '2000.50'::jsonb, 'what came in, of the month only');
select is(pg_temp.said('2001-06-01', 'income_items'), '2'::jsonb, 'in how many');
select is(pg_temp.said('2001-06-01', 'out_total'), '1397.76'::jsonb, 'what left: the statements and what was paid with no card');
select is(pg_temp.said('2001-06-01', 'left'), '602.74'::jsonb, 'what is left: the income less that');
select is(pg_temp.said('2001-06-01', 'total'), '1397.76'::jsonb, 'the total of a past month is what left');
select is(pg_temp.said('2001-06-01', 'forecast'), 'null'::jsonb, 'nothing is estimated for it');
select is(public.account_month('2001-06-30'), public.account_month('2001-06-01'), 'any day of the month asks for it');
select is(pg_temp.said('2001-06-30', 'month'), '"2001-06-01"'::jsonb, 'which is told by its first day');
select pg_temp.sign_in('b1');
select is(pg_temp.said('2001-06-01', 'total'), '1397.76'::jsonb, 'the other member reads the same');
select pg_temp.sign_in('a1');

select pg_temp.statement(8, 'Banco Um', '2001-06-25');
select is(pg_temp.said('2001-06-01', 'invoices', '4'),
  jsonb_build_object('id', pg_temp.id(8), 'bank', 'Banco Um', 'cards', '[]'::jsonb, 'due_on', '2001-06-25', 'closed_on', null, 'total', null), 'a statement with no total: it is there, with none');
select is(pg_temp.said('2001-06-01', 'invoices_without_total'), '1'::jsonb, 'and counted as such');
select is(pg_temp.said('2001-06-01', 'total'), '1397.76'::jsonb, 'and in no sum');

-- 3. The statements that a past month lacks.
select pg_temp.clear();
select pg_temp.statement(11, 'Banco Todas', '2001-05-10'), pg_temp.statement(12, 'Banco Todas', '2001-06-10'), pg_temp.statement(13, 'Banco Todas', '2001-07-10');
select is(pg_temp.lacks('2001-06-01'), '-', 'a bank with as many as around it lacks none');
select pg_temp.statement(14, 'Banco Meia', '2001-05-10'), pg_temp.statement(15, 'Banco Meia', '2001-05-20'), pg_temp.statement(16, 'Banco Meia', '2001-06-10'), pg_temp.statement(17, 'Banco Meia', '2001-07-10'), pg_temp.statement(18, 'Banco Meia', '2001-07-20');
select is(pg_temp.lacks('2001-06-01'), 'Banco Meia 1/2', 'one of its two');
select pg_temp.statement(19, 'Banco Falta', '2001-05-10'), pg_temp.statement(20, 'Banco Falta', '2001-07-10');
select is(pg_temp.lacks('2001-06-01'), 'Banco Falta 0/1, Banco Meia 1/2', 'one with none in the month; they stand by name');
select is(pg_temp.lacks('2001-05-01'), '-', 'the month before has all: nothing is said of it');
delete from public.statement_imports where id = pg_temp.id(18);
select is(pg_temp.lacks('2001-06-01'), 'Banco Falta 0/1', 'two before and one after: the smaller is what is usual');
delete from public.statement_imports where bank in ('Banco Falta', 'Banco Meia');
select pg_temp.statement(21, 'Banco Antes', '2001-03-31'), pg_temp.statement(22, 'Banco Longe', '2001-02-28'), pg_temp.statement(23, 'Banco Perto', '2001-09-01'), pg_temp.statement(24, 'Banco Tarde', '2001-10-01');
select is(pg_temp.lacks('2001-06-01'), 'Banco Antes 0/1, Banco Perto 0/1', 'only three months before and after are looked at');
select is(pg_temp.said('2001-06-01', 'total'), '0'::jsonb, 'and nothing is put in the place of what is missing');
select is(pg_temp.lacks('2091-06-01'), '-', 'of a month still to come nothing is missing');

-- 4. A month to come: the cycle of a card. Closed on the 25th and due on the 5th of the month after.
select pg_temp.clear();
select pg_temp.statement(31, 'Banco Um', '2091-01-05', '2090-12-25', 500);
select pg_temp.card('Na fatura', '2090-12-20', 77, 'Banco Um', '1111', 31);
select pg_temp.card('Na fatura, parcela 2', '2091-01-20', 10, 'Banco Um', '1111', 31);
select pg_temp.card('No dia do fechamento', '2091-01-25', 100, 'Banco Um', '1111');
select pg_temp.card('No dia seguinte', '2091-01-26', 1000, 'Banco Um', '1111');
select is(pg_temp.said('2091-02-01', 'state'), '"ahead"'::jsonb, 'a month still to come');
select is(pg_temp.ahead('2091-02-01'), 'Banco Um 110/2 | 0/0 | 0/0 | 0/0 | 0/0 | 110', 'the instalment of the statement and the purchase of the closing day are due in the month after the closing');
select is(pg_temp.ahead('2091-03-01'), 'Banco Um 1000/1 | 0/0 | 0/0 | 0/0 | 0/0 | 1000', 'the purchase of the day after, a month later');
select is(pg_temp.said('2091-02-01', 'left'), 'null'::jsonb, 'of a month to come nothing is said to be left');
select is(pg_temp.said('2091-02-01', 'total'), '110'::jsonb, 'its total is the forecast');
select is(pg_temp.said('2091-01-01', 'total'), '500'::jsonb, 'a statement already imported for a month to come is what is known of it');
select is(pg_temp.ahead('2091-01-01'), '- | 0/0 | 0/0 | 0/0 | 0/0 | 0', 'with no forecast beside it: what the statement has is not told again');
select pg_temp.card('Antes do ultimo fechamento', '2090-12-24', 5, 'Banco Um', '1111');
select is(pg_temp.ahead('2091-01-01'), '- | 0/0 | 0/0 | 0/0 | 0/0 | 0', 'nor what was typed by hand before the closing');
-- Closed on the 3rd and due on the 10th of the same month.
select pg_temp.statement(32, 'Banco Dois', '2091-01-10', '2091-01-03', 1);
select pg_temp.card('Na fatura', '2091-01-02', 1, 'Banco Dois', '2222', 32);
select pg_temp.card('No fechamento', '2091-02-03', 3, 'Banco Dois', '2222');
select pg_temp.card('Depois dele', '2091-02-04', 4, 'Banco Dois', '2222');
select is(pg_temp.said('2091-02-01', 'forecast', 'cards'), '[{"bank": "Banco Um", "total": 110, "items": 2}, {"bank": "Banco Dois", "total": 3, "items": 1}]'::jsonb, 'a card due in the month it closes; the banks by what they have');
select is(pg_temp.said('2091-03-01', 'forecast', 'cards'), '[{"bank": "Banco Um", "total": 1000, "items": 1}, {"bank": "Banco Dois", "total": 4, "items": 1}]'::jsonb, 'and the day after its closing');

-- 5. Closed on the 31st, in shorter months; 2092 has a 29 February.
select pg_temp.clear();
select pg_temp.statement(41, 'Banco Fim', '2091-02-10', '2091-01-31', 9);
select pg_temp.card('Na fatura', '2091-01-30', 9, 'Banco Fim', '3131', 41);
select pg_temp.card('Dia 28 de fevereiro', '2091-02-28', 28, 'Banco Fim', '3131');
select pg_temp.card('Dia 1 de marco', '2091-03-01', 301, 'Banco Fim', '3131');
select pg_temp.card('Dia 30 de abril', '2091-04-30', 430, 'Banco Fim', '3131');
select pg_temp.card('Dia 1 de maio', '2091-05-01', 501, 'Banco Fim', '3131');
select pg_temp.card('Dia 31 de maio', '2091-05-31', 531, 'Banco Fim', '3131');
select pg_temp.card('Dia 29 de fevereiro', '2092-02-29', 29, 'Banco Fim', '3131');
select is(pg_temp.ahead('2091-03-01'), 'Banco Fim 28/1 | 0/0 | 0/0 | 0/0 | 0/0 | 28', 'in a month of 28 days it closes on the 28th');
select is(pg_temp.ahead('2091-04-01'), 'Banco Fim 301/1 | 0/0 | 0/0 | 0/0 | 0/0 | 301', 'the first day of the month after is of the next one');
select is(pg_temp.ahead('2091-05-01'), 'Banco Fim 430/1 | 0/0 | 0/0 | 0/0 | 0/0 | 430', 'in a month of 30 days, on the 30th');
select is(pg_temp.ahead('2091-06-01'), 'Banco Fim 1032/2 | 0/0 | 0/0 | 0/0 | 0/0 | 1032', 'the 1st and the 31st of May are of one statement');
select is(pg_temp.ahead('2092-03-01'), 'Banco Fim 29/1 | 0/0 | 0/0 | 0/0 | 0/0 | 29', 'and the 29th in a leap year');

-- 6. Two cards of one bank with days of their own.
select pg_temp.clear();
select pg_temp.statement(51, 'Banco Par', '2091-01-10', '2091-01-03', 1), pg_temp.statement(52, 'Banco Par', '2091-01-27', '2091-01-20', 2);
select pg_temp.card('Na fatura', '2091-01-01', 1, 'Banco Par', '1111', 51), pg_temp.card('Na fatura', '2091-01-01', 2, 'Banco Par', '2222', 52);
select pg_temp.card('Do primeiro', '2091-02-03', 10, 'Banco Par', '1111'), pg_temp.card('Do primeiro, depois', '2091-02-10', 20, 'Banco Par', '1111');
select pg_temp.card('Do segundo', '2091-02-10', 100, 'Banco Par', '2222'), pg_temp.card('Do segundo, depois', '2091-02-21', 200, 'Banco Par', '2222');
select pg_temp.card('Sem banco', '2091-01-15', 7);
select is(pg_temp.ahead('2091-02-01'), 'Banco Par 110/2 | 7/1 | 0/0 | 0/0 | 0/0 | 117', 'the same day is before the closing of one and after that of the other');
select is(pg_temp.ahead('2091-03-01'), 'Banco Par 220/2 | 0/0 | 0/0 | 0/0 | 0/0 | 220', 'and the rest a month later');
select pg_temp.statement(53, 'Banco Par', '2091-02-10', '2091-02-03', 11);
select pg_temp.card('Na fatura', '2091-02-02', 1, 'Banco Par', '1111', 53);
select is(pg_temp.ahead('2091-02-01'), 'Banco Par 100/1 | 7/1 | 0/0 | 0/0 | 0/0 | 107', 'one statement of two has come: its card leaves the forecast, the other stays');
select is(pg_temp.said('2091-02-01', 'total'), '118'::jsonb, 'and the total has the statement');
select pg_temp.statement(54, 'Banco Par', '2091-02-27', '2091-02-20', 102);
select pg_temp.card('Na fatura', '2091-02-02', 1, 'Banco Par', '2222', 54);
select is(pg_temp.ahead('2091-02-01'), '- | 0/0 | 0/0 | 0/0 | 0/0 | 0', 'both have come: no forecast of the bank, nor of the purchase with no cycle');
select is(pg_temp.said('2091-02-01', 'total'), '113'::jsonb, 'the total is that of the statements');

-- 7. Purchases with no known cycle: of the month before, while a statement is still to come.
select pg_temp.clear();
select is(pg_temp.ahead('2091-02-01'), '- | 0/0 | 0/0 | 0/0 | 0/0 | 0', 'nothing known: nothing foreseen');
select pg_temp.card('Sem banco', '2091-01-01', 1), pg_temp.card('Sem banco', '2091-01-31', 2), pg_temp.card('Fora', '2090-12-31', 50), pg_temp.card('Fora', '2091-02-01', 60);
select pg_temp.card('Banco sem fatura', '2091-01-10', 4, 'Banco Nunca', '9999');
select is(pg_temp.ahead('2091-02-01'), '- | 7/3 | 0/0 | 0/0 | 0/0 | 7', 'no statement was ever imported: all of the month before, and no other');
select pg_temp.statement(61, 'Banco Velho', '2091-01-10', null, 5);
select pg_temp.card('Na fatura', '2091-01-05', 8, 'Banco Velho', '7777', 61);
select is(pg_temp.ahead('2091-02-01'), '- | 15/4 | 0/0 | 0/0 | 0/0 | 15', 'a statement with no closing day gives its card no cycle');

-- 8. The costs of every month, by their average until the month before this one.
select pg_temp.clear();
select pg_temp.cost('Teste Internet', 'boleto_debit'), pg_temp.cost('Teste Aluguel', 'pix'), pg_temp.cost('Teste Filmes', 'credit_card'), pg_temp.cost('Teste Musica', 'credit_card');
select pg_temp.cost('Teste Parado', 'pix', false), pg_temp.cost('Teste Cartao parado', 'credit_card', false), pg_temp.cost('Teste Sem valor', 'pix');
select pg_temp.paid('Teste Internet', m1, 100, 'boleto_debit'), pg_temp.paid('Teste Internet', m2, 101, 'boleto_debit'), pg_temp.paid('Teste Aluguel', m1, 1000), pg_temp.paid('Teste Parado', m1, 9000) from t;
select pg_temp.card('Teste Filmes', m1, 40), pg_temp.card('Teste Musica', m1, 20), pg_temp.card('Teste Cartao parado', m1, 9000) from t;
select is(pg_temp.ahead('2091-02-01'), '- | 0/0 | 60/2 | 0/0 | 1100.5/2 | 1160.5', 'the active ones that have an average, on a card and off it');
select pg_temp.paid(' teste ALUGUEL ', '2091-02-20', 1200);
select is(pg_temp.ahead('2091-02-01'), '- | 0/0 | 60/2 | 1200/1 | 100.5/1 | 1360.5', 'one off the card already launched in the month is told once, by what was launched');
select is(pg_temp.ahead('2091-03-01'), '- | 0/0 | 60/2 | 0/0 | 1100.5/2 | 1160.5', 'and is foreseen again in the month after');
select pg_temp.card('Teste Filmes', '2091-01-20', 45);
select is(pg_temp.ahead('2091-02-01'), '- | 45/1 | 20/1 | 1200/1 | 100.5/1 | 1365.5', 'one on the card already launched in the month before, too');
select pg_temp.statement(71, 'Banco Um', '2091-01-05', '2090-12-28', 1), pg_temp.statement(72, 'Banco Um', '2091-02-05', '2091-01-28', 65);
select is(pg_temp.ahead('2091-02-01'), '- | 0/0 | 0/0 | 1200/1 | 100.5/1 | 1300.5', 'with every statement come, only what is off the card is foreseen');
select is(pg_temp.said('2091-02-01', 'direct'), '[]'::jsonb, 'what is launched for later is not paid yet');

-- 9. The current month, by today itself.
select pg_temp.clear();
select is((select pg_temp.said(today, 'state') from t), '"current"'::jsonb, 'the month of today');
select is((select pg_temp.said(m1, 'state') from t), '"past"'::jsonb, 'the one before it is past');
select is((select pg_temp.said(last + 1, 'state') from t), '"ahead"'::jsonb, 'the one after it is ahead');
select pg_temp.paid('Hoje', today, 10), pg_temp.paid('Primeiro dia', m0, 5), pg_temp.paid('Mes passado', m0 - 1, 999), pg_temp.came(today, 100), pg_temp.came(m0 - 1, 999) from t;
-- After today, in this month: there is none on its last day.
select pg_temp.paid('Ainda vem', d::date, 3), pg_temp.came(d::date, 7) from t, generate_series(today + 1, last, interval '1 day') d;
select is((select pg_temp.said(today, 'direct') from t), '[{"method": "pix", "total": 15, "items": 2}]'::jsonb, 'paid with no card: up to today, and today is in');
select is((select pg_temp.said(today, 'income_total') from t), '100'::jsonb, 'what came in: up to today');
select is((select pg_temp.ahead(today) from t), (select format('- | 0/0 | 0/0 | %s/%s | 0/0 | %s', 3 * (last - today), last - today, 3 * (last - today)) from t), 'what is launched for after today is foreseen');
select pg_temp.statement(81, 'Banco Um', m0, m0 - 8, 40), pg_temp.statement(82, 'Banco Dois', last, last - 25, 50) from t;
select is((select jsonb_array_length(pg_temp.said(today, 'invoices')) from t), 2, 'the statements due in the month, before today and after it');
select is((select pg_temp.said(today, 'out_total') from t), '105'::jsonb, 'what is certain: both, and what was paid until today');
select is((select pg_temp.said(today, 'left') from t), '-5'::jsonb, 'what is left is of that alone');
select is((select pg_temp.said(today, 'total') from t), (select to_jsonb(105 + 3 * (last - today)) from t), 'the total has the forecast too');
select is((select pg_temp.said(today, 'missing') from t), '[]'::jsonb, 'nothing is said to be missing before the month is over');
select pg_temp.card('Mao', m1, 6), pg_temp.card('Mao, fora', m0, 60) from t;
select is((select pg_temp.said(today, 'forecast', 'other_cards') from t), '{"total": 0, "items": 0}'::jsonb, 'a purchase with no bank of the month before: in no figure, as every bank has its statement');
delete from public.statement_imports where id = pg_temp.id(82);
select pg_temp.statement(83, 'Banco Dois', m1, m1, 50) from t;
select is((select pg_temp.said(today, 'forecast', 'other_cards') from t), '{"total": 6, "items": 1}'::jsonb, 'foreseen while the statement of a bank is still to come');
select pg_temp.cost('Teste Agua', 'pix'), pg_temp.cost('Teste Luz', 'pix');
select pg_temp.paid('Teste Agua', m1, 70), pg_temp.paid('Teste Luz', m1, 80), pg_temp.paid('Teste Luz', m0, 81) from t;
select is((select pg_temp.said(today, 'forecast', 'direct_recurring') from t), '{"total": 70, "items": 1}'::jsonb, 'a cost of every month not launched yet in this one, by its average; the one launched is not');

-- 10. A card that was given up: the last statement of its bank was due on the day before the third month back. That of the
-- card in use was due on the first day of that month. Each closes ten days before it is due.
select pg_temp.clear();
select pg_temp.statement(101, 'Banco Largado', m3 - 1, m3 - 11, 90) from t;
select pg_temp.card('Na fatura', m3 - 12, 90, 'Banco Largado', '1010', 101) from t;
-- What is left of it, on the first day of a month: before its closing, so due in that same month.
select pg_temp.card('Parcela', m0, 1000, 'Banco Largado', '1010'), pg_temp.card('Parcela', '2091-02-01', 2000, 'Banco Largado', '1010') from t;
select pg_temp.card('Sem banco', m1, 7), pg_temp.card('Sem banco', '2091-01-15', 8) from t;
select pg_temp.cost('Teste Filmes', 'credit_card');
select pg_temp.card('Teste Filmes', m2, 40, 'Banco Largado', '1010') from t;
select is((select pg_temp.ahead(today) from t), '- | 7/1 | 40/1 | 0/0 | 0/0 | 47', 'only a bank given up: none is expected and none has a statement in the month, so it is open, and the rows of that bank are not in it');
select is(pg_temp.ahead('2091-02-01'), '- | 8/1 | 40/1 | 0/0 | 0/0 | 48', 'nor in a month to come, which is open too');
select is((select pg_temp.lacks(today) from t), '-', 'and it is not said to lack one');

select pg_temp.statement(102, 'Banco Uso', m3, m3 - 10, 80) from t;
select pg_temp.card('Na fatura', m3 - 11, 80, 'Banco Uso', '2020', 102) from t;
-- On the first day of the month before: before the closing, so due a month later.
select pg_temp.card('Parcela', m1, 5, 'Banco Uso', '2020'), pg_temp.card('Parcela', '2091-01-01', 6, 'Banco Uso', '2020'), pg_temp.card('Parcela', '2101-04-01', 9, 'Banco Uso', '2020') from t;
select is((select pg_temp.ahead(today) from t), 'Banco Uso 5/1 | 7/1 | 40/1 | 0/0 | 0/0 | 52', 'a bank whose last statement was due three months back is expected in the current month');
select is(pg_temp.ahead('2091-02-01'), 'Banco Uso 6/1 | 8/1 | 40/1 | 0/0 | 0/0 | 54', 'and in one to come');
select is(pg_temp.ahead('2101-05-01'), 'Banco Uso 9/1 | 0/0 | 40/1 | 0/0 | 0/0 | 49', 'however far');
select is(pg_temp.ahead('2101-06-01'), '- | 0/0 | 40/1 | 0/0 | 0/0 | 40', 'and it keeps a month open with no row of its own');

-- A past month looks three months each way, as before.
select is((select pg_temp.lacks(m3) from t), 'Banco Largado 0/1', 'in the month after its last statement the bank given up is named');
select is((select pg_temp.lacks(m1) from t), 'Banco Largado 0/1, Banco Uso 0/1', 'and three months after it, still');
update public.statement_imports set (invoice_due_on, invoice_closed_on) = (select (m3 - interval '1 month')::date - 1, (m3 - interval '1 month')::date - 11 from t) where id = pg_temp.id(101);
select is((select pg_temp.lacks(m1) from t), 'Banco Uso 0/1', 'four months after it, no longer');
select is((select pg_temp.said(m1, 'forecast') from t), 'null'::jsonb, 'and nothing is estimated for a past month');
update public.statement_imports set (invoice_due_on, invoice_closed_on) = (select m3 - 1, m3 - 11 from t) where id = pg_temp.id(101);

-- The statement of the bank in use comes: nothing else is waited for.
select pg_temp.statement(103, 'Banco Uso', m0, m0 - 10, 85) from t;
select pg_temp.card('Na fatura', m1, 85, 'Banco Uso', '2020', 103) from t;
select is((select pg_temp.ahead(today) from t), '- | 0/0 | 0/0 | 0/0 | 0/0 | 0', 'the bank in use complete and the other given up: no invoice is foreseen, nor another purchase, nor a cost on a card');
select is((select pg_temp.foreseen(today) from t), '0 adds up', 'and in one figure, none');
select is((select pg_temp.said(today, 'total') from t), '85'::jsonb, 'the total is that of the statement');
select is(pg_temp.ahead('2091-02-01'), 'Banco Uso 6/1 | 8/1 | 40/1 | 0/0 | 0/0 | 54', 'a month to come still waits for it');
select pg_temp.statement(104, 'Banco Uso', '2091-02-01', '2091-01-22', 86);
select is(pg_temp.ahead('2091-02-01'), '- | 0/0 | 0/0 | 0/0 | 0/0 | 0', 'until it has come for that month too');
-- One of the bank given up comes after all.
select pg_temp.statement(105, 'Banco Largado', m0, m0 - 10, 1) from t;
select is((select pg_temp.ahead('2091-02-01')), 'Banco Largado 2000/1 | 8/1 | 40/1 | 0/0 | 0/0 | 2048', 'a new statement of the bank given up, and it is expected again');

-- 11. The invoices foreseen, in one figure.
select pg_temp.clear();
select is(pg_temp.foreseen('2091-02-01'), '0 adds up', 'nothing known: zero');
select is((select string_agg(k, ' ' order by k) from jsonb_object_keys(pg_temp.said('2091-02-01', 'forecast')) k), 'card_recurring cards cards_total direct_later direct_recurring other_cards total', 'the forecast has the keys it had, and that one');
select is(pg_temp.said('2001-06-01', 'forecast'), 'null'::jsonb, 'a past month has none');
select pg_temp.cost('Teste Filmes', 'credit_card'), pg_temp.cost('Teste Agua', 'pix');
select pg_temp.card('Teste Filmes', m2, 40.40), pg_temp.paid('Teste Agua', m1, 70.07) from t;
select pg_temp.statement(111, 'Banco Um', m2, m2 - 10, 1), pg_temp.statement(112, 'Banco Dois', m2, m2 - 10, 2) from t;
select pg_temp.card('Na fatura', m2 - 11, 1, 'Banco Um', '1111', 111), pg_temp.card('Na fatura', m2 - 11, 2, 'Banco Dois', '2222', 112) from t;
select pg_temp.card('Do mes', m1, 100.10, 'Banco Um', '1111'), pg_temp.card('Do mes', m1, 20.20, 'Banco Dois', '2222'), pg_temp.card('Mao', m1, 3.30) from t;
select pg_temp.card('Do mes', '2091-01-01', 200.20, 'Banco Um', '1111'), pg_temp.card('Do mes', '2091-01-01', 30.30, 'Banco Dois', '2222'), pg_temp.card('Mao', '2091-01-31', 4.40);
select pg_temp.paid('Ja lancado', '2091-02-10', 500.05);
select pg_temp.paid('Ainda vem', d::date, 3) from t, generate_series(today + 1, last, interval '1 day') d;
select is(pg_temp.ahead('2091-02-01'), 'Banco Um 200.2/1, Banco Dois 30.3/1 | 4.4/1 | 40.4/1 | 500.05/1 | 70.07/1 | 845.42', 'a month to come with something in every part');
select is(pg_temp.foreseen('2091-02-01'), '275.3 adds up', 'its invoices: the banks, the other purchases and the costs on a card, and nothing paid with no card');
select is(pg_temp.said('2091-02-01', 'total'), '845.42'::jsonb, 'the total of the month is as it was');
select is((select pg_temp.ahead(today) from t), (select format('Banco Um 100.1/1, Banco Dois 20.2/1 | 3.3/1 | 40.4/1 | %s/%s | 70.07/1 | %s', 3 * (last - today), last - today, 234.07 + 3 * (last - today)) from t), 'the current month, too');
select is((select pg_temp.foreseen(today) from t), '164 adds up', 'its invoices still to come');
select pg_temp.statement(113, 'Banco Um', m0, m0 - 10, 99.90) from t;
select pg_temp.card('Na fatura', m1, 99.90, 'Banco Um', '1111', 113) from t;
select is((select pg_temp.foreseen(today) from t), '63.9 adds up', 'one statement of two has come: what is foreseen is the rest');
select is((select pg_temp.said(today, 'invoices_total') from t), '99.90'::jsonb, 'and what came stands by itself');
select pg_temp.card('Estorno', m1, -80, 'Banco Dois', '2222') from t;
select is((select pg_temp.foreseen(today) from t), '-16.1 adds up', 'a refund larger than the rest: below zero, as it is');

select * from finish();
rollback;
