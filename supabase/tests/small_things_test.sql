-- A purchase of no trip, the search of the conversations, and the subcategory of an imported row (migration
-- 20261225031830_phase31_small_things.sql), on invented rows. Run against the local stack: npx supabase test db
begin;
select plan(89);

create temp table t on commit drop as select public.finance_today() as today;
grant select on t to authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b1', 'Bruno Teste');
insert into public.countries (code, name, flag) values ('PT', 'Portugal', '🇵🇹') on conflict (code) do nothing;
insert into public.categories (kind, name) values ('expense', 'Viagens'), ('income', 'Viagens') on conflict do nothing;
insert into public.categories (id, kind, name) values
  ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Teste Um'),
  ('00000000-0000-0000-0000-0000000000c2', 'expense', 'Teste Dois');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;

-- Who may run each.
select ok(has_function_privilege('authenticated', 'public.set_purchase_no_trip(uuid, boolean)', 'execute'), 'a signed-in account may run set_purchase_no_trip');
select ok(not has_function_privilege('anon', 'public.set_purchase_no_trip(uuid, boolean)', 'execute'), 'anon may not');
select ok(has_function_privilege('authenticated', 'public.set_purchase_trip(uuid, uuid)', 'execute'), 'a signed-in account may run set_purchase_trip');
select ok(not has_function_privilege('anon', 'public.set_purchase_trip(uuid, uuid)', 'execute'), 'anon may not');
select ok(has_function_privilege('authenticated', 'public.trip_purchases()', 'execute'), 'a signed-in account may run trip_purchases');
select ok(not has_function_privilege('anon', 'public.trip_purchases()', 'execute'), 'anon may not');
select ok(has_function_privilege('authenticated', 'public.talk_search(text, integer)', 'execute'), 'a signed-in account may run talk_search');
select ok(not has_function_privilege('anon', 'public.talk_search(text, integer)', 'execute'), 'anon may not');
select ok(has_function_privilege('authenticated', 'public.fold(text)', 'execute'), 'a signed-in account may run fold');
select ok(not has_function_privilege('anon', 'public.fold(text)', 'execute'), 'anon may not');
select ok(has_function_privilege('authenticated', 'public.statement_import_apply(text, date, text, jsonb, numeric, date)', 'execute'), 'a signed-in account may run statement_import_apply');
select ok(not has_function_privilege('anon', 'public.statement_import_apply(text, date, text, jsonb, numeric, date)', 'execute'), 'anon may not');

set local role authenticated;
select pg_temp.sign_in('a1');

-- 1. Of no trip.
insert into public.cities (id, name, country_code) values (pg_temp.id(61), 'Cidade Um', 'PT');
insert into public.trips (id, title) values (pg_temp.id(71), 'Teste uma'), (pg_temp.id(72), 'Teste outra');
insert into public.trip_stops (trip_id, city_id, starts_on, ends_on)
select pg_temp.id(v.trip), pg_temp.id(61), today + v.a, today + v.b from t, (values (71, -40, -30), (72, 20, 30)) v (trip, a, b);
create function pg_temp.buy(what text, days integer, installments integer default null, category text default 'Viagens', kind text default 'expense') returns void language sql as $$
  select 1 from public.add_transaction(kind, (select today + days from t), what, 60.60, (select c.id from public.categories c where c.kind = $5 and c.name = $4),
    case when kind = 'income' then null when installments is null then 'pix' else 'credit_card' end, installments, installments is not null)
$$;
select pg_temp.buy('Nos dias', -35);
select pg_temp.buy('Em seis', -35, 6);
select pg_temp.buy('A mao', -35);
select pg_temp.buy('Fora dos dias', -90);
select pg_temp.buy('Outra categoria', -35, null, 'Teste Um');
select pg_temp.buy('Entrada', -35, null, 'Viagens', 'income');
create function pg_temp.any_one(what text) returns uuid language sql as $$ select id from public.transactions where description = what order by occurred_on desc limit 1 $$;
create function pg_temp.of(what text) returns text language sql as $$ select concat_ws(' ', right(p.trip_id::text, 2), p.how) from public.trip_purchases() p where p.description = what $$;
-- What its rows say: how many, how many with the trip, how many of none.
create function pg_temp.rows(what text) returns text language sql as $$ select concat_ws(' ', count(*), count(trip_id), count(*) filter (where trip_none)) from public.transactions where description = what $$;
-- Everything of every row but what the two functions write.
create function pg_temp.rest() returns text language sql as $$ select md5(string_agg((to_jsonb(x) - array['trip_id', 'trip_none', 'updated_at'])::text, '|' order by x.id)) from public.transactions x $$;
create temp table was on commit drop as select pg_temp.rest() as rest;

