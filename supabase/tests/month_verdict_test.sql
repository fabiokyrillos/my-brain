-- The verdict of a month and the months in a row (migrations 20261226130645_phase46_month_verdict.sql and 20261226145708_phase47_month_series.sql), on invented rows, with a day of the check's own.
-- Run against the local stack: npx supabase test db
begin;
select plan(112);
create or replace function public.finance_today() returns date language sql stable set search_path = '' as $$ select date '2031-05-17' $$;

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
create function pg_temp.statement(n integer, bank text, due date, closed date default null, total numeric default null) returns void language sql as $$
  insert into public.statement_imports (id, bank, invoice_due_on, invoice_closed_on, invoice_total, created_at) values (pg_temp.id(n), bank, due, closed, total, timestamptz '2031-01-01 00:00:00Z' + make_interval(secs => n))
$$;
create function pg_temp.card(on_day date, amount numeric, bank text default null, card text default null, n integer default null) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method, bank, card_last4, import_id)
  values ('expense', on_day, 'Compra', amount, pg_temp.id(0), 'credit_card', bank, card, pg_temp.id(n))
$$;
create function pg_temp.paid(on_day date, amount numeric, what text default 'Pago') returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method) values ('expense', on_day, what, amount, pg_temp.id(0), 'pix')
$$;
create function pg_temp.came(on_day date, amount numeric) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id) values ('income', on_day, 'Entrada', amount, '00000000-0000-0000-0000-0000000000c2')
$$;
create function pg_temp.clear() returns void language sql as $$
  delete from public.transactions; delete from public.statement_imports; delete from public.recurring_costs
$$;
-- The records are complete until a day, as a member says it.
create function pg_temp.complete(d date) returns void language sql as $$ update public.finance_settings set records_complete_until = d, updated_by = auth.uid() $$;
-- One key, and some of them in one line.
create function pg_temp.v(m date, key text) returns jsonb language sql as $$ select public.month_verdict(m) -> key $$;
create function pg_temp.line(m date, variadic keys text[]) returns text language sql as $$
  select string_agg(coalesce(case when jsonb_typeof(a -> k) = 'number' then trim_scale((a ->> k)::numeric)::text else a ->> k end, '-'), ' | ' order by i)
  from public.month_verdict(m) a, unnest(keys) with ordinality u(k, i)
$$;
create function pg_temp.judged(m date) returns text language sql as $$ select pg_temp.line(m, 'left', 'verdict', 'verdict_why') $$;

-- 0. Who may run it.
select ok(has_function_privilege('authenticated', 'public.month_verdict(date)', 'execute'), 'a signed-in account may run month_verdict');
select ok(not has_function_privilege('anon', 'public.month_verdict(date)', 'execute'), 'anon may not');
select ok((select not p.prosecdef and p.provolatile = 's' from pg_proc p where p.oid = 'public.month_verdict(date)'::regprocedure), 'it reads as who calls it, and writes nothing');
set local role anon;
select throws_ok($$select public.month_verdict('2031-05-01')$$, '42501', null, 'anon is refused');
reset role;
set local role authenticated;
select pg_temp.sign_in('dead');
select throws_ok($$select public.month_verdict('2031-05-01')$$, '42501', 'only a member has an account', 'an account that is not a member is refused');
select pg_temp.sign_in('a1');
select throws_ok($$select public.month_verdict(null)$$, '22023', 'which month', 'no month: refused');
select pg_temp.complete('2031-04-30');

-- 1. Nothing at all: every key.
select is(public.month_verdict('2031-03-20'),
  '{"month": "2031-03-01", "today": "2031-05-17", "state": "past", "income_in": 0, "income_later": 0, "income_usual": null, "usual_months": [], "income_to_come": 0, "income_expected": 0, "out_paid": 0, "out_due": 0, "out_foreseen": 0, "out_expected": 0, "left_certain": 0, "left": 0, "verdict": null, "verdict_why": "nothing_out"}'::jsonb,
  'a past month with nothing, by any day of it');
