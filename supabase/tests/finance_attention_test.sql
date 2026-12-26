-- What asks for attention in a month (migrations 20261226165144_phase48_finance_attention.sql and 20261226185301_phase49_category_usual.sql), on invented rows, with a day of the check's own.
-- Run against the local stack: npx supabase test db
begin;
select plan(63);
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
  ('00000000-0000-0000-0000-000000000001', 'expense', 'Teste Mercado'),
  ('00000000-0000-0000-0000-000000000002', 'expense', 'Teste Lazer'),
  ('00000000-0000-0000-0000-0000000000c2', 'income', 'Teste Entrada');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.statement(n integer, bank text, due date, closed date default null) returns void language sql as $$
  insert into public.statement_imports (id, bank, invoice_due_on, invoice_closed_on, invoice_total) values (pg_temp.id(n), bank, due, closed, 100)
$$;
-- Every description is another, but where a test says one, so that nothing asks to be put in order by accident.
create sequence pg_temp.nth;
create function pg_temp.card(on_day date, bank text, amount numeric default 10) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method, bank)
  values ('expense', on_day, 'Compra ' || nextval('pg_temp.nth'), amount, pg_temp.id(0), 'credit_card', bank)
$$;
create function pg_temp.spent(on_day date, amount numeric, cat integer) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method) values ('expense', on_day, 'Gasto ' || nextval('pg_temp.nth'), amount, pg_temp.id(cat), 'pix')
$$;
create function pg_temp.cost(n integer, what text, day integer default null, method text default 'pix', active boolean default true) returns void language sql as $$
  insert into public.recurring_costs (id, name, category_id, due_day, amount_kind, payment_method, is_active) values (pg_temp.id(n), what, pg_temp.id(0), day, 'variable', method, active)
$$;
create function pg_temp.paid(what text, on_day date, amount numeric, method text default 'pix') returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, payment_method) values ('expense', on_day, what, amount, pg_temp.id(0), method)
$$;
create function pg_temp.cap(cat integer, amount numeric) returns void language sql as $$ insert into public.category_limits (category_id, monthly_limit) values (pg_temp.id(cat), amount) $$;
create function pg_temp.clear() returns void language sql as $$
  delete from public.transactions; delete from public.statement_imports; delete from public.recurring_costs; delete from public.category_limits
$$;
-- The kinds of a month in their order, and the item of one kind.
create function pg_temp.kinds(m date default '2031-05-01') returns text language sql as $$
  select coalesce(string_agg(x ->> 'kind', ' ' order by i), '-') from jsonb_array_elements(public.finance_attention(m) -> 'items') with ordinality u(x, i)
$$;
create function pg_temp.item(k text, m date default '2031-05-01') returns jsonb language sql as $$
  select x from jsonb_array_elements(public.finance_attention(m) -> 'items') x where x ->> 'kind' = k
$$;
-- One key of its rows, in their order.
create function pg_temp.each(k text, key text, m date default '2031-05-01') returns text language sql as $$
  select string_agg(r ->> key, ' | ' order by i) from jsonb_array_elements(pg_temp.item(k, m) -> 'rows') with ordinality u(r, i)
$$;
grant all on all sequences in schema pg_temp to authenticated;

-- 0. Who may run it.
select ok(has_function_privilege('authenticated', 'public.finance_attention(date)', 'execute'), 'a signed-in account may run it');
select ok(not has_function_privilege('anon', 'public.finance_attention(date)', 'execute'), 'anon may not');
select ok((select not p.prosecdef and p.provolatile = 's' from pg_proc p where p.oid = 'public.finance_attention(date)'::regprocedure), 'it reads as who calls it, and writes nothing');
set local role anon;
select throws_ok($$select public.finance_attention('2031-05-01')$$, '42501', null, 'anon is refused');
reset role;
set local role authenticated;
select pg_temp.sign_in('dead');
select throws_ok($$select public.finance_attention('2031-05-01')$$, '42501', 'only a member has an account', 'an account that is not a member is refused');
select pg_temp.sign_in('a1');
select throws_ok($$select public.finance_attention(null)$$, '22023', 'which month', 'no month: refused');

-- 1. Nothing at all.
select is(public.finance_attention('2031-03-20'), '{"month": "2031-03-01", "state": "past", "items": [], "count": 0}'::jsonb, 'a past month with nothing, by any day of it');
select is(public.finance_attention('2031-05-31'), '{"month": "2031-05-01", "state": "current", "items": [], "count": 0}'::jsonb, 'the current month with nothing');
select is(public.finance_attention('2031-06-01'), '{"month": "2031-06-01", "state": "ahead", "items": [], "count": 0}'::jsonb, 'a month to come with nothing');