select is((select count(*)::integer from public.transactions where trip_none), 0, 'a new transaction is not "of no trip"');
select public.set_purchase_trip(pg_temp.any_one('A mao'), pg_temp.id(72));
select is(pg_temp.of('A mao'), '72 linked', 'four ways: given by hand');
select is(pg_temp.of('Nos dias'), '71 dates', 'four ways: by its date');
select is(pg_temp.of('Fora dos dias'), '', 'four ways: in the days of no trip');
select is(public.set_purchase_no_trip(pg_temp.any_one('Nos dias')), 1, 'said to be of no trip: one row');
select is(pg_temp.of('Nos dias'), 'none', 'four ways: said to be of no trip');
select is(pg_temp.rows('Nos dias'), '1 0 1', 'and its row says so');
select is((select s.purchases::integer from public.trip_spend() s where s.trip_id = pg_temp.id(71)), 1, 'the trip no longer has it in its cost');
select is(public.set_purchase_no_trip(pg_temp.any_one('Nos dias'), false), 1, 'and back');
select is(pg_temp.of('Nos dias'), '71 dates', 'its date says it again');

select is(public.set_purchase_no_trip(pg_temp.any_one('Em seis')), 6, 'in six instalments: the six rows, from any of them');
select is(pg_temp.rows('Em seis'), '6 0 6', 'all of them');
select is(pg_temp.of('Em seis'), 'none', 'and the purchase is of no trip');
select is(public.set_purchase_trip(pg_temp.any_one('Em seis'), pg_temp.id(71)), 6, 'given by hand: the six');
select is(pg_temp.rows('Em seis'), '6 6 0', 'and it is no longer of no trip');
select is(pg_temp.of('Em seis'), '71 linked', 'but of the trip, by hand');
select is(public.set_purchase_no_trip(pg_temp.any_one('Em seis')), 6, 'of no trip from one given by hand: the six');
select is(pg_temp.rows('Em seis'), '6 0 6', 'the trip is taken back');
select is(public.set_purchase_trip(pg_temp.any_one('Em seis'), null), 6, 'taken back with no trip');
select is(pg_temp.of('Em seis'), '71 dates', 'it is of its date again, and not of none');

select is(public.set_purchase_no_trip(pg_temp.any_one('Fora dos dias')), 1, 'one in the days of no trip can be said to be of none too');
select is(pg_temp.of('Fora dos dias'), 'none', 'and says so');
select public.set_purchase_trip(pg_temp.any_one('Outra categoria'), pg_temp.id(71));
select is(pg_temp.of('Outra categoria'), '71 linked', 'one of another category, by hand');
select public.set_purchase_no_trip(pg_temp.any_one('Outra categoria'));
select is(pg_temp.of('Outra categoria'), null, 'and of none it is not listed');
select is(pg_temp.rest(), (select rest from was), 'nothing else of any row changed');

select throws_ok($$update public.transactions set trip_none = true where description = 'A mao'$$, '23514', null, 'of a trip by hand and of none at once: refused');
select throws_ok($$update public.transactions set trip_id = pg_temp.id(71) where description = 'Fora dos dias'$$, '23514', null, 'and the other way round');
select throws_ok($$select public.set_purchase_no_trip(pg_temp.any_one('Entrada'))$$, '22023', null, 'refused: an income');
select throws_ok($$select public.set_purchase_no_trip(pg_temp.id(999))$$, 'P0002', null, 'refused: a transaction that is not there');
select throws_ok($$select public.set_purchase_no_trip(pg_temp.any_one('Nos dias'), null)$$, '22023', null, 'refused: neither yes nor no');