select is(public.month_verdict('2031-05-31'),
  '{"month": "2031-05-01", "today": "2031-05-17", "state": "current", "income_in": 0, "income_later": 0, "income_usual": null, "usual_months": [], "income_to_come": 0, "income_expected": 0, "out_paid": 0, "out_due": 0, "out_foreseen": 0, "out_expected": 0, "left_certain": 0, "left": 0, "verdict": null, "verdict_why": "no_usual"}'::jsonb,
  'the current month with nothing');
select is(public.month_verdict('2031-06-01'),
  '{"month": "2031-06-01", "today": "2031-05-17", "state": "ahead", "income_in": 0, "income_later": 0, "income_usual": null, "usual_months": [], "income_to_come": 0, "income_expected": 0, "out_paid": 0, "out_due": 0, "out_foreseen": 0, "out_expected": 0, "left_certain": null, "left": 0, "verdict": null, "verdict_why": "ahead"}'::jsonb,
  'a month to come with nothing');

-- 2. Every key with something in it. Six settled months: 1000, 3000, 1200, 1100, 1500 and 1300, whose median is 1250.
select pg_temp.came(d, a) from (values ('2030-11-05'::date, 1000), ('2030-12-05', 3000), ('2031-01-05', 1200), ('2031-02-05', 1100), ('2031-03-05', 1499.50), ('2031-03-31', 0.50), ('2031-04-05', 1300)) x (d, a);
select pg_temp.statement(1, 'Banco Um', '2031-03-05', '2031-02-25', 400.10);
select pg_temp.paid('2031-03-10', 200.05), pg_temp.paid('2031-05-17', 30), pg_temp.paid('2031-05-18', 20), pg_temp.paid('2031-07-10', 500);
select pg_temp.came('2031-05-17', 400), pg_temp.came('2031-05-18', 300), pg_temp.came('2031-07-05', 100);
select is(public.month_verdict('2031-03-01'),
  '{"month": "2031-03-01", "today": "2031-05-17", "state": "past", "income_in": 1500, "income_later": 0, "income_usual": 1250, "usual_months": ["2030-11", "2030-12", "2031-01", "2031-02", "2031-03", "2031-04"], "income_to_come": 0, "income_expected": 1500, "out_paid": 600.15, "out_due": 0, "out_foreseen": 0, "out_expected": 600.15, "left_certain": 899.85, "left": 899.85, "verdict": "folgado", "verdict_why": null}'::jsonb,
  'a past month: what came in and what left, and nothing expected');
select pg_temp.statement(2, 'Banco Um', '2031-05-17', '2031-05-07', 100), pg_temp.statement(3, 'Banco Dois', '2031-05-18', '2031-05-08', 50), pg_temp.statement(4, 'Banco Um', '2031-07-20', '2031-07-10', 70);
select is(pg_temp.judged('2031-03-01'), '899.85 | - | missing', 'the same month once another bank has a statement near it, and none in it: no verdict');
select is(public.month_verdict('2031-05-01'),
  '{"month": "2031-05-01", "today": "2031-05-17", "state": "current", "income_in": 400, "income_later": 300, "income_usual": 1250, "usual_months": ["2030-11", "2030-12", "2031-01", "2031-02", "2031-03", "2031-04"], "income_to_come": 850, "income_expected": 1250, "out_paid": 130, "out_due": 50, "out_foreseen": 20, "out_expected": 200, "left_certain": 220, "left": 1050, "verdict": "folgado", "verdict_why": null}'::jsonb,
  'the current month: what is still to come in and to leave, and what is certain beside it');
select is(public.month_verdict('2031-07-01'),
  '{"month": "2031-07-01", "today": "2031-05-17", "state": "ahead", "income_in": 0, "income_later": 100, "income_usual": 1250, "usual_months": ["2030-11", "2030-12", "2031-01", "2031-02", "2031-03", "2031-04"], "income_to_come": 1250, "income_expected": 1250, "out_paid": 0, "out_due": 70, "out_foreseen": 500, "out_expected": 570, "left_certain": null, "left": 680, "verdict": null, "verdict_why": "ahead"}'::jsonb,
  'a month to come: a usual income, what is known to leave, and no verdict');
