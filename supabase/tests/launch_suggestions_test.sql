-- What fills in a new transaction (migration 20261230024556_phase64_launch_suggestions.sql), on invented rows, with a day of the check's own.
-- Run against the local stack: npx supabase test db
begin;
select plan(46);
create or replace function public.finance_today() returns date language sql stable set search_path = '' as $$ select date '2031-05-17' $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste');
insert into public.categories (id, kind, name, is_active) values
  ('00000000-0000-0000-0000-000000000001', 'expense', 'Teste Mercado', true),
  ('00000000-0000-0000-0000-000000000002', 'expense', 'Teste Lazer', true),
  ('00000000-0000-0000-0000-000000000003', 'expense', 'Teste Antiga', false),
  ('00000000-0000-0000-0000-000000000009', 'income', 'Teste Entrada', true);
insert into public.subcategories (id, category_id, name) values ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000001', 'Teste Padaria');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.spent(what text, on_day date, cat integer default 1, how text default 'pix', of_bank text default null, sub integer default null, nth integer default null) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, subcategory_id, payment_method, bank, installment_number)
  values ('expense', on_day, what, 10, pg_temp.id(cat), pg_temp.id(sub), how, of_bank, nth)
$$;
create function pg_temp.came(what text, on_day date, who text, how text default null) returns void language sql as $$
  insert into public.transactions (kind, occurred_on, description, amount, category_id, counterparty, payment_method) values ('income', on_day, what, 10, pg_temp.id(9), who, how)
$$;
create function pg_temp.clear() returns void language sql as $$ delete from public.transactions $$;
-- The names that a text brings, in their order; and the one row of a text that brings one.
create function pg_temp.names(said text, of_kind text default 'expense', most integer default 5) returns text language sql as $$
  select coalesce(string_agg(s.name, ' | ' order by s.i), '-') from public.launch_suggestions(of_kind, said, most) with ordinality s(name, uses, last_on, category_id, subcategory_id, payment_method, bank, counterparty, i)
$$;
create function pg_temp.one(said text, of_kind text default 'expense') returns jsonb language sql as $$ select to_jsonb(s) from public.launch_suggestions(of_kind, said, 1) s $$;

-- 0. Who may run them.
select ok(has_function_privilege('authenticated', 'public.launch_suggestions(text, text, integer)', 'execute'), 'a signed-in account may ask for suggestions');
select ok(has_function_privilege('authenticated', 'public.launch_categories()', 'execute'), 'and for the categories');
select ok(not has_function_privilege('anon', 'public.launch_suggestions(text, text, integer)', 'execute'), 'anon may not ask for suggestions');
select ok(not has_function_privilege('anon', 'public.launch_categories()', 'execute'), 'nor for the categories');
select is((select count(*)::integer from pg_proc p where p.oid in ('public.launch_suggestions(text, text, integer)'::regprocedure, 'public.launch_categories()'::regprocedure) and not p.prosecdef and p.provolatile = 's'), 2, 'both read as who calls them, and write nothing');
set local role anon;
select throws_ok($$select * from public.launch_suggestions('expense', 'cafe')$$, '42501', null, 'anon is refused the suggestions');
select throws_ok($$select * from public.launch_categories()$$, '42501', null, 'and the categories');
reset role;

-- 1. Nothing launched.
set local role authenticated;
select pg_temp.sign_in('a1');
select is(pg_temp.names('caf'), '-', 'a household with nothing launched: no suggestion');
select is((select count(*)::integer from public.launch_categories()), 0, 'and no category');

-- 2. One name written in three ways is one.
select pg_temp.spent('Café da Praça', '2031-05-01'), pg_temp.spent('  cafe da praca ', '2031-05-03'), pg_temp.spent('CAFÉ DA PRAÇA', '2031-05-02');
select is((select count(*)::integer from public.launch_suggestions('expense', 'caf')), 1, 'three ways of writing it are one name');
select is(pg_temp.one('caf') ->> 'uses', '3', 'used three times');
select is(pg_temp.one('caf') ->> 'name', 'cafe da praca', 'written as the last time, with no spaces around it');
select is(pg_temp.one('caf') ->> 'last_on', '2031-05-03', 'and its last day');
select is(pg_temp.names('  CAFÉ da praça '), 'cafe da praca', 'found by the whole name, in any writing');
select is(pg_temp.names('praca'), 'cafe da praca', 'and by a word in the middle of it');
select is(pg_temp.names('caf', 'income'), '-', 'an expense is not suggested for an income');

-- 3. The usual wins over the last, and a tie goes to the last.
select pg_temp.clear();
select pg_temp.spent('Bar Teste', '2031-05-01', 1, 'credit_card', 'Banco Ipê', 11), pg_temp.spent('Bar Teste', '2031-05-02', 1, 'credit_card', 'Banco Ipê', 11), pg_temp.spent('Bar Teste', '2031-05-03', 2, 'pix');
select is(pg_temp.one('bar') ->> 'category_id', pg_temp.id(1)::text, 'the usual category wins over the last one');
select is(pg_temp.one('bar') ->> 'subcategory_id', pg_temp.id(11)::text, 'with its subcategory');
select is((pg_temp.one('bar') ->> 'payment_method') || ' ' || (pg_temp.one('bar') ->> 'bank'), 'credit_card Banco Ipê', 'and so does the usual way of paying, with its bank');
select pg_temp.spent('Bar Teste', '2031-05-04', 2, 'pix');
select is(pg_temp.one('bar') ->> 'category_id', pg_temp.id(2)::text, 'two and two: the category of the last');
select is(pg_temp.one('bar') -> 'subcategory_id', 'null'::jsonb, 'which had no subcategory');
select is((pg_temp.one('bar') ->> 'payment_method') || coalesce(pg_temp.one('bar') ->> 'bank', ' -'), 'pix -', 'and the way of paying of the last, with no bank');
select pg_temp.clear();
select pg_temp.spent('Bar Teste', d::date, 1) from generate_series('2031-01-01'::date, '2031-01-12', '1 day') d;
select pg_temp.spent('Bar Teste', d::date, 2) from generate_series('2031-02-01'::date, '2031-02-06', '1 day') d;
select is(pg_temp.one('bar') ->> 'category_id', pg_temp.id(2)::text, 'only the last ten uses say what is usual: six of them against twelve older ones');