select pg_temp.sign_in('b1');
select is(pg_temp.of('Fora dos dias'), 'none', 'the other member reads the same');
select is(public.set_purchase_no_trip(pg_temp.any_one('Nos dias')), 1, 'and says it of one');
select is(public.set_purchase_no_trip(pg_temp.any_one('Em seis')), 6, 'and of six');
select is(public.set_purchase_trip(pg_temp.any_one('Nos dias'), pg_temp.id(71)), 1, 'and gives one by hand');
create temp table one on commit drop as select pg_temp.any_one('Nos dias') as id;
select pg_temp.sign_in('dead');
select is_empty('select 1 from public.trip_purchases()', 'an account that is not a member: no purchase');
select throws_ok('select public.set_purchase_no_trip(id) from one', 'P0002', null, 'and it changes none');
select throws_ok('select public.set_purchase_trip(id, null) from one', 'P0002', null, 'by either');
set local role anon;
select throws_ok('select public.set_purchase_no_trip(null)', '42501', null, 'anon: refused');
select throws_ok('select public.trip_purchases()', '42501', null, 'anon: refused');
set local role authenticated;
select pg_temp.sign_in('a1');
select is(pg_temp.of('Nos dias'), '71 linked', 'nothing changed by them');

-- 2. The search. A conversation, its title and its messages, the first of each the person's.
reset role;
create function pg_temp.talk(n integer, who text, title text, said text[], channel text default 'app', first text default 'user') returns void language plpgsql as $$
begin
  insert into public.conversations (id, owner_id, channel, title, updated_at) values (pg_temp.id(n), ('00000000-0000-0000-0000-' || lpad(who, 12, '0'))::uuid, channel, title, '2001-01-01'::timestamptz + make_interval(mins => n));
  insert into public.messages (conversation_id, role, content, created_at)
  select pg_temp.id(n), case when (i % 2 = 1) = (first = 'user') then 'user' else 'assistant' end, x, '2001-01-01'::timestamptz + make_interval(mins => n, secs => i::integer) from unnest(said) with ordinality s (x, i);
end $$;
select pg_temp.talk(101, 'a1', 'Girassol amarelo', array['começo', 'resposta']);
select pg_temp.talk(102, 'a1', null, array['Quero uma AÇÃO rápida', 'Feito', 'outra acao agora', 'Certo']);
select pg_temp.talk(103, 'a1', 'Teste', array['oi', 'O avião sai às dez']);
select pg_temp.talk(104, 'a1', 'Teste', array[repeat('a', 100) || E' centopeia\n\n  ' || repeat('b', 200), 'ok']);
select pg_temp.talk(105, 'a1', 'Teste', array['desconto de 50% hoje', 'usa_underline', 'emoji 🎈 e "aspas" d''água']);
select pg_temp.talk(106, 'b1', 'Girassol do outro', array['ação', 'avião']);
select pg_temp.talk(107, 'a1', 'Girassol do WhatsApp', array['ação', 'avião'], 'whatsapp');
select pg_temp.talk(108, 'a1', 'Girassol sem pessoa', array['ação'], 'app', 'assistant');
insert into public.messages (conversation_id, role, content) values (pg_temp.id(101), 'tool', 'ferramenta secreta');
select pg_temp.talk(n, 'a1', 'Muitas ' || n, array['oi']) from generate_series(201, 255) n;
set local role authenticated;
select pg_temp.sign_in('a1');
create function pg_temp.found(words text) returns text language sql as $$ select string_agg(right(s.id::text, 3), ' ' order by s.updated_at desc) from public.talk_search(words) s $$;