select pg_temp.sign_in('b1');
select is(pg_temp.line('2031-05-01', 'left', 'verdict'), '1050 | folgado', 'the other member reads the same');
select pg_temp.sign_in('a1');

-- 3. The usual income: the median of the last six settled months.
select pg_temp.clear();
create function pg_temp.usual(m date default '2031-05-01') returns text language sql as $$ select concat_ws(' | ', pg_temp.line(m, 'income_usual'), (select string_agg(right(x, 5), ' ') from jsonb_array_elements_text(pg_temp.v(m, 'usual_months')) x)) $$;
select pg_temp.came('2031-04-30', 100), pg_temp.came('2031-03-01', 200);
select is(pg_temp.usual(), '- | 31-03 31-04', 'two settled months: which they are, and no usual income');
select pg_temp.came('2031-02-10', 600);
select is(pg_temp.usual(), '200 | 31-02 31-03 31-04', 'three: the one in the middle');
select pg_temp.came('2030-12-10', 900);
select is(pg_temp.usual(), '200 | 30-12 31-01 31-02 31-03 31-04', 'five, with a month of nothing among them, which counts as zero');
select pg_temp.came('2030-11-10', 300);
select is(pg_temp.usual(), '250 | 30-11 30-12 31-01 31-02 31-03 31-04', 'six: between the two in the middle');
select pg_temp.came('2030-10-10', 5000);
select is(pg_temp.usual(), '250 | 30-11 30-12 31-01 31-02 31-03 31-04', 'a seventh, before them, is not looked at');
select is(pg_temp.usual('2030-11-01'), '250 | 30-11 30-12 31-01 31-02 31-03 31-04', 'the same whatever the month asked for: one that is over');
select is(pg_temp.usual('2032-02-01'), '250 | 30-11 30-12 31-01 31-02 31-03 31-04', 'and one to come');
select pg_temp.came('2031-05-01', 99999), pg_temp.came('2031-06-01', 99999);
select is(pg_temp.usual(), '250 | 30-11 30-12 31-01 31-02 31-03 31-04', 'the current month and one to come are never among them');
select pg_temp.complete('2031-12-31');
select is(pg_temp.usual(), '250 | 30-11 30-12 31-01 31-02 31-03 31-04', 'nor with the records said to be complete further on');
select pg_temp.complete('2031-03-31');
select is(pg_temp.usual(), '450 | 30-10 30-11 30-12 31-01 31-02 31-03', 'a month after the records are complete is not one of them: the six before it');
select pg_temp.complete('2030-11-30');
select is(pg_temp.usual(), '- | 30-10 30-11', 'complete until long ago: only two are left');
select pg_temp.complete('2030-09-30');
select is(pg_temp.usual(), '-', 'complete until before the first row: none');
select pg_temp.complete('2031-04-30');
select pg_temp.came('2031-03-02', 0.01);
select is(pg_temp.v('2031-05-01', 'income_usual'), '250.01'::jsonb, 'half a cent goes up: 200.01 and 300');
select pg_temp.clear();
select pg_temp.paid('2031-02-10', 5), pg_temp.came('2031-04-10', 700), pg_temp.came('2031-03-10', 500);
select is(pg_temp.usual(), '500 | 31-02 31-03 31-04', 'the first row may be an expense: its month is one with no income');