-- 4. What is typed is letters, and at least two.
select pg_temp.clear();
select pg_temp.spent('Desconto 10% Teste', '2031-05-01'), pg_temp.spent('Loja_Teste', '2031-05-02'), pg_temp.spent('Loja Teste', '2031-05-03');
select is(pg_temp.names('10%'), 'Desconto 10% Teste', 'a % is a letter');
select is(pg_temp.names('%%'), '-', 'and stands for nothing else');
select is(pg_temp.names('a_t'), 'Loja_Teste', 'a _ is a letter');
select is(pg_temp.names('__'), '-', 'and stands for nothing else');
select is(pg_temp.names('l'), '-', 'one letter gives nothing');
select is(pg_temp.names(' l '), '-', 'nor one with spaces around it');
select is(pg_temp.names('') || pg_temp.names('   ') || pg_temp.names(null), '---', 'nor none at all');
select is(pg_temp.names('lo'), 'Loja Teste | Loja_Teste', 'two are enough, the last used first');

-- 5. The order, and how many.
select pg_temp.clear();
select pg_temp.spent('Super Mar', '2031-05-05'), pg_temp.spent('Tamara', '2031-05-06'), pg_temp.spent('Mar', '2031-04-01'), pg_temp.spent('Maria', '2031-05-01'), pg_temp.spent('Marta', '2031-05-02');
select is(pg_temp.names('mar'), 'Mar | Marta | Maria | Super Mar | Tamara', 'the name itself, those that begin so, those with a word that does, the others');
select is(pg_temp.names('mar', 'expense', 2), 'Mar | Marta', 'as many as asked for');
select is(pg_temp.names('mar', 'expense', 0), 'Mar', 'never fewer than one');

-- 6. What does not count.
select pg_temp.clear();
select pg_temp.spent('Sofá Teste', '2031-05-01', 1, 'credit_card', null, null, 1), pg_temp.spent('Sofá Teste', '2031-05-02', 2, 'credit_card', null, null, 2), pg_temp.spent('Sofá Teste', '2031-05-03', 2, 'credit_card', null, null, 3);
select is(pg_temp.one('sof') ->> 'uses', '1', 'a purchase in instalments is one use');
select is(pg_temp.one('sof') ->> 'category_id', pg_temp.id(1)::text, 'that of its first instalment');
select pg_temp.spent('Aluguel Teste', '2031-05-18');
select is(pg_temp.names('alu'), '-', 'a day to come does not count');
select pg_temp.spent('Aluguel Teste', '2031-05-17');
select is(pg_temp.one('alu') ->> 'uses', '1', 'today does');
select pg_temp.spent('Velho Teste', '2031-05-01', 3), pg_temp.spent('Velho Teste', '2031-05-02', 3), pg_temp.spent('Velho Teste', '2031-04-01', 2);
select is(pg_temp.one('vel') ->> 'category_id', pg_temp.id(2)::text, 'an inactive category is not suggested: the usual one of those in use');
select pg_temp.spent('Sumido Teste', '2031-05-01', 3);
select is((pg_temp.one('sum') -> 'category_id')::text || (pg_temp.one('sum') ->> 'payment_method'), 'nullpix', 'with no other there is no category, and the rest stays');

-- 7. An income.
select pg_temp.came('Freela Teste', '2031-04-01', 'Cliente Um', 'pix'), pg_temp.came('Freela Teste', '2031-05-01', 'Cliente Dois'), pg_temp.came('Freela Teste', '2031-05-02', null);
select is(pg_temp.one('fre', 'income') ->> 'counterparty', 'Cliente Dois', 'the last payer that was said');
select is(pg_temp.one('fre', 'income') ->> 'payment_method', 'pix', 'and the way of paying, when one was');

-- 8. The categories.
select pg_temp.clear();
select pg_temp.spent('A', '2031-05-01', 2), pg_temp.spent('B', '2031-05-02', 2), pg_temp.spent('C', '2031-05-01', 1), pg_temp.spent('D', '2030-11-19', 1), pg_temp.spent('E', '2031-05-01', 3), pg_temp.spent('E', '2031-05-01', 3), pg_temp.spent('E', '2031-05-01', 3), pg_temp.came('F', '2031-05-01', null);
select pg_temp.spent('G', '2030-11-18', 1), pg_temp.spent('G', '2031-05-18', 1), pg_temp.spent('G', '2031-05-01', 1, 'credit_card', null, null, 2);
select is((select string_agg(right(category_id::text, 1) || ':' || uses, ' ' order by i) from public.launch_categories() with ordinality c(category_id, uses, i)), '1:2 2:2 9:1', 'the active ones of the last 180 days until today, instalments once, the most used first');
select pg_temp.spent('H', '2031-05-01', 2);
select is((select right(category_id::text, 1) from public.launch_categories() limit 1), '2', 'one more use puts it first');

-- 9. Who is no member gets nothing.
select pg_temp.sign_in('dead');
select is(pg_temp.names('te') || pg_temp.names('fr', 'income'), '--', 'an account that is not a member gets no name');
select is((select count(*)::integer from public.launch_categories()), 0, 'and no category');

select * from finish();
rollback;