-- 2. A statement that is missing: a past month only.
select pg_temp.statement(101, 'Banco Um', '2031-02-10'), pg_temp.statement(102, 'Banco Um', '2031-04-10'), pg_temp.statement(103, 'Banco Dois', '2031-02-12'), pg_temp.statement(104, 'Banco Dois', '2031-04-12');
select is(pg_temp.item('statement_missing', '2031-03-01'), '{"kind": "statement_missing", "count": 2, "banks": ["Banco Dois", "Banco Um"]}'::jsonb, 'two banks lack theirs: which, by name');
select is((public.finance_attention('2031-03-01') ->> 'count')::integer, 1, 'and they are one item');
select pg_temp.statement(105, 'Banco Um', '2031-03-10');
select is(pg_temp.item('statement_missing', '2031-03-01') -> 'banks', '["Banco Dois"]'::jsonb, 'one of them imported: the other alone');
select pg_temp.statement(106, 'Banco Dois', '2031-03-12');
select is(pg_temp.kinds('2031-03-01'), '-', 'both imported: nothing');
select is(pg_temp.kinds(), '-', 'the current month lacks both, and is not said to: they may still come');
select is(pg_temp.kinds('2031-06-01'), '-', 'nor is a month to come');
select pg_temp.clear();

-- 3. A limit that was passed: a month that is not over.
select pg_temp.cap(1, 100), pg_temp.cap(2, 50.50);
select pg_temp.spent('2031-05-03', 100, 1), pg_temp.spent('2031-05-03', 50.49, 2);
select is(pg_temp.kinds(), '-', 'at the limit, and a cent under it: not passed');
select pg_temp.spent('2031-05-04', 0.01, 1);
select is(pg_temp.item('limit_over'), jsonb_build_object('kind', 'limit_over', 'count', 1, 'rows', jsonb_build_array(jsonb_build_object('category_id', pg_temp.id(1), 'category', 'Teste Mercado', 'monthly_limit', 100, 'over_by', 0.01))), 'a cent over it: every key');
select pg_temp.spent('2031-05-28', 20.35, 2);
select is(pg_temp.each('limit_over', 'category'), 'Teste Lazer | Teste Mercado', 'what is launched for the rest of the month counts, and the one that passed the most is first');
select is(pg_temp.each('limit_over', 'over_by'), '20.34 | 0.01', 'by how much, to the cent');
select is((pg_temp.item('limit_over') ->> 'count')::integer, 2, 'how many');
select pg_temp.spent('2031-06-05', 130.10, 1), pg_temp.spent('2031-04-05', 900, 1);
select is(pg_temp.each('limit_over', 'over_by', '2031-06-01'), '30.10', 'a month to come: by what is launched for it');
select is(pg_temp.kinds('2031-04-01'), '-', 'a month that is over: never');
select pg_temp.clear();
select pg_temp.cap(1, 100), pg_temp.cap(2, 100), pg_temp.spent('2031-05-03', 110, 1), pg_temp.spent('2031-05-03', 110, 2);
select is(pg_temp.each('limit_over', 'category'), 'Teste Lazer | Teste Mercado', 'the same amount over: by name');
select pg_temp.clear();