-- 4. What is still to come in: the larger of what is launched for later and what is missing for a usual month.
select pg_temp.clear();
create function pg_temp.coming(m date default '2031-05-01') returns text language sql as $$ select pg_temp.line(m, 'income_in', 'income_later', 'income_to_come', 'income_expected') $$;
select pg_temp.came(d, 1000) from (values ('2031-02-05'::date), ('2031-03-05'), ('2031-04-05')) x (d);
select is(pg_temp.coming(), '0 | 0 | 1000 | 1000', 'nothing came yet: all of a usual month');
select pg_temp.came('2031-05-17', 400);
select is(pg_temp.coming(), '400 | 0 | 600 | 1000', 'some of it came, today included: what is missing');
select pg_temp.came('2031-05-18', 250);
select is(pg_temp.coming(), '400 | 250 | 600 | 1000', 'less than that is launched for later: still what is missing');
select pg_temp.came('2031-05-31', 450);
select is(pg_temp.coming(), '400 | 700 | 700 | 1100', 'more than that is launched for later: what is launched');
select pg_temp.came('2031-05-02', 600);
select is(pg_temp.coming(), '1000 | 700 | 700 | 1700', 'a usual month came already: only what is launched');
delete from public.transactions where occurred_on > '2031-05-17';
select is(pg_temp.coming(), '1000 | 0 | 0 | 1000', 'and nothing launched: nothing');
select pg_temp.came('2031-05-03', 500);
select is(pg_temp.coming(), '1500 | 0 | 0 | 1500', 'more than a usual month came: nothing, and never less than nothing');
select is(pg_temp.coming('2031-04-01'), '1000 | 0 | 0 | 1000', 'a past month expects nothing');
select pg_temp.came('2031-03-06', -400), pg_temp.came('2031-05-06', -700);
select is(pg_temp.coming('2031-03-01'), '600 | 0 | 0 | 600', 'nor one that had less than a usual month');
select is(pg_temp.coming('2031-08-01'), '0 | 0 | 1000 | 1000', 'a month to come: a usual month');
select pg_temp.came('2031-08-31', 1000.01);
select is(pg_temp.coming('2031-08-01'), '0 | 1000.01 | 1000.01 | 1000.01', 'or what is launched for it, when that is more');
select pg_temp.complete('2031-03-31');
select is(pg_temp.coming('2031-08-01'), '0 | 1000.01 | 1000.01 | 1000.01', 'with no usual month: what is launched');
select is(pg_temp.coming('2031-09-01'), '0 | 0 | 0 | 0', 'and nothing, when nothing is');
select is(pg_temp.coming(), '800 | 0 | 0 | 800', 'the current month too');
select pg_temp.complete('2031-04-30');

-- 5. The verdict, at its edges: under zero, up to a tenth of what comes in, above it.
select pg_temp.clear();
select pg_temp.came(d, 1000) from (values ('2031-02-05'::date), ('2031-03-05'), ('2031-04-05')) x (d);
-- What was paid in a month becomes this much.
create function pg_temp.spend(on_day date, much numeric) returns void language sql as $$
  delete from public.transactions where kind = 'expense'; select pg_temp.paid(on_day, much)
