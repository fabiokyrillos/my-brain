-- Local harness for brain_house.sql. Disposable Postgres only:
--   psql -v ON_ERROR_STOP=1 -f tests/brain_house_local.sql
\set ON_ERROR_STOP 1
drop schema if exists casa cascade;
drop schema if exists auth cascade;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
end $$;
create schema auth;
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated, anon;
create schema casa;
grant usage on schema casa to authenticated, anon;

create function casa.brain_fold(p_text text) returns text language sql immutable set search_path = '' as
  $$ select translate(lower(coalesce(p_text, '')), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn') $$;
create table casa.household_members (household_id uuid, user_id uuid, status text);
create function casa.get_user_household_id(_user_id uuid) returns uuid
  language sql stable security definer set search_path = 'casa' as
  $$ select household_id from casa.household_members where user_id = _user_id and status = 'active' limit 1 $$;
create table casa.shopping_lists (id uuid primary key default gen_random_uuid(), name text, status text, created_at timestamptz default now(), household_id uuid);
create table casa.shopping_list_items (list_id uuid, name text, category text, quantity text, estimated_price numeric, is_checked boolean, created_at timestamptz default now(), household_id uuid);
create table casa.destinations (id uuid primary key default gen_random_uuid(), name text, household_id uuid);
create table casa.destination_visits (id uuid primary key default gen_random_uuid(), destination_id uuid, start_date date, end_date date, household_id uuid);
create table casa.trip_checklist_items (visit_id uuid, title text, is_checked boolean, household_id uuid, category text);
create table casa.tips (destination_id uuid, title text, status text, is_must_see boolean, household_id uuid, priority text, cost text);
create table casa.important_dates (title text, event_date date, is_recurring boolean, category text, household_id uuid);
create table casa.recurring_costs (expense_name text, expense_category text, due_day int, cost_type text, is_active boolean, is_credit_card boolean, household_id uuid);
create table casa.meal_plans (date date, meal_type text, description text, household_id uuid);
create table casa.shared_notes (content text, is_done boolean, created_at timestamptz default now(), household_id uuid);
do $$ declare t text; begin
  foreach t in array array['shopping_lists','shopping_list_items','destinations','destination_visits','trip_checklist_items','tips','important_dates','recurring_costs','meal_plans','shared_notes'] loop
    execute format('alter table casa.%I enable row level security', t);
    execute format('create policy p on casa.%I for all to authenticated using (household_id = casa.get_user_household_id(auth.uid()))', t);
    execute format('grant all on casa.%I to authenticated', t);
  end loop;
end $$;

\set A '''aaaaaaaa-0000-0000-0000-000000000001'''
\set B '''bbbbbbbb-0000-0000-0000-000000000001'''
insert into casa.household_members values
  (:A,'aaaaaaaa-0000-0000-0000-0000000000aa','active'),
  (:B,'bbbbbbbb-0000-0000-0000-0000000000bb','active');

insert into casa.shopping_lists (id, name, status, household_id) values
  ('10000000-0000-0000-0000-000000000001','Semana','active',:A),
  ('10000000-0000-0000-0000-000000000002','Velha','completed',:A),
  ('10000000-0000-0000-0000-000000000003','De B','active',:B);
insert into casa.shopping_list_items (list_id, name, category, quantity, estimated_price, is_checked, household_id) values
  ('10000000-0000-0000-0000-000000000001','Arroz','Mercearia','2',12.50,false,:A),
  ('10000000-0000-0000-0000-000000000001','Sabão',null,null,null,false,:A),
  ('10000000-0000-0000-0000-000000000001','Leite','Laticínios','1',5,true,:A),
  ('10000000-0000-0000-0000-000000000002','Antigo',null,null,9,false,:A),
  ('10000000-0000-0000-0000-000000000003','Segredo',null,null,99,false,:B);

insert into casa.destinations (id, name, household_id) values
  ('20000000-0000-0000-0000-000000000001','Orlando',:A),
  ('20000000-0000-0000-0000-000000000002','Fortaleza',:A),
  ('20000000-0000-0000-0000-000000000003','Paris',:B);
insert into casa.destination_visits (id, destination_id, start_date, end_date, household_id) values
  ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','2027-02-10','2027-02-20',:A),
  ('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-000000000002','2026-12-01','2026-12-05',:A),
  ('30000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001','2026-05-01','2026-05-10',:A),
  ('30000000-0000-0000-0000-000000000004','20000000-0000-0000-0000-000000000003','2026-12-20','2026-12-22',:B);
insert into casa.trip_checklist_items (visit_id, title, is_checked, household_id) values
  ('30000000-0000-0000-0000-000000000001','Passaporte',true,:A),
  ('30000000-0000-0000-0000-000000000001','Seguro',false,:A),
  ('30000000-0000-0000-0000-000000000001','Câmbio',false,:A);
insert into casa.tips (destination_id, title, status, is_must_see, household_id) values
  ('20000000-0000-0000-0000-000000000001','Parque','want_to_go',true,:A),
  ('20000000-0000-0000-0000-000000000001','Outlet','been_there',false,:A),
  ('20000000-0000-0000-0000-000000000003','Torre','want_to_go',true,:B);

insert into casa.important_dates values
  ('Aniversário da Camila','1993-12-10',true,'aniversario',:A),
  ('Passou este ano','1990-03-01',true,'aniversario',:A),
  ('Evento único','2025-06-01',false,'outro',:A),
  ('De B','2000-12-04',true,'aniversario',:B);

insert into casa.recurring_costs values
  ('Internet','Casa',10,'fixed',true,false,:A),
  ('Streaming','Lazer',5,'fixed',true,true,:A),
  ('Luz','Casa',20,'variable',true,false,:A),
  ('Cancelado','Lazer',1,'fixed',false,false,:A),
  ('De B','x',1,'fixed',true,false,:B);

insert into casa.meal_plans values
  ('2026-12-03','jantar','Macarrão',:A), ('2026-12-10','almoco','Peixe',:A),
  ('2026-12-11','almoco','Fora da janela',:A), ('2026-12-02','jantar','Ontem',:A), ('2026-12-04','jantar','De B',:B);

insert into casa.shared_notes (content, is_done, created_at, household_id) values
  ('Comprar presente', false, '2026-12-01', :A), ('Feito', true, '2026-12-02', :A), ('De B', false, '2026-12-02', :B);

\i brain_house.sql

create function pg_temp.check(label text, ok boolean) returns void language plpgsql as
  $$ begin if not coalesce(ok, false) then raise exception 'FAILED: %', label; end if; raise notice 'ok: %', label; end $$;
\set ALL '''{"topics":["shopping","trips","dates","recurring","meals","notes"],"today":"2026-12-03"}'''

set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-0000000000aa';

select pg_temp.check('only the topics asked for are returned',
  not (casa.brain_query_house('{"topics":["notes"],"today":"2026-12-03"}') ?| array['shopping','trips','dates','recurring','meals'])
  and casa.brain_query_house('{"topics":["notes"],"today":"2026-12-03"}') ? 'notes');
select pg_temp.check('an unknown topic is ignored', casa.brain_query_house('{"topics":["expenses","x"],"today":"2026-12-03"}') = '{"has_household":true,"today":"2026-12-03","topics":[]}'::jsonb);

select pg_temp.check('shopping: unchecked items of active lists, with the estimate the database summed',
  casa.brain_query_house(:ALL)->'shopping' = '{"open_count":2,"estimated_total":12.50,"priced_count":1,"items":[{"name":"Arroz","quantity":"2","category":"Mercearia","list":"Semana","estimated_price":12.50},{"name":"Sabão","quantity":null,"category":null,"list":"Semana","estimated_price":null}]}'::jsonb);

select pg_temp.check('trips: one in progress and one ahead, with its checklist',
  casa.brain_query_house(:ALL)->'trips'->'upcoming' = '[{"name":"Fortaleza","start_date":"2026-12-01","end_date":"2026-12-05","days_until":0,"in_progress":true,"checklist_total":0,"checklist_open":0},{"name":"Orlando","start_date":"2027-02-10","end_date":"2027-02-20","days_until":69,"in_progress":false,"checklist_total":3,"checklist_open":2}]'::jsonb);
select pg_temp.check('trips: the past ones, and tips per destination of this household',
  casa.brain_query_house(:ALL)->'trips'->'past' = '[{"name":"Orlando","start_date":"2026-05-01","end_date":"2026-05-10"}]'::jsonb
  and (casa.brain_query_house(:ALL)->'trips'->>'past_count')::int = 1
  and casa.brain_query_house(:ALL)->'trips'->'destinations' = '[{"name":"Fortaleza","tips":0,"tips_want_to_go":0,"tips_must_see":0},{"name":"Orlando","tips":2,"tips_want_to_go":1,"tips_must_see":1}]'::jsonb);

select pg_temp.check('dates: coming ones first, a recurring one at its next anniversary, a past single one last',
  (select array_agg(i->>'title' order by ord) from jsonb_array_elements(casa.brain_query_house(:ALL)->'dates'->'items') with ordinality as t(i, ord)) = array['Aniversário da Camila','Passou este ano','Evento único']
  and casa.brain_query_house(:ALL)->'dates'->'items'->0 = '{"title":"Aniversário da Camila","category":"aniversario","recurring":true,"original_date":"1993-12-10","next_date":"2026-12-10","days_until":7}'::jsonb
  and casa.brain_query_house(:ALL)->'dates'->'items'->1->>'next_date' = '2027-03-01'
  and (casa.brain_query_house(:ALL)->'dates'->'items'->2->>'days_until')::int < 0);

select pg_temp.check('recurring: active only, counted by type, in due-day order',
  (casa.brain_query_house(:ALL)->'recurring') - 'items'::text = '{"active_count":3,"fixed_count":2,"variable_count":1,"credit_card_count":1}'::jsonb
  and (select array_agg(i->>'name' order by ord) from jsonb_array_elements(casa.brain_query_house(:ALL)->'recurring'->'items') with ordinality as t(i, ord)) = array['Streaming','Internet','Luz']);

select pg_temp.check('meals: today through seven days ahead',
  casa.brain_query_house(:ALL)->'meals' = '{"since":"2026-12-03","until":"2026-12-10","items":[{"date":"2026-12-03","meal_type":"jantar","description":"Macarrão"},{"date":"2026-12-10","meal_type":"almoco","description":"Peixe"}]}'::jsonb);

select pg_temp.check('notes: the open ones',
  casa.brain_query_house(:ALL)->'notes' = '{"open_count":1,"items":[{"content":"Comprar presente","created":"2026-12-01"}]}'::jsonb);

do $$ begin
  perform casa.brain_query_house('{"topics":["notes"],"today":"03/12/2026"}');
  raise exception 'FAILED: a date that is not ISO must be refused';
exception when invalid_parameter_value then raise notice 'ok: a date that is not ISO is refused';
end $$;
do $$ begin
  perform casa.brain_query_house('{"topics":"notes"}');
  raise exception 'FAILED: topics that are not an array must be refused';
exception when invalid_parameter_value then raise notice 'ok: topics that are not an array are refused';
end $$;

select pg_temp.check('tips: every tip of this household, the ones still to visit first',
  casa.brain_query_house('{"topics":["tips"],"today":"2026-12-03"}')->'tips' = '{"count":2,"want_to_go_count":1,"items":[{"title":"Parque","destination":"Orlando","status":"want_to_go","must_see":true,"priority":null,"cost":null},{"title":"Outlet","destination":"Orlando","status":"been_there","must_see":false,"priority":null,"cost":null}]}'::jsonb);
select pg_temp.check('tips: a term narrows by destination or title, without accents or case',
  (casa.brain_query_house('{"topics":["tips"],"terms":["OUTLET"],"today":"2026-12-03"}')->'tips'->>'count')::int = 1
  and (casa.brain_query_house('{"topics":["tips"],"terms":["orlando"],"today":"2026-12-03"}')->'tips'->>'count')::int = 2
  and (casa.brain_query_house('{"topics":["tips"],"terms":["paris","torre"],"today":"2026-12-03"}')->'tips'->>'count')::int = 0);
select pg_temp.check('checklist: open items of the trips in progress or ahead',
  casa.brain_query_house('{"topics":["checklist"],"today":"2026-12-03"}')->'checklist' = '[{"trip":"Fortaleza","start_date":"2026-12-01","total":0,"open":0,"open_items":[]},{"trip":"Orlando","start_date":"2027-02-10","total":3,"open":2,"open_items":[{"title":"Câmbio","category":null},{"title":"Seguro","category":null}]}]'::jsonb);
do $$ begin
  perform casa.brain_query_house('{"topics":["tips"],"terms":"orlando"}');
  raise exception 'FAILED: terms that are not an array must be refused';
exception when invalid_parameter_value then raise notice 'ok: terms that are not an array are refused';
end $$;

set request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-0000000000bb';
select pg_temp.check('another household reads only its own',
  casa.brain_query_house(:ALL)->'shopping'->'items'->0->>'name' = 'Segredo'
  and (casa.brain_query_house(:ALL)->'notes'->>'open_count')::int = 1
  and casa.brain_query_house(:ALL)->'trips'->'destinations'->0->>'name' = 'Paris');

set request.jwt.claim.sub = 'cccccccc-0000-0000-0000-0000000000cc';
select pg_temp.check('no household: flag only', casa.brain_query_house(:ALL) = '{"has_household": false}'::jsonb);

set request.jwt.claim.sub = '';
do $$ begin
  perform casa.brain_query_house('{"topics":["notes"]}');
  raise exception 'FAILED: no session must be refused';
exception when insufficient_privilege then raise notice 'ok: no session is refused';
end $$;
reset role;
set role anon;
do $$ begin
  perform casa.brain_query_house('{"topics":["notes"]}');
  raise exception 'FAILED: anon must not execute';
exception when insufficient_privilege then raise notice 'ok: anon cannot execute';
end $$;
reset role;
\echo ALL CHECKS PASSED