-- 4. A cost of every month that was not launched: the current month only.
select pg_temp.cost(201, 'Aluguel Teste', 16), pg_temp.paid('Aluguel Teste', '2031-03-16', 1000), pg_temp.paid('Aluguel Teste', '2031-04-16', 1001);
select is(pg_temp.item('recurring_not_launched'), jsonb_build_object('kind', 'recurring_not_launched', 'count', 1, 'total', 1000.50, 'rows', jsonb_build_array(jsonb_build_object('id', pg_temp.id(201), 'name', 'Aluguel Teste', 'average', 1000.50, 'expected_day', 16))), 'its day was yesterday: every key');
select is(pg_temp.kinds('2031-04-01'), '-', 'never in a month that is over');
select is(pg_temp.kinds('2031-06-01'), '-', 'nor in one to come');
update public.recurring_costs set due_day = 17;
select is(pg_temp.kinds(), '-', 'its day is today: not yet');
update public.recurring_costs set due_day = 18;
select is(pg_temp.kinds(), '-', 'or tomorrow');
update public.recurring_costs set due_day = null;
select is(pg_temp.each('recurring_not_launched', 'expected_day'), '16', 'with no day of its own: that of the last payment');
select pg_temp.paid('Aluguel Teste', '2031-04-29', 1001);
select is(pg_temp.kinds(), '-', 'whose last payment was late in the month: not yet');
update public.recurring_costs set due_day = 5;
update public.recurring_costs set payment_method = 'credit_card';
select is(pg_temp.kinds(), '-', 'on a card: never, it comes with its statement');
update public.recurring_costs set payment_method = 'boleto_debit', is_active = false;
select is(pg_temp.kinds(), '-', 'paused: never');
update public.recurring_costs set is_active = true;
select is(pg_temp.kinds(), 'recurring_not_launched', 'active, by another way than the card: it is');
select pg_temp.paid('  aluguel teste ', '2031-05-02', 1001);
select is(pg_temp.item('recurring_not_launched'), null, 'launched in this month, whatever the capitals and the spaces: gone');
delete from public.transactions where occurred_on = '2031-05-02';
select is(pg_temp.kinds(), 'recurring_not_launched', 'the launch undone: back');
select pg_temp.paid('Aluguel Teste', '2031-05-18', 1001);
select is(pg_temp.kinds(), '-', 'launched for tomorrow, with its usual day past: it is launched');
update public.transactions set occurred_on = '2031-05-31', description = ' ALUGUEL teste' where occurred_on = '2031-05-18';
select is(pg_temp.item('recurring_not_launched'), null, 'or for the last day of the month, whatever the capitals and the spaces');
update public.transactions set occurred_on = '2031-06-01' where occurred_on = '2031-05-31';
select is(pg_temp.each('recurring_not_launched', 'name'), 'Aluguel Teste', 'for the next month only: nothing in this one, and it is listed');
update public.transactions set occurred_on = '2031-05-31', description = 'Aluguel Teste 2' where occurred_on = '2031-06-01';
select is(pg_temp.kinds(), 'recurring_not_launched', 'another expense of a later day is not it');
select pg_temp.clear();
select pg_temp.cost(202, 'Nova Teste', 3);
select is(pg_temp.kinds(), '-', 'never paid: with no history nothing is said');
select pg_temp.cost(203, 'Luz Teste', 4), pg_temp.cost(204, 'Agua Teste', 6), pg_temp.cost(205, 'Gas Teste', 8);
select pg_temp.paid('Luz Teste', '2031-04-04', 200.10), pg_temp.paid('Agua Teste', '2031-04-06', 90.05), pg_temp.paid('Gas Teste', '2031-04-08', 200.10);
select is(pg_temp.each('recurring_not_launched', 'name'), 'Gas Teste | Luz Teste | Agua Teste', 'several: the one that costs the most first, then by name');
select is((pg_temp.item('recurring_not_launched') ->> 'total')::numeric, 490.25, 'and what they cost together');
select is((pg_temp.item('recurring_not_launched') ->> 'count')::integer, 3, 'and how many');
select pg_temp.clear();

-- 5. A cost of every month that went up: the current month only.
select pg_temp.cost(206, 'Clube Teste', 28);
select pg_temp.paid('Clube Teste', '2031-03-02', 39.90), pg_temp.paid('Clube Teste', '2031-04-02', 39.90), pg_temp.paid('Clube Teste', '2031-05-02', 55.95);
select is(pg_temp.item('recurring_up'), jsonb_build_object('kind', 'recurring_up', 'count', 1, 'rows', jsonb_build_array(jsonb_build_object('id', pg_temp.id(206), 'name', 'Clube Teste', 'before_amount', 39.90, 'amount', 55.95, 'difference', 16.05))), 'up in this month: every key');
select is(pg_temp.kinds('2031-04-01') || pg_temp.kinds('2031-06-01'), '--', 'never of another month');
update public.transactions set amount = 30 where occurred_on = '2031-05-02';
select is(pg_temp.kinds(), '-', 'down: nothing to say');
update public.transactions set amount = 39.90 where occurred_on = '2031-05-02';
select is(pg_temp.kinds(), '-', 'the same price: nothing');
update public.transactions set amount = 55.95 where occurred_on >= '2031-04-01';
select pg_temp.paid('Clube Teste', '2031-02-02', 39.90);
select is(pg_temp.kinds(), '-', 'it went up in the month before: no longer said');
select pg_temp.clear();
select pg_temp.cost(207, 'Curso Teste', 28), pg_temp.cost(208, 'Jornal Teste', 28);
select pg_temp.paid(w, d, a) from (values ('Curso Teste', '2031-03-02'::date, 10), ('Curso Teste', '2031-04-02', 10), ('Curso Teste', '2031-05-02', 12), ('Jornal Teste', '2031-03-02', 20), ('Jornal Teste', '2031-04-02', 20), ('Jornal Teste', '2031-05-02', 25)) x (w, d, a);
select is(pg_temp.each('recurring_up', 'name'), 'Jornal Teste | Curso Teste', 'two: the one that went up the most first');
select pg_temp.clear();

