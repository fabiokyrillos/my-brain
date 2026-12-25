-- "Para arrumar" and the appointments of the calendar (migration 20261224234705_phase29_tidy_and_appointments.sql), on
-- invented rows. Run against the local stack: npx supabase test db
begin;
select plan(76);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name, timezone) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste', 'America/Recife'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bia Teste', 'Asia/Tokyo');
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Teste Um'),
  ('00000000-0000-0000-0000-0000000000c2', 'expense', 'Teste Dois'),
  ('00000000-0000-0000-0000-0000000000c3', 'expense', 'Teste Três'),
  ('00000000-0000-0000-0000-0000000000d1', 'income', 'Teste Entrada');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;
create function pg_temp.ids(variadic n integer[]) returns uuid[] language sql immutable as $$ select array_agg(pg_temp.id(x)) from unnest(n) x $$;
create function pg_temp.cat(c text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-0000000000' || c)::uuid $$;
-- A transaction, by its number: the numbers are also the order in which they were written.
create function pg_temp.add(n integer, what text, amount numeric, c text default 'c1', on_day date default '2031-05-10', sub uuid default null, payer text default null, part integer default null)
returns void language sql as $$
  insert into public.transactions (id, kind, occurred_on, description, amount, category_id, subcategory_id, payment_method, counterparty, installment_number, created_at)
  values (pg_temp.id(n), case when c like 'd%' then 'income' else 'expense' end, on_day, what, amount, pg_temp.cat(c), sub, case when c like 'd%' then null else 'pix' end, payer, part, '2031-06-01'::timestamptz + n * interval '1 minute')
$$;
-- The rows of a part, in the order of the function: "label items".
create function pg_temp.told(p text) returns text language sql stable as $$
  select coalesce(string_agg(f.label || ' ' || f.items, ', ' order by f.n), '') from (select r.*, row_number() over () n from public.finance_tidy() r) f where f.part = p
$$;
create function pg_temp.key_of(p text, l text) returns text language sql stable as $$ select key from public.finance_tidy() where part = p and label = l $$;
create function pg_temp.dismiss(p text, l text) returns void language sql volatile as $$ insert into public.tidy_dismissed (key) select pg_temp.key_of(p, l) $$;

-- Who may run what, and as whom.
select ok(not has_function_privilege('anon', 'public.finance_tidy()', 'execute'), 'finance_tidy: not for anon');
select ok(has_function_privilege('authenticated', 'public.finance_tidy()', 'execute'), 'finance_tidy: for who is signed in');
select ok(not has_function_privilege('anon', 'public.finance_tidy_count()', 'execute'), 'finance_tidy_count: not for anon');
select ok(has_function_privilege('authenticated', 'public.finance_tidy_count()', 'execute'), 'finance_tidy_count: for who is signed in');
select ok((select not bool_or(prosecdef) and bool_and(proconfig = array['search_path=""']) from pg_proc where oid in ('public.finance_tidy()'::regprocedure, 'public.finance_tidy_count()'::regprocedure)), 'both run as who asks, with no search path');
select ok(has_function_privilege('anon', 'public.calendar_feed(text)', 'execute'), 'calendar_feed: still for anon');
select ok((select prosecdef and proconfig = array['search_path=""'] from pg_proc where oid = 'public.calendar_feed(text)'::regprocedure), 'and still as its owner, with no search path');
select ok((select relrowsecurity from pg_class where oid = 'public.tidy_dismissed'::regclass), 'tidy_dismissed has row security');
select ok(not has_any_column_privilege('anon', 'public.tidy_dismissed', 'select, insert, update, references') and not has_table_privilege('anon', 'public.tidy_dismissed', 'select, insert, update, delete, truncate'), 'anon: nothing');
select ok(has_table_privilege('authenticated', 'public.tidy_dismissed', 'select') and has_table_privilege('authenticated', 'public.tidy_dismissed', 'insert') and has_table_privilege('authenticated', 'public.tidy_dismissed', 'delete'), 'signed in: reads, inserts and deletes');
select ok(not has_any_column_privilege('authenticated', 'public.tidy_dismissed', 'update') and not has_table_privilege('authenticated', 'public.tidy_dismissed', 'update, truncate'), 'and changes nothing');

set local role authenticated;
select pg_temp.sign_in('a1');
select is_empty('select 1 from public.finance_tidy()', 'no transaction: nothing');
select is(public.finance_tidy_count(), 0, 'and the count is 0, not null');

-- 1. A description in more than one way. The most used first; a tie goes to the one written first.
select pg_temp.add(1, 'Loja Azul', 1), pg_temp.add(2, 'loja azul', 2), pg_temp.add(3, 'Loja Azul', 3), pg_temp.add(4, '  LOJA   azul ', 4, on_day => '2031-05-01');
select pg_temp.add(5, 'feira livre', 5), pg_temp.add(6, 'Feira Livre', 6);
select pg_temp.add(7, 'Única', 7), pg_temp.add(8, 'Única', 8);
select is(pg_temp.told('spelling'), 'Loja Azul 4, feira livre 2', 'the largest first; one always written alike is not here');
select results_eq($$select key, kind, amount, day, category_id, category, ids from public.finance_tidy() where label = 'Loja Azul' and part = 'spelling'$$,
  $$values (null::text, 'expense', null::numeric, null::date, null::uuid, null::text, pg_temp.ids(4, 1, 2, 3))$$, 'a spelling: every transaction, by day; no key, no amount');
select is((select choices from public.finance_tidy() where label = 'Loja Azul' and part = 'spelling'),
  jsonb_build_array(
    jsonb_build_object('description', 'Loja Azul', 'items', 2, 'ids', to_jsonb(pg_temp.ids(1, 3))),
    jsonb_build_object('description', '  LOJA   azul ', 'items', 1, 'ids', to_jsonb(pg_temp.ids(4))),
    jsonb_build_object('description', 'loja azul', 'items', 1, 'ids', to_jsonb(pg_temp.ids(2)))), 'its ways, the most used first, each with its transactions');
select pg_temp.add(9, 'LOJA AZUL', 9, 'd1', payer => 'Alguém');
select is(pg_temp.told('spelling'), 'Loja Azul 4, feira livre 2', 'an income of the same words is another thing');
update public.transactions set description = 'Loja Azul' where id = any (pg_temp.ids(2, 4));
update public.transactions set description = 'Feira Livre' where id = pg_temp.id(5);
select is(pg_temp.told('spelling'), '', 'written alike: gone');
select is(public.finance_tidy_count(), 0, 'and nothing else asks to be put in order');
delete from public.transactions;

-- 2. A description in more than one category.
select pg_temp.add(11, 'Mercado', 1, 'c1'), pg_temp.add(12, 'Mercado', 2, 'c2'), pg_temp.add(13, 'mercado', 3, 'c2');
select pg_temp.add(14, 'Padaria', 4, 'c1'), pg_temp.add(15, 'Padaria', 5, 'c2'), pg_temp.add(16, 'Padaria', 6, 'c3'), pg_temp.add(17, 'Padaria', 7, 'c3');
select is(pg_temp.told('category'), 'Padaria 4, Mercado 3', 'in three and in two, whatever the capitals, the largest first');
select is((select choices from public.finance_tidy() where part = 'category' and label = 'Padaria'),
  jsonb_build_array(
    jsonb_build_object('category_id', pg_temp.cat('c3'), 'category', 'Teste Três', 'items', 2, 'ids', to_jsonb(pg_temp.ids(16, 17))),
    jsonb_build_object('category_id', pg_temp.cat('c2'), 'category', 'Teste Dois', 'items', 1, 'ids', to_jsonb(pg_temp.ids(15))),
    jsonb_build_object('category_id', pg_temp.cat('c1'), 'category', 'Teste Um', 'items', 1, 'ids', to_jsonb(pg_temp.ids(14)))), 'its categories, the most used first, then by name');
select results_eq($$select kind, amount, day, category_id, category, ids from public.finance_tidy() where part = 'category' and label = 'Mercado'$$,
  $$values ('expense', null::numeric, null::date, null::uuid, null::text, pg_temp.ids(11, 12, 13))$$, 'and every transaction');
select matches(pg_temp.key_of('category', 'Mercado'), '^category:expense:[0-9a-f]{32}:[0-9a-f]{32}$', 'its key');
select is(public.finance_tidy_count(), 3, 'the count is of every part: these two and one spelling');
select pg_temp.dismiss('category', 'Mercado');
select is(pg_temp.told('category'), 'Padaria 4', 'dismissed: gone');
select is(pg_temp.told('spelling'), 'Mercado 3', 'but its other part stays');
select is(public.finance_tidy_count(), 2, 'and the count follows');
select pg_temp.add(18, 'Mercado', 8, 'c2');
select is(pg_temp.told('category'), 'Padaria 4', 'one more in a category it was in: still dismissed');
select pg_temp.add(19, 'Mercado', 9, 'c3');
select is(pg_temp.told('category'), 'Mercado 5, Padaria 4', 'one more category: back');
delete from public.transactions where id = pg_temp.id(19);
select is(pg_temp.told('category'), 'Padaria 4', 'out of it again: as it was dismissed');
delete from public.tidy_dismissed;
select is(pg_temp.told('category'), 'Mercado 4, Padaria 4', 'the dismissal taken away: back, and equal ones by name');
delete from public.transactions;

-- 3. What may have been written twice.
select pg_temp.add(21, 'Farmácia', 10.50), pg_temp.add(22, 'farmácia ', 10.50);
select pg_temp.add(23, 'Táxi', 20), pg_temp.add(24, 'Táxi', 20), pg_temp.add(25, 'Táxi', 20);
select pg_temp.add(26, 'Táxi', 20, on_day => '2031-05-11'), pg_temp.add(27, 'Táxi', 20.01), pg_temp.add(28, 'Táxi', -20);
select is(pg_temp.told('duplicate'), 'Táxi 3, Farmácia 2', 'the same day, amount and words, whatever the capitals; another day, another amount and a refund are not');
select results_eq($$select kind, amount, day, category_id, category, ids from public.finance_tidy() where part = 'duplicate' and label = 'Táxi'$$,
  $$values ('expense', 20.00::numeric, '2031-05-10'::date, null::uuid, null::text, pg_temp.ids(23, 24, 25))$$, 'its amount, its day and every transaction, in the order they were written');
select is((select choices from public.finance_tidy() where part = 'duplicate' and label = 'Farmácia'),
  jsonb_build_array(
    jsonb_build_object('id', pg_temp.id(21), 'description', 'Farmácia', 'category', 'Teste Um', 'payment_method', 'pix'),
    jsonb_build_object('id', pg_temp.id(22), 'description', 'farmácia ', 'category', 'Teste Um', 'payment_method', 'pix')), 'each one as it is written');
select is(pg_temp.key_of('duplicate', 'Táxi'), 'duplicate:expense:2031-05-10:20.00:' || md5('táxi') || ':3', 'its key');
select pg_temp.dismiss('duplicate', 'Farmácia'), pg_temp.dismiss('duplicate', 'Táxi');
select is(pg_temp.told('duplicate'), '', 'dismissed: gone');
select pg_temp.add(29, 'Farmácia', 10.50, 'c2');
select is(pg_temp.told('duplicate'), 'Farmácia 3', 'a third equal one, in any category: back');
delete from public.transactions; delete from public.tidy_dismissed;
select pg_temp.add(31, 'Sofá', 100, part => 1), pg_temp.add(32, 'Sofá', 100, on_day => '2031-06-10', part => 2), pg_temp.add(33, 'Sofá', 100, on_day => '2031-07-10', part => 3);
select is(pg_temp.told('duplicate'), '', 'a purchase in instalments is not a repetition of itself');
select pg_temp.add(34, 'Sofá', 100, part => 1), pg_temp.add(35, 'Sofá', 100, on_day => '2031-06-10', part => 2), pg_temp.add(36, 'Sofá', 100, on_day => '2031-07-10', part => 3);
select is(pg_temp.told('duplicate'), 'Sofá 2', 'bought twice: one thing, by the first instalment of each');
select results_eq($$select ids from public.finance_tidy() where part = 'duplicate'$$, $$values (pg_temp.ids(31, 34))$$, 'and only those two');
select pg_temp.add(37, 'Sofá', 100, 'd1', payer => 'Alguém');
select is(pg_temp.told('duplicate'), 'Sofá 2', 'an income of the same day and amount is not one of them');
delete from public.transactions;
select pg_temp.add(38, 'Igual', 5, on_day => '2031-05-01'), pg_temp.add(39, 'Igual', 5, on_day => '2031-05-01'), pg_temp.add(40, 'Igual', 5, on_day => '2031-05-02'), pg_temp.add(41, 'Igual', 5, on_day => '2031-05-02');
select results_eq($$select day from public.finance_tidy() where part = 'duplicate'$$, $$values ('2031-05-02'::date), ('2031-05-01'::date)$$, 'as many of the same words: the latest day first');
delete from public.transactions;

-- 4. An income with nobody who paid.
select pg_temp.add(51, 'Aula', 100.10, 'd1'), pg_temp.add(52, 'aula', 200.20, 'd1', payer => '  '), pg_temp.add(53, 'Aula', 300, 'd1', payer => 'Pagador'), pg_temp.add(54, 'Venda', 50, 'd1'), pg_temp.add(55, 'Conta', 9);
select results_eq($$select label, items, amount, kind, day, category, choices, ids from public.finance_tidy() where part = 'payer'$$,
  $$values ('Aula', 2, 300.30::numeric, 'income', null::date, null::text, null::jsonb, pg_temp.ids(51, 52)), ('Venda', 1, 50.00::numeric, 'income', null::date, null::text, null::jsonb, pg_temp.ids(54))$$,
  'by description, with their sum: those with none and those with only spaces; no expense');
select is(pg_temp.key_of('payer', 'Venda'), 'payer:' || md5('venda'), 'its key');
select pg_temp.dismiss('payer', 'Aula');
select is(pg_temp.told('payer'), 'Venda 1', 'dismissed: gone');
select pg_temp.add(56, 'Aula', 1, 'd1');
select is(pg_temp.told('payer'), 'Venda 1', 'and one more of it stays out');
delete from public.transactions; delete from public.tidy_dismissed;

-- 5. An expense with no subcategory, where there are some.
insert into public.subcategories (id, category_id, name) values (pg_temp.id(901), pg_temp.cat('c1'), 'Uma'), (pg_temp.id(902), pg_temp.cat('c3'), 'Outra');
select pg_temp.add(61, 'Hotel', 10, 'c1'), pg_temp.add(62, 'HOTEL', 20, 'c1'), pg_temp.add(63, 'Hotel', 30, 'c1', sub => pg_temp.id(901)), pg_temp.add(64, 'Hotel', 40, 'c3'), pg_temp.add(65, 'Hotel', 50, 'c2'), pg_temp.add(66, 'Hotel', 60, 'd1', payer => 'Alguém');
select results_eq($$select label, items, amount, category_id, category, kind, choices, ids from public.finance_tidy() where part = 'subcategory'$$,
  $$values ('Hotel', 2, 30.00::numeric, pg_temp.cat('c1'), 'Teste Um', 'expense', null::jsonb, pg_temp.ids(61, 62)), ('Hotel', 1, 40.00::numeric, pg_temp.cat('c3'), 'Teste Três', 'expense', null::jsonb, pg_temp.ids(64))$$,
  'by category and description: not one that has it, nor one of a category with none, nor an income');
select results_eq($$select key from public.finance_tidy() where part = 'subcategory'$$, $$values ('subcategory:' || pg_temp.cat('c1') || ':' || md5('hotel')), ('subcategory:' || pg_temp.cat('c3') || ':' || md5('hotel'))$$, 'a key for each category');
insert into public.tidy_dismissed (key) values ('subcategory:' || pg_temp.cat('c1') || ':' || md5('hotel'));
select is((select string_agg(category, ',') from public.finance_tidy() where part = 'subcategory'), 'Teste Três', 'dismissed in one category, it stays in the other');
delete from public.tidy_dismissed;

-- The order of the parts, and that the count is that of the rows.
select pg_temp.add(67, 'Venda', 1, 'd1'), pg_temp.add(68, 'Hotel', 10, 'c1');
select results_eq($$select part from (select f.part, min(f.n) n from (select r.part, row_number() over () n from public.finance_tidy() r) f group by f.part) p order by n$$,
  $$values ('spelling'), ('category'), ('duplicate'), ('payer'), ('subcategory')$$, 'the parts, in their order');
select is(public.finance_tidy_count(), (select count(*)::integer from public.finance_tidy()), 'the count is that of the rows');
select isnt(public.finance_tidy_count(), 0, 'which there are');

-- The table: both members see the same; what is refused.
select pg_temp.dismiss('payer', 'Venda');
select results_eq('select created_by, created_at from public.tidy_dismissed', $$values ('00000000-0000-0000-0000-0000000000a1'::uuid, now())$$, 'who said it, and when');
select pg_temp.sign_in('b2');
select is(pg_temp.told('payer'), '', 'dismissed by one: gone for the other');
select throws_ok($$insert into public.tidy_dismissed (key) select key from public.tidy_dismissed$$, '23505', null, 'the same key once');
select throws_ok($$insert into public.tidy_dismissed (key) values ('1234567')$$, '23514', null, 'a key that is too short');
select throws_ok($$insert into public.tidy_dismissed (key) values (repeat('x', 201))$$, '23514', null, 'or too long');
select throws_ok($$insert into public.tidy_dismissed (key) values (null)$$, '23502', null, 'or none');
select throws_ok($$update public.tidy_dismissed set key = 'another key'$$, '42501', null, 'a row is not changed');
select pg_temp.sign_in('dead');
select is((select count(*)::integer from public.tidy_dismissed), 0, 'an account that is no member reads none');
select throws_ok($$insert into public.tidy_dismissed (key) values ('payer:of nobody')$$, '42501', null, 'writes none');
with gone as (delete from public.tidy_dismissed returning key) select is((select count(*)::integer from gone), 0, 'deletes none');
select is(public.finance_tidy_count(), 0, 'and has nothing to put in order');
select pg_temp.sign_in('b2');
with gone as (delete from public.tidy_dismissed returning key) select is((select count(*)::integer from gone), 1, 'the other member takes it away');
select is(pg_temp.told('payer'), 'Venda 1', 'and it is back');
set local role anon;
select throws_ok('select public.finance_tidy_count()', '42501', null, 'anon: refused');
select throws_ok('select * from public.finance_tidy()', '42501', null, 'the list too');
select throws_ok('select * from public.tidy_dismissed', '42501', null, 'and the table');

-- 6. The appointments in the calendar. The first member lives at -03:00, the other at +09:00.
reset role;
select set_config('request.jwt.claims', '', true);
insert into public.calendar_links (member_id, token_hash) values
  ('00000000-0000-0000-0000-0000000000a1', encode(sha256(convert_to(repeat('a', 64), 'UTF8')), 'hex')),
  ('00000000-0000-0000-0000-0000000000b2', encode(sha256(convert_to(repeat('b', 64), 'UTF8')), 'hex'));
create function pg_temp.meet(n integer, who text, shown text, at timestamptz, what text default 'Consulta', k text default 'appointment') returns void language sql as $$
  insert into public.entries (id, owner_id, visibility, kind, summary, raw_text, occurred_at) values (pg_temp.id(n), pg_temp.cat(who), shown, k, what, 'texto original', at)
$$;
create function pg_temp.met(who text) returns text language sql volatile as $$
  select coalesce(string_agg(ltrim(right(f.uid, 3), '0'), ',' order by f.n), '') from (select r.*, row_number() over () n from public.calendar_feed(repeat(who, 64)) r) f where f.kind = 'appointment'
$$;
select pg_temp.meet(701, 'a1', 'private', '2031-08-31 12:00-03'), pg_temp.meet(702, 'a1', 'household', '2031-08-31 10:30-03'), pg_temp.meet(703, 'b2', 'private', '2031-09-01 12:00+09'), pg_temp.meet(704, 'b2', 'household', '2031-09-01 12:00+09', '  '),
       pg_temp.meet(705, 'a1', 'private', now() - interval '30 days'), pg_temp.meet(706, 'a1', 'private', now() - interval '30 days' - interval '1 second'), pg_temp.meet(707, 'a1', 'private', '2031-08-31 12:00-03', k => 'event'), pg_temp.meet(708, 'b2', 'household', '2031-09-01 12:00-03');
set local role anon;
select is(pg_temp.met('a'), '701,702,704,705,708', 'the first: theirs and those of the house, from thirty days ago on; no other kind of record');
select is(pg_temp.met('b'), '702,703,704,708', 'the other: theirs and those of the house');
select results_eq($$select * from public.calendar_feed(repeat('a', 64)) where uid = 'appointment-' || pg_temp.id(701)$$,
  $$values ('appointment-' || pg_temp.id(701), 'appointment', 'Consulta', '2031-08-31'::date, '2031-09-01'::date, null::timestamptz, null::text, array[]::text[])$$, 'saved with no time: a whole day, no alert');
select results_eq($$select * from public.calendar_feed(repeat('a', 64)) where uid = 'appointment-' || pg_temp.id(702)$$,
  $$values ('appointment-' || pg_temp.id(702), 'appointment', 'Consulta', null::date, null::date, '2031-08-31 13:30:00+00'::timestamptz, null::text, array[]::text[])$$, 'with its time: a moment');
select results_eq($$select title, on_day, until_day, at_time from public.calendar_feed(repeat('a', 64)) where uid = 'appointment-' || pg_temp.id(704)$$,
  $$values ('texto original', '2031-09-01'::date, '2031-09-02'::date, null::timestamptz)$$, 'noon where its writer lives is a whole day for the first too; a blank summary is none');
select results_eq($$select on_day, at_time from public.calendar_feed(repeat('b', 64)) where uid = 'appointment-' || pg_temp.id(708)$$, $$values (null::date, '2031-09-01 15:00:00+00'::timestamptz)$$, 'noon somewhere else is a moment');
reset role;
insert into public.reminders (owner_id, title, due_at) values (pg_temp.cat('a1'), 'Lembrete', '2031-08-31 12:00-03');
insert into public.important_dates (title, event_date) values ('Data', '2031-08-31');
update public.entries set expires_on = '2031-12-31' where id = pg_temp.id(701);
select results_eq($$select kind, count(*)::integer from public.calendar_feed(repeat('a', 64)) group by kind order by kind$$,
  $$values ('appointment', 5), ('date', 1), ('expiry', 1), ('reminder', 1)$$, 'beside the others; an appointment that expires is both');
select results_eq($$select kind from public.calendar_feed(repeat('a', 64))$$, $$values ('appointment'), ('appointment'), ('appointment'), ('appointment'), ('appointment'), ('date'), ('expiry'), ('reminder')$$, 'in the order of the kinds');

select * from finish();
rollback;