select is(public.fold('ÁÀÂÃÄ éÈêË Íìîï ÓòôÕö ÚùûÜ Çç Ññ x1'), 'aaaaa eeee iiii ooooo uuuu cc nn x1', 'fold: small letters, no accents');
select is(length(public.fold('Ação 🎈')), length('Ação 🎈'), 'fold: as many characters as before');
select is(pg_temp.found('girassol'), '101', 'by the title: only the member''s own, of the app, that a person wrote in');
select is((select hit from public.talk_search('girassol')), null, 'the title alone has no piece');
select is(pg_temp.found('GIRASSOL AMA'), '101', 'whatever the capitals');
select is(pg_temp.found('acao'), '102', 'by a message, without the accents');
select is(pg_temp.found('Ação'), '102', 'and with them');
select is((select concat_ws('|', title, first, said, hit, extract(second from hit_at)::integer) from public.talk_search('AÇÃO')), 'Quero uma AÇÃO rápida|4|outra acao agora|3', 'its first words, how many messages, and the newest that has them');
select is(pg_temp.found('aviao'), '103', 'by an answer of the assistant');
select is((select hit from public.talk_search('centopeia')), '…' || repeat('a', 39) || ' centopeia ' || repeat('b', 107) || '…', 'a long one: a piece in one line, with the dots where it was cut');
select is(pg_temp.found('%'), null, 'one character: nothing');
select is(pg_temp.found(' a '), null, 'one character between spaces: nothing');
select is(pg_temp.found(''), null, 'no character: nothing');
select is(pg_temp.found(null), null, 'null: nothing');
select is(pg_temp.found('0%'), '105', '% is a character like any other');
select is(pg_temp.found('%%'), null, 'and stands for nothing else');
select is(pg_temp.found('a_u'), '105', '_ is a character like any other');
select is(pg_temp.found('__'), null, 'and stands for nothing else');
select is(pg_temp.found('🎈 e "as'), '105', 'an emoji and quotes');
select is(pg_temp.found('d''a'), '105', 'an apostrophe');
select is(pg_temp.found('ferramenta'), null, 'what a tool said is not searched');
select is((select count(*)::integer from public.talk_search('muitas')), 20, 'twenty, when nothing is said');
select is((select right(id::text, 3) from public.talk_search('muitas') limit 1), '255', 'the newest first');
select is((select count(*)::integer from public.talk_search('muitas', 21)), 21, 'as many as asked for');
select is((select count(*)::integer from public.talk_search('muitas', 500)), 50, 'at most fifty');
select is((select count(*)::integer from public.talk_search('muitas', 0)), 1, 'at least one');
select pg_temp.sign_in('b1');
select is(pg_temp.found('acao'), '106', 'the other member finds only theirs');
select pg_temp.sign_in('dead');
select is(pg_temp.found('acao'), null, 'an account that is not a member: nothing');
set local role anon;
select throws_ok($$select * from public.talk_search('acao')$$, '42501', null, 'anon: refused');
set local role authenticated;
select pg_temp.sign_in('a1');

-- 3. The subcategory of an imported row.
insert into public.subcategories (id, category_id, name) values
  (pg_temp.id(51), '00000000-0000-0000-0000-0000000000c1', 'Teste Sub'),
  (pg_temp.id(53), '00000000-0000-0000-0000-0000000000c2', 'Teste Sub');
create function pg_temp.import(variadic extra jsonb[]) returns uuid language sql as $$
  select public.statement_import_apply('Banco Teste', '2001-02-10', 'teste.csv',
    (select jsonb_agg('{"occurred_on": "2001-01-05", "amount": "30.00", "category_id": "00000000-0000-0000-0000-0000000000c1"}'::jsonb || x) from unnest(extra) x))
$$;
select pg_temp.import('{"description": "Sem nada"}', '{"description": "Vazia", "subcategory_id": ""}', '{"description": "Com uma", "subcategory_id": "00000000-0000-0000-0000-000000000051"}', '{"description": "Com tres", "installments": "3", "subcategory_id": "00000000-0000-0000-0000-000000000051"}');
create function pg_temp.subs(what text) returns text language sql as $$ select concat_ws(' ', count(*), count(*) filter (where subcategory_id = pg_temp.id(51)), count(subcategory_id)) from public.transactions where description = what $$;
select is(pg_temp.subs('Sem nada'), '1 0 0', 'a row that says none has none');
select is(pg_temp.subs('Vazia'), '1 0 0', 'nor one that says an empty one');
select is(pg_temp.subs('Com uma'), '1 1 1', 'a row that says one has it');
select is(pg_temp.subs('Com tres'), '3 3 3', 'every instalment of the purchase has it');
create temp table held on commit drop as select (select count(*) from public.transactions) as rows, (select count(*) from public.statement_imports) as imports, (select count(*) from public.installment_plans) as plans;
select throws_ok($$select pg_temp.import('{"description": "Boa"}', '{"description": "Errada", "subcategory_id": "00000000-0000-0000-0000-000000000053"}')$$, '23503', null, 'one of another category: refused');
select throws_ok($$select pg_temp.import('{"description": "Boa"}', '{"description": "Errada", "installments": "2", "subcategory_id": "00000000-0000-0000-0000-000000000099"}')$$, '23503', null, 'one that does not exist: refused');
select throws_ok($$select pg_temp.import('{"description": "Boa"}', '{"description": "Errada", "subcategory_id": "x"}')$$, '22P02', null, 'one that is no id: refused');
select is((select concat_ws(' ', (select count(*) from public.transactions), (select count(*) from public.statement_imports), (select count(*) from public.installment_plans))), (select concat_ws(' ', rows, imports, plans) from held), 'and nothing of the statement is written');

select * from finish();
rollback;