-- 6. A card with no statement for months: the current month only.
select pg_temp.statement(107, 'Banco Um', '2031-01-31', '2031-01-20'), pg_temp.card('2031-02-01', 'Banco Um'), pg_temp.card('2031-05-17', 'Banco Um');
select is(pg_temp.item('card_stale'), '{"kind": "card_stale", "count": 1, "rows": [{"bank": "Banco Um", "last_due_on": "2031-01-31", "items": 2}]}'::jsonb, 'its last statement was due the day before the three months: every key');
select is(coalesce(pg_temp.item('card_stale', '2031-04-01'), pg_temp.item('card_stale', '2031-06-01')), null, 'never of another month');
select pg_temp.card('2031-05-18', 'Banco Um'), pg_temp.card('2031-01-31', 'Banco Um'), pg_temp.card('2031-03-01', 'Banco Dois'), pg_temp.card('2031-03-01', null);
select is(pg_temp.each('card_stale', 'items'), '2', 'a purchase of tomorrow, one before the three months, those of a bank with no statement and those of none are not counted');
update public.statement_imports set invoice_due_on = '2031-02-01';
select is(pg_temp.kinds(), '-', 'due the first day of the three months: a recent one');
update public.statement_imports set invoice_due_on = '2031-01-31';
select pg_temp.statement(108, 'Banco Um', '2031-04-10', '2031-04-01');
select is(pg_temp.kinds(), '-', 'a newer statement: no longer');
delete from public.statement_imports where id = pg_temp.id(108);
delete from public.transactions where occurred_on >= '2031-02-01' and bank = 'Banco Um';
select is(pg_temp.kinds(), '-', 'nothing bought with it in the last three months: a card that was given up');
select pg_temp.card('2031-02-01', 'Banco Um');
update public.statement_imports set invoice_closed_on = null;
select is(pg_temp.each('card_stale', 'items'), '1', 'with no closing day: what was bought after its due date');
select pg_temp.statement(109, 'Banco Alfa', '2030-10-10'), pg_temp.card('2031-03-05', 'Banco Alfa');
select is(pg_temp.each('card_stale', 'bank'), 'Banco Alfa | Banco Um', 'two: by name');
select pg_temp.clear();

-- 7. What to put in order: the current month only, and only how many.
select pg_temp.paid('Padaria Teste', '2031-04-02', 10), pg_temp.paid('padaria teste', '2031-04-03', 11);
select is(pg_temp.item('tidy'), jsonb_build_object('kind', 'tidy', 'count', public.finance_tidy_count()), 'how many, and nothing else');
select is(public.finance_tidy_count(), 1, 'which is one here');
select is(pg_temp.kinds('2031-04-01') || pg_temp.kinds('2031-06-01'), '--', 'never of another month');

-- 8. All together, in their order.
select pg_temp.cap(1, 100), pg_temp.spent('2031-05-03', 150, 1);
select pg_temp.cost(210, 'Escola Teste', 5), pg_temp.paid('Escola Teste', '2031-04-05', 700);
select pg_temp.cost(211, 'Musica Teste', 28), pg_temp.paid('Musica Teste', '2031-03-02', 20), pg_temp.paid('Musica Teste', '2031-04-02', 20), pg_temp.paid('Musica Teste', '2031-05-02', 22);
select pg_temp.statement(110, 'Banco Um', '2030-12-10'), pg_temp.card('2031-04-20', 'Banco Um');
select is(pg_temp.kinds(), 'limit_over recurring_not_launched recurring_up card_stale tidy', 'the current month: five kinds, always in this order');
select is((public.finance_attention('2031-05-01') ->> 'count')::integer, jsonb_array_length(public.finance_attention('2031-05-01') -> 'items'), 'count is that of the items');
select pg_temp.sign_in('b1');
select is(pg_temp.kinds(), 'limit_over recurring_not_launched recurring_up card_stale tidy', 'the other member reads the same');

select * from finish();
rollback;