$$;
select pg_temp.spend('2031-03-10', 1000.01);
select is(pg_temp.judged('2031-03-01'), '-0.01 | negativo | -', 'a past month: missing by one cent');
select pg_temp.spend('2031-03-10', 1000);
select is(pg_temp.judged('2031-03-01'), '0 | justo | -', 'exactly zero');
select pg_temp.spend('2031-03-10', 999.99);
select is(pg_temp.judged('2031-03-01'), '0.01 | justo | -', 'one cent over it');
select pg_temp.spend('2031-03-10', 900.01);
select is(pg_temp.judged('2031-03-01'), '99.99 | justo | -', 'one cent under a tenth');
select pg_temp.spend('2031-03-10', 900);
select is(pg_temp.judged('2031-03-01'), '100 | justo | -', 'exactly a tenth');
select pg_temp.spend('2031-03-10', 899.99);
select is(pg_temp.judged('2031-03-01'), '100.01 | folgado | -', 'one cent over a tenth');
select pg_temp.spend('2031-05-10', 1000.01);
select is(pg_temp.judged('2031-05-01'), '-0.01 | negativo | -', 'the current month, with the income that is expected: missing by one cent');
select pg_temp.spend('2031-05-10', 1000);
select is(pg_temp.judged('2031-05-01'), '0 | justo | -', 'exactly zero');
select pg_temp.spend('2031-05-10', 900);
select is(pg_temp.judged('2031-05-01'), '100 | justo | -', 'exactly a tenth');
select pg_temp.spend('2031-05-10', 899.99);
select is(pg_temp.judged('2031-05-01'), '100.01 | folgado | -', 'one cent over a tenth');
select pg_temp.spend('2031-05-20', 900);
select is(pg_temp.judged('2031-05-01'), '100 | justo | -', 'what is only foreseen to leave counts as well');
select is(pg_temp.line('2031-05-01', 'left_certain'), '0', 'and is not in what is certain');
select pg_temp.came('2031-05-06', 1100);
select is(pg_temp.judged('2031-05-01'), '200 | folgado | -', 'the tenth is of what comes in, 110, and not of a usual month');
select pg_temp.clear();
select pg_temp.came('2031-03-05', 100.05), pg_temp.paid('2031-03-10', 90.04);
select is(pg_temp.judged('2031-03-01'), '10.01 | justo | -', 'a tenth with half a cent goes up: 10.01 of 100.05');
select pg_temp.paid('2031-03-11', -0.01);
select is(pg_temp.judged('2031-03-01'), '10.02 | folgado | -', 'and one cent more is over it');

-- 6. Why there is no verdict; the figures are there all the same.
select pg_temp.clear();
select pg_temp.came(d, 1000) from (values ('2031-01-05'::date), ('2031-02-05'), ('2031-03-05'), ('2031-04-05')) x (d);
select pg_temp.statement(11, 'Banco Um', '2031-02-10', '2031-02-01', 300), pg_temp.statement(12, 'Banco Um', '2031-04-10', '2031-04-01', 300);
select is(pg_temp.judged('2031-03-01'), '1000 | - | missing', 'a past month that lacks a statement');
select is(pg_temp.judged('2031-04-01'), '700 | folgado | -', 'the month that has it is judged');
select pg_temp.statement(13, 'Banco Um', '2031-03-10', '2031-03-01', 950);
select is(pg_temp.judged('2031-03-01'), '50 | justo | -', 'and so is the other, once it comes');
delete from public.statement_imports where id = pg_temp.id(13);
delete from public.transactions where occurred_on = '2031-03-05';
select is(pg_temp.judged('2031-03-01'), '0 | - | missing', 'one that lacks a statement and an income lacks the statement');
select is(pg_temp.judged('2031-01-01'), '1000 | - | missing', 'three months before the next ones it is missing too');
select pg_temp.clear();
select pg_temp.came(d, 1000) from (values ('2031-02-05'::date), ('2031-03-05'), ('2031-04-05')) x (d);
select pg_temp.paid('2031-06-10', 5000);
select is(pg_temp.judged('2031-06-01'), '-4000 | - | ahead', 'a month to come is not judged, not even one that would lack money');
select pg_temp.complete('2031-03-31');
select is(pg_temp.judged('2031-06-01'), '-5000 | - | ahead', 'nor with no usual month');
select pg_temp.came('2031-05-05', 800), pg_temp.paid('2031-05-06', 300);
select is(pg_temp.judged('2031-05-01'), '500 | - | no_usual', 'the current month with no usual month to go by, though something came in');
select pg_temp.paid('2031-03-06', 1);
select is(pg_temp.judged('2031-03-01'), '999 | folgado | -', 'a past month needs none');
select pg_temp.complete('2031-04-30');
select is(pg_temp.judged('2031-05-01'), '700 | folgado | -', 'with one it is judged');
select pg_temp.clear();
select pg_temp.paid(d, 10) from (values ('2031-02-05'::date), ('2031-03-05'), ('2031-04-05'), ('2031-05-05')) x (d);
select is(pg_temp.judged('2031-03-01'), '-10 | - | no_income', 'a past month in which nothing came in');
select is(pg_temp.line('2031-05-01', 'income_usual', 'left', 'verdict', 'verdict_why'), '0 | -10 | - | no_income', 'the current month, when a usual month has none');
select pg_temp.came('2031-05-06', -5);
select is(pg_temp.line('2031-05-01', 'income_to_come', 'income_expected', 'verdict_why'), '5 | 0 | no_income', 'an income given back is no income');

-- 7. An invoice on its day is paid; one that is due tomorrow is not.
reset role;
create function pg_temp.today_is(d date) returns void language plpgsql as $$
begin execute format('create or replace function public.finance_today() returns date language sql stable set search_path = '''' as %L', format('select %L::date', d)); end $$;
create function pg_temp.out_on(d date) returns text language plpgsql as $$
declare said text;
begin
  reset role; perform pg_temp.today_is(d); set local role authenticated;
  said := pg_temp.line('2031-05-01', 'state', 'out_paid', 'out_due', 'out_foreseen', 'out_expected');
  reset role; return said;
end $$;
delete from public.transactions; delete from public.statement_imports;
select pg_temp.statement(21, 'Banco Um', '2031-05-20', '2031-05-10', 300.30), pg_temp.statement(22, 'Banco Dois', '2031-05-31', '2031-05-21', 40), pg_temp.statement(23, 'Banco Tres', '2031-05-01', '2031-04-20', null);
select pg_temp.paid('2031-05-19', 7), pg_temp.paid('2031-05-21', 9);
select is(pg_temp.out_on('2031-05-19'), 'current | 7 | 340.3 | 9 | 356.3', 'the day before it is due: still to leave');
select is(pg_temp.out_on('2031-05-20'), 'current | 307.3 | 40 | 9 | 356.3', 'on its day: it left');
select is(pg_temp.out_on('2031-05-21'), 'current | 316.3 | 40 | 0 | 356.3', 'the day after: it left, and so did what was launched for that day');
select is(pg_temp.out_on('2031-05-30'), 'current | 316.3 | 40 | 0 | 356.3', 'the day before the last');
select is(pg_temp.out_on('2031-05-31'), 'current | 356.3 | 0 | 0 | 356.3', 'the last day: all of it left');
select is(pg_temp.out_on('2031-06-01'), 'past | 356.3 | 0 | 0 | 356.3', 'a month that is over has nothing to leave');
select is(pg_temp.out_on('2031-04-30'), 'ahead | 0 | 340.3 | 16 | 356.3', 'one to come has all of it to leave');

-- 8. Two years, month by month, against account_month: with statements (some with no total), refunds, purchases on cards, costs of every month, and rows after today.
select pg_temp.today_is('2031-05-17');
set local role authenticated;
select pg_temp.clear();
insert into public.recurring_costs (name, category_id, payment_method, is_active) values ('Teste Agua', pg_temp.id(0), 'pix', true), ('Teste Filmes', pg_temp.id(0), 'credit_card', true);
do $$
declare m date; i integer;
begin
  for i in 0..23 loop
    m := (date '2030-06-01' + make_interval(months => i))::date;
    perform pg_temp.came(m + 4, 4000 + i * 13.37), pg_temp.came(m + 19, (1 + i % 3) * 210.05);
    perform pg_temp.paid(m + (i * 5) % 28, 300.10 + i), pg_temp.paid(m + 27, 90.09 * (1 + i % 4)), pg_temp.paid(m + 2, case when i % 5 = 0 then -45.5 else 12.34 end);
    if i < 12 then perform pg_temp.paid(m + 8, 70.07 + i, 'Teste Agua'); end if;
    if i % 7 <> 3 then
      perform pg_temp.statement(100 + i, 'Banco Um', m + 9, m - 1, case when i % 6 = 2 then null else 800.80 + i * 7 end);
      perform pg_temp.card(m - 10, 800.80 + i * 7, 'Banco Um', '1111', 100 + i);
    end if;
    if i < 12 then perform pg_temp.statement(200 + i, 'Banco Dois', m + 21, m + 11, 150.15 + i); perform pg_temp.card(m + 5, 150.15 + i, 'Banco Dois', '2222', 200 + i); end if;
    perform pg_temp.card(m + 12, 33.33 + i, 'Banco Dois', '2222'), pg_temp.card(m + 13, 21.21);
  end loop;
end $$;
create temp table two_years on commit drop as
select m::date as m, public.month_verdict(m::date) as v, public.account_month(m::date) as a from generate_series('2030-06-01'::date, '2032-05-01'::date, interval '1 month') m;
create function pg_temp.n(j jsonb, k text) returns numeric language sql immutable as $$ select (j ->> k)::numeric $$;
select is((select string_agg(distinct v ->> 'state', ' ') from two_years), 'ahead current past', 'two years: months over, the current one and months to come');
select is((select count(*)::integer from two_years where pg_temp.n(v, 'out_expected') <> 0), 24, 'each has something that leaves');
select ok((select bool_or(pg_temp.n(v, 'out_foreseen') > 0) and bool_or(pg_temp.n(v, 'out_due') > 0) and bool_or((a ->> 'invoices_without_total')::integer > 0) and bool_or(jsonb_array_length(a -> 'missing') > 0) from two_years), 'some have a forecast, an invoice still due, one with no total, one that is missing');
select is((select string_agg(m::text, ' ') from two_years where pg_temp.n(v, 'out_expected') is distinct from pg_temp.n(a, 'total')), null, 'in every month what is expected to leave is the total of account_month');
select is((select string_agg(m::text, ' ') from two_years where pg_temp.n(v, 'out_paid') + pg_temp.n(v, 'out_due') is distinct from pg_temp.n(a, 'out_total')), null, 'what left and what is due are together its out_total');
select is((select string_agg(m::text, ' ') from two_years where v -> 'left_certain' is distinct from a -> 'left' or v -> 'income_in' is distinct from a -> 'income_total' or v -> 'state' is distinct from a -> 'state' or pg_temp.n(v, 'out_foreseen') is distinct from coalesce((a #>> '{forecast,total}')::numeric, 0)), null, 'what is certain, what came in, the state and the forecast are those of account_month');
select is((select string_agg(m::text, ' ') from two_years where pg_temp.n(v, 'left') is distinct from pg_temp.n(v, 'income_in') + pg_temp.n(v, 'income_to_come') - pg_temp.n(v, 'out_paid') - pg_temp.n(v, 'out_due') - pg_temp.n(v, 'out_foreseen')), null, 'and what is left is the income less what leaves');
select is((select string_agg(m::text, ' ') from two_years where (v ->> 'verdict' is null) = (v ->> 'verdict_why' is null)), null, 'each has a verdict, or why it has none, and never both');

-- 9. The months in a row are each month asked alone, in their order; over the same two years.
create function pg_temp.alone(from_month date, months integer) returns jsonb language sql as $$
  select jsonb_agg(public.month_verdict((from_month + make_interval(months => g))::date) order by g) from generate_series(0, months - 1) g
$$;
select is(public.month_series('2031-05-01', 1), pg_temp.alone('2031-05-01', 1), 'one month: an array of one');
select is(public.month_series('2030-11-01', 8), pg_temp.alone('2030-11-01', 8), 'eight, over the turn of a year');
select is(public.month_series('2030-06-01', 24), pg_temp.alone('2030-06-01', 24), 'twenty-four, over two');
select is(public.month_series('2030-11-30', 8), public.month_series('2030-11-01', 8), 'by any day of the first month: the 30th, though February has none');
select is((select string_agg(left(m ->> 'month', 7), ' ' order by i) from jsonb_array_elements(public.month_series('2030-11-15', 8)) with ordinality x (m, i)), '2030-11 2030-12 2031-01 2031-02 2031-03 2031-04 2031-05 2031-06', 'none is missing, and none comes twice');
select is((select string_agg(distinct m ->> 'income_usual', ' ') from jsonb_array_elements(public.month_series('2030-06-01', 24)) m), pg_temp.v('2031-05-01', 'income_usual') #>> '{}', 'the usual income is one, whatever the month');
select throws_ok($$select public.month_series('2031-05-01', 0)$$, '22023', 'between 1 and 24 months', 'no month: refused');
select throws_ok($$select public.month_series('2031-05-01', -1)$$, '22023', 'between 1 and 24 months', 'less than none: refused');
select throws_ok($$select public.month_series('2031-05-01', 25)$$, '22023', 'between 1 and 24 months', 'twenty-five: refused');
select throws_ok($$select public.month_series('2031-05-01', null)$$, '22023', 'between 1 and 24 months', 'nobody said how many: refused');
select throws_ok($$select public.month_series(null, 8)$$, '22023', 'from which month', 'nobody said from which: refused');
select pg_temp.sign_in('b1');
select is(public.month_series('2030-11-01', 8), pg_temp.alone('2030-11-01', 8), 'the other member reads the same');
select pg_temp.sign_in('dead');
select throws_ok($$select public.month_series('2031-05-01', 8)$$, '42501', 'only a member has an account', 'an account that is not a member is refused');
reset role;
select ok(has_function_privilege('authenticated', 'public.month_series(date, integer)', 'execute'), 'a signed-in account may run month_series');
select ok(not has_function_privilege('anon', 'public.month_series(date, integer)', 'execute'), 'anon may not');
select ok((select not p.prosecdef and p.provolatile = 's' from pg_proc p where p.oid = 'public.month_series(date, integer)'::regprocedure), 'it reads as who calls it, and writes nothing');
set local role anon;
select throws_ok($$select public.month_series('2031-05-01', 8)$$, '42501', null, 'anon is refused');
reset role;
set local role authenticated;
select pg_temp.sign_in('a1');

-- 10. A month from which nothing left and nothing is known to leave has no verdict; anything at all that leaves gives it one.
select pg_temp.clear();
select pg_temp.came(d, 1000) from (values ('2031-01-05'::date), ('2031-02-05'), ('2031-03-05'), ('2031-04-05')) x (d);
select is(pg_temp.judged('2031-03-01'), '1000 | - | nothing_out', 'a past month with only an income');
select is(pg_temp.judged('2031-05-01'), '1000 | - | nothing_out', 'the current one, before anything happened in it');
select pg_temp.came('2031-05-05', 400);
select is(pg_temp.judged('2031-05-01'), '1000 | - | nothing_out', 'and with only an income');
select is(pg_temp.judged('2031-06-01'), '1000 | - | ahead', 'one to come says what it said');
select pg_temp.paid('2031-03-10', 0.01), pg_temp.paid('2031-05-10', 0.01);
select is(pg_temp.judged('2031-03-01'), '999.99 | folgado | -', 'a past month with one expense, of a cent, is judged');
select is(pg_temp.judged('2031-05-01'), '999.99 | folgado | -', 'and so is the current one');
delete from public.transactions where kind = 'expense';
select pg_temp.paid('2031-05-20', 950);
select is(pg_temp.line('2031-05-01', 'out_paid', 'out_due', 'out_foreseen', 'left', 'verdict'), '0 | 0 | 950 | 50 | justo', 'the current one with only a forecast is judged');
delete from public.transactions where kind = 'expense';
select pg_temp.statement(31, 'Banco Um', '2031-05-25', '2031-05-15', 1200);
select is(pg_temp.judged('2031-05-01'), '-200 | negativo | -', 'or with only a statement still due');
delete from public.statement_imports;
select pg_temp.paid('2031-03-10', 80), pg_temp.paid('2031-03-11', -80);
select is(pg_temp.judged('2031-03-01'), '1000 | - | nothing_out', 'an expense given back whole is nothing that left');
select pg_temp.complete('2031-01-31');
select is(pg_temp.judged('2031-05-01'), '400 | - | no_usual', 'with no usual month that is still what it says');
select pg_temp.complete('2031-04-30');

select * from finish();
rollback;
