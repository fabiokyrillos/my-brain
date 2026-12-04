-- Local harness for brain_writes.sql. Disposable Postgres only:
--   psql -v ON_ERROR_STOP=1 -f tests/brain_writes_local.sql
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
create table casa.profiles (user_id uuid, display_name text);
grant select on casa.profiles to authenticated;
create table casa.expenses (id uuid primary key default gen_random_uuid(), date date not null, description text not null,
  category text not null, origin text not null, amount numeric not null, type text not null,
  user_id uuid, household_id uuid, created_by_name text);
create table casa.incomes (id uuid primary key default gen_random_uuid(), date date not null, account text not null, provider text,
  description text not null, category text not null, amount numeric not null, user_id uuid, household_id uuid, created_by_name text);
create table casa.organization (id uuid primary key default gen_random_uuid(), title text not null, frequency_days int not null,
  next_due_date date not null, status text not null, updated_at timestamptz default now(), household_id uuid);
create table casa.organization_records (id uuid primary key default gen_random_uuid(), organization_id uuid not null,
  completed_date date not null, completed_by text not null, user_id uuid, household_id uuid, created_by_name text);
create table casa.shopping_lists (id uuid primary key default gen_random_uuid(), name text, status text, created_at timestamptz default now(), household_id uuid);
create table casa.shopping_list_items (id uuid primary key default gen_random_uuid(), list_id uuid not null, name text not null,
  category text not null default 'Outros', quantity text, is_checked boolean not null default false, created_at timestamptz default now(),
  user_id uuid, household_id uuid, created_by_name text);
do $$ declare t text; begin
  foreach t in array array['expenses','incomes','organization','organization_records','shopping_lists','shopping_list_items'] loop
    execute format('alter table casa.%I enable row level security', t);
    execute format('create policy p on casa.%I for all to authenticated using (household_id = casa.get_user_household_id(auth.uid())) with check (household_id = casa.get_user_household_id(auth.uid()))', t);
    execute format('grant all on casa.%I to authenticated', t);
  end loop;
end $$;

insert into casa.household_members values
  ('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-0000000000aa','active'),
  ('bbbbbbbb-0000-0000-0000-000000000001','bbbbbbbb-0000-0000-0000-0000000000bb','active');
insert into casa.profiles values ('aaaaaaaa-0000-0000-0000-0000000000aa','Fábio Kyrillos'), ('bbbbbbbb-0000-0000-0000-0000000000bb','Outro');
insert into casa.expenses (date, description, category, origin, amount, type, household_id) values
  ('2026-11-01','Mercado','Alimentação','Conta da Casa',10,'Despesa','aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-11-02','Mercado','Alimentação','Conta da Casa',10,'Despesa','aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-11-02','Só de B','Segredo','x',10,'Despesa','bbbbbbbb-0000-0000-0000-000000000001');
insert into casa.organization (id, title, frequency_days, next_due_date, status, household_id) values
  ('c0000000-0000-0000-0000-000000000001','Limpar Cooktop',7,'2026-07-17','pending','aaaaaaaa-0000-0000-0000-000000000001'),
  ('c0000000-0000-0000-0000-000000000002','Tarefa de B',7,'2026-07-17','pending','bbbbbbbb-0000-0000-0000-000000000001');
insert into casa.organization_records (organization_id, completed_date, completed_by, household_id) values
  ('c0000000-0000-0000-0000-000000000001','2026-07-10','Camila','aaaaaaaa-0000-0000-0000-000000000001');

insert into casa.shopping_lists (id, name, status, created_at, household_id) values
  ('d0000000-0000-0000-0000-000000000001','Antiga','active','2026-11-01','aaaaaaaa-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000002','Semana','active','2026-12-01','aaaaaaaa-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000003','Fechada','completed','2026-12-02','aaaaaaaa-0000-0000-0000-000000000001');
insert into casa.shopping_list_items (list_id, name, household_id) values
  ('d0000000-0000-0000-0000-000000000002','Café','aaaaaaaa-0000-0000-0000-000000000001');

insert into casa.incomes (date, account, description, category, amount, household_id) values
  ('2026-11-05','Conta da Casa','Salário','Salário e Rendimentos',100,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-11-06','Conta da Casa','Salário','Salário e Rendimentos',100,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-11-07','Carteira','Bico','Extras',10,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-11-07','Cofre de B','x','Só de B',10,'bbbbbbbb-0000-0000-0000-000000000001');

\i brain_writes.sql

create function pg_temp.undo_refused(label text, p_id uuid) returns void language plpgsql as $$
begin
  perform casa.brain_undo_write(p_id);
  raise exception 'FAILED (undone): %', label;
exception
  when invalid_parameter_value or insufficient_privilege then raise notice 'ok: undo refused, %', label;
end $$;

create function pg_temp.check(label text, ok boolean) returns void language plpgsql as
  $$ begin if not coalesce(ok, false) then raise exception 'FAILED: %', label; end if; raise notice 'ok: %', label; end $$;
create function pg_temp.refused(label text, p_id uuid, p_request jsonb) returns void language plpgsql as $$
begin
  perform casa.brain_apply_write(p_id, p_request);
  raise exception 'FAILED (accepted): %', label;
exception
  when invalid_parameter_value or insufficient_privilege then raise notice 'ok: refused, %', label;
end $$;

set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-0000000000aa';

select pg_temp.check('vocabulary: me and people', casa.brain_write_vocabulary() = '{"has_household":true,"me":"Fábio Kyrillos","income_accounts":["Conta da Casa","Carteira"],"people":["Camila"]}'::jsonb);

-- An expense.
select pg_temp.check('expense applied, category in the household spelling',
  casa.brain_apply_write('e0000000-0000-0000-0000-000000000001',
    '{"kind":"expense","description":"  Pão  ","amount":"50.456","date":"2026-12-03","category":"alimentacao","today":"2026-12-03"}')
    #- '{expense,id}' = '{"kind":"expense","already":false,"expense":{"date":"2026-12-03","description":"Pão","category":"Alimentação","amount":50.46}}'::jsonb);
select pg_temp.check('one row written as Casa writes it',
  (select count(*) = 1 from casa.expenses where description = 'Pão' and amount = 50.46 and type = 'Despesa' and origin = ''
     and created_by_name = 'Fábio Kyrillos' and user_id = 'aaaaaaaa-0000-0000-0000-0000000000aa'));
select pg_temp.check('the same id again changes nothing and says so',
  (casa.brain_apply_write('e0000000-0000-0000-0000-000000000001', '{"kind":"expense","description":"Outra","amount":999,"date":"2026-12-03","category":"Alimentação","today":"2026-12-03"}') ->> 'already')::boolean
  and (select count(*) = 3 from casa.expenses));
select pg_temp.check('a cancelled id can never be applied afterwards',
  (casa.brain_apply_write('e0000000-0000-0000-0000-000000000002', '{"kind":"cancelled"}') ->> 'kind') = 'cancelled'
  and (casa.brain_apply_write('e0000000-0000-0000-0000-000000000002', '{"kind":"expense","description":"X","amount":1,"date":"2026-12-03","category":"Alimentação","today":"2026-12-03"}') ->> 'kind') = 'cancelled'
  and (select count(*) = 3 from casa.expenses));

select pg_temp.refused('amount zero', gen_random_uuid(), '{"kind":"expense","description":"X","amount":0,"date":"2026-12-03","category":"Alimentação","today":"2026-12-03"}');
select pg_temp.refused('amount not a number', gen_random_uuid(), '{"kind":"expense","description":"X","amount":"dez","date":"2026-12-03","category":"Alimentação","today":"2026-12-03"}');
select pg_temp.refused('amount too large', gen_random_uuid(), '{"kind":"expense","description":"X","amount":1000001,"date":"2026-12-03","category":"Alimentação","today":"2026-12-03"}');
select pg_temp.refused('future date', gen_random_uuid(), '{"kind":"expense","description":"X","amount":1,"date":"2026-12-04","category":"Alimentação","today":"2026-12-03"}');
select pg_temp.refused('date over a year back', gen_random_uuid(), '{"kind":"expense","description":"X","amount":1,"date":"2025-11-01","category":"Alimentação","today":"2026-12-03"}');
select pg_temp.refused('malformed date', gen_random_uuid(), '{"kind":"expense","description":"X","amount":1,"date":"03/12/2026","category":"Alimentação","today":"2026-12-03"}');
select pg_temp.refused('empty description', gen_random_uuid(), '{"kind":"expense","description":"   ","amount":1,"date":"2026-12-03","category":"Alimentação","today":"2026-12-03"}');
select pg_temp.refused('a category nobody uses', gen_random_uuid(), '{"kind":"expense","description":"X","amount":1,"date":"2026-12-03","category":"Inventada","today":"2026-12-03"}');
select pg_temp.refused('a category only another household uses', gen_random_uuid(), '{"kind":"expense","description":"X","amount":1,"date":"2026-12-03","category":"Segredo","today":"2026-12-03"}');
select pg_temp.refused('unknown kind', gen_random_uuid(), '{"kind":"delete_everything"}');
select pg_temp.check('nothing was written by any refusal', (select count(*) = 3 from casa.expenses) and (select count(*) = 2 from casa.brain_writes));

-- A chore.
select pg_temp.check('chore done by the caller, and the next date counts from the day done',
  casa.brain_apply_write('e0000000-0000-0000-0000-000000000003', '{"kind":"chore_done","title":"limpar cooktop","date":"2026-12-02","by":"","today":"2026-12-03"}')
    #- '{chore,record_id}'
    = '{"kind":"chore_done","already":false,"chore":{"title":"Limpar Cooktop","completed_date":"2026-12-02","by":"Fábio Kyrillos","next_due_date":"2026-12-09","chore_id":"c0000000-0000-0000-0000-000000000001","previous_next_due_date":"2026-07-17","previous_status":"pending"}}'::jsonb);
-- Read in statements of their own: a subquery beside the call may be planned to run before it.
select pg_temp.check('the chore moved to its next date', (select next_due_date = '2026-12-09' from casa.organization where title = 'Limpar Cooktop'));
select pg_temp.check('one completion recorded for the caller', (select count(*) = 1 from casa.organization_records where completed_date = '2026-12-02' and completed_by = 'Fábio Kyrillos'));
select pg_temp.check('chore done by someone the household records, in their spelling',
  casa.brain_apply_write('e0000000-0000-0000-0000-000000000004', '{"kind":"chore_done","title":"Limpar Cooktop","date":"2026-12-03","by":"camila","today":"2026-12-03"}') -> 'chore' ->> 'by' = 'Camila');
select pg_temp.refused('someone the household never recorded', gen_random_uuid(), '{"kind":"chore_done","title":"Limpar Cooktop","date":"2026-12-03","by":"Vizinho","today":"2026-12-03"}');
select pg_temp.refused('a chore that does not exist', gen_random_uuid(), '{"kind":"chore_done","title":"Pintar a casa","date":"2026-12-03","by":"","today":"2026-12-03"}');
select pg_temp.refused('another household''s chore', gen_random_uuid(), '{"kind":"chore_done","title":"Tarefa de B","date":"2026-12-03","by":"","today":"2026-12-03"}');
select pg_temp.refused('chore in the future', gen_random_uuid(), '{"kind":"chore_done","title":"Limpar Cooktop","date":"2026-12-05","by":"","today":"2026-12-03"}');

-- Status.
select pg_temp.check('status names what became of each id, and nothing for an unknown one',
  (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000001','e0000000-0000-0000-0000-000000000002','e0000000-0000-0000-0000-0000000000ff']::uuid[]) -> 'e0000000-0000-0000-0000-000000000001' ->> 'kind') = 'expense'
  and (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000002']::uuid[]) -> 'e0000000-0000-0000-0000-000000000002' ->> 'kind') = 'cancelled'
  and not (casa.brain_write_status(array['e0000000-0000-0000-0000-0000000000ff']::uuid[]) ? 'e0000000-0000-0000-0000-0000000000ff'));

select pg_temp.check('a written expense still in Casa is not reported as removed, nor is a cancellation or a chore',
  (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000001']::uuid[]) #>> '{e0000000-0000-0000-0000-000000000001,removed}') = 'false'
  and (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000002']::uuid[]) #>> '{e0000000-0000-0000-0000-000000000002,removed}') = 'false'
  and (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000003']::uuid[]) #>> '{e0000000-0000-0000-0000-000000000003,removed}') = 'false');
delete from casa.expenses e
  where e.id::text = (select w.result #>> '{expense,id}' from casa.brain_writes w where w.request_id = 'e0000000-0000-0000-0000-000000000001');
select pg_temp.check('an expense deleted in Casa afterwards is reported as removed, and stays applied',
  (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000001']::uuid[]) #>> '{e0000000-0000-0000-0000-000000000001,removed}') = 'true'
  and (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000001']::uuid[]) #>> '{e0000000-0000-0000-0000-000000000001,kind}') = 'expense');

-- A shopping item (ADR-202).
select pg_temp.check('a shopping item goes onto the newest active list, tidied',
  casa.brain_apply_write('e0000000-0000-0000-0000-000000000010', '{"kind":"shopping_item","name":"  Leite   integral ","quantity":" 2 "}') #- '{item,id}'
    = '{"kind":"shopping_item","already":false,"item":{"name":"Leite integral","quantity":"2","list":"Semana"}}'::jsonb);
select pg_temp.check('one unchecked item written under the caller',
  (select count(*) = 1 from casa.shopping_list_items where name = 'Leite integral' and list_id = 'd0000000-0000-0000-0000-000000000002'
     and not is_checked and created_by_name = 'Fábio Kyrillos' and category = 'Outros'));
select pg_temp.refused('an item already open on the list', gen_random_uuid(), '{"kind":"shopping_item","name":"café"}');
select pg_temp.refused('an item with no name', gen_random_uuid(), '{"kind":"shopping_item","name":"  "}');
select pg_temp.refused('a quantity too long', gen_random_uuid(), '{"kind":"shopping_item","name":"Sal","quantity":"0123456789012345678901234567890"}');

-- Several items and an income (ADR-203).
select pg_temp.check('several items in one request: new ones added, one already open and one repeated are skipped',
  casa.brain_apply_write('e0000000-0000-0000-0000-000000000030', '{"kind":"shopping_items","items":[{"name":"Pão","quantity":"6"},{"name":"CAFÉ"},{"name":"Queijo"},{"name":"pao"}]}')
    #- '{items,0,id}' #- '{items,1,id}'
    = '{"kind":"shopping_items","already":false,"list":"Semana","items":[{"name":"Pão","quantity":"6"},{"name":"Queijo","quantity":null}],"skipped":["CAFÉ","pao"]}'::jsonb);
select pg_temp.refused('items that are all on the list already', gen_random_uuid(), '{"kind":"shopping_items","items":[{"name":"Café"}]}');
select pg_temp.refused('no items', gen_random_uuid(), '{"kind":"shopping_items","items":[]}');
select pg_temp.refused('more than twelve items', gen_random_uuid(), '{"kind":"shopping_items","items":[{"name":"a1"},{"name":"a2"},{"name":"a3"},{"name":"a4"},{"name":"a5"},{"name":"a6"},{"name":"a7"},{"name":"a8"},{"name":"a9"},{"name":"b1"},{"name":"b2"},{"name":"b3"},{"name":"b4"}]}');
select pg_temp.check('a refused batch added nothing', (select count(*) = 4 from casa.shopping_list_items));
select pg_temp.check('undoing the batch deletes exactly its items',
  casa.brain_undo_write('e0000000-0000-0000-0000-000000000030') = '{"kind":"shopping_items","deleted":2,"restored":false,"already":false}'::jsonb);
select pg_temp.check('and leaves the others', (select count(*) = 2 from casa.shopping_list_items));

select pg_temp.check('an income, with category and account in the household spelling',
  casa.brain_apply_write('e0000000-0000-0000-0000-000000000031', '{"kind":"income","description":" Freela ","amount":"1500.555","date":"2026-12-02","category":"extras","account":"conta da casa","today":"2026-12-03"}')
    #- '{income,id}' = '{"kind":"income","already":false,"income":{"date":"2026-12-02","description":"Freela","category":"Extras","account":"Conta da Casa","amount":1500.56}}'::jsonb);
select pg_temp.check('one income row written under the caller',
  (select count(*) = 1 from casa.incomes where description = 'Freela' and amount = 1500.56 and created_by_name = 'Fábio Kyrillos' and provider is null));
select pg_temp.refused('an income category nobody uses', gen_random_uuid(), '{"kind":"income","description":"X","amount":1,"date":"2026-12-03","category":"Alimentação","account":"Carteira","today":"2026-12-03"}');
select pg_temp.refused('an account only another household uses', gen_random_uuid(), '{"kind":"income","description":"X","amount":1,"date":"2026-12-03","category":"Extras","account":"Cofre de B","today":"2026-12-03"}');
select pg_temp.refused('an income in the future', gen_random_uuid(), '{"kind":"income","description":"X","amount":1,"date":"2026-12-04","category":"Extras","account":"Carteira","today":"2026-12-03"}');
select pg_temp.check('undoing the income deletes exactly it',
  casa.brain_undo_write('e0000000-0000-0000-0000-000000000031') = '{"kind":"income","deleted":1,"restored":false,"already":false}'::jsonb);
select pg_temp.check('and leaves the other incomes', (select count(*) = 3 from casa.incomes));

-- Undo (ADR-202).
select pg_temp.check('before undo: the item is undoable and not undone',
  (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000010']::uuid[]) #>> '{e0000000-0000-0000-0000-000000000010,undoable}') = 'true'
  and (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000010']::uuid[]) #>> '{e0000000-0000-0000-0000-000000000010,undone}') = 'false');
select pg_temp.check('undoing the item deletes exactly it',
  casa.brain_undo_write('e0000000-0000-0000-0000-000000000010') = '{"kind":"shopping_item","deleted":1,"restored":false,"already":false}'::jsonb);
select pg_temp.check('the item is gone and the other stays', (select count(*) = 1 from casa.shopping_list_items) and (select name = 'Café' from casa.shopping_list_items));
select pg_temp.check('a second undo changes nothing and says so',
  casa.brain_undo_write('e0000000-0000-0000-0000-000000000010') = '{"kind":"shopping_item","deleted":1,"restored":false,"already":true}'::jsonb);
select pg_temp.check('status says undone',
  (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000010']::uuid[]) #>> '{e0000000-0000-0000-0000-000000000010,undone}') = 'true');

select pg_temp.check('an expense to undo', (casa.brain_apply_write('e0000000-0000-0000-0000-000000000011', '{"kind":"expense","description":"Teste","amount":7,"date":"2026-12-03","category":"Alimentação","today":"2026-12-03"}') ->> 'kind') = 'expense');
select pg_temp.check('undoing the expense deletes exactly it',
  casa.brain_undo_write('e0000000-0000-0000-0000-000000000011') = '{"kind":"expense","deleted":1,"restored":false,"already":false}'::jsonb);
select pg_temp.check('only that expense went', (select count(*) = 0 from casa.expenses where description = 'Teste') and (select count(*) = 2 from casa.expenses));
select pg_temp.check('undoing an expense already deleted in Casa deletes nothing',
  casa.brain_undo_write('e0000000-0000-0000-0000-000000000001') = '{"kind":"expense","deleted":0,"restored":false,"already":false}'::jsonb);

-- Two completions were written above: by the caller on 12-02 (next 12-09), then by Camila on 12-03 (next 12-10).
select pg_temp.check('undoing the older completion removes it and leaves the date a later one set',
  casa.brain_undo_write('e0000000-0000-0000-0000-000000000003') = '{"kind":"chore_done","deleted":1,"restored":false,"already":false}'::jsonb);
select pg_temp.check('the date is still the later one', (select next_due_date = '2026-12-10' from casa.organization where title = 'Limpar Cooktop'));
select pg_temp.check('undoing the latest completion puts the chore back where it was',
  casa.brain_undo_write('e0000000-0000-0000-0000-000000000004') = '{"kind":"chore_done","deleted":1,"restored":true,"already":false}'::jsonb);
select pg_temp.check('back to the date before it', (select next_due_date = '2026-12-09' from casa.organization where title = 'Limpar Cooktop')
  and (select count(*) = 1 from casa.organization_records));
select pg_temp.undo_refused('a cancellation', 'e0000000-0000-0000-0000-000000000002');
select pg_temp.undo_refused('an id never applied', 'e0000000-0000-0000-0000-0000000000ff');

-- A chore completion written before undo existed carries no row id.
reset role;
insert into casa.brain_writes (request_id, kind, user_id, household_id, request, result) values
  ('e0000000-0000-0000-0000-000000000020', 'chore_done', 'aaaaaaaa-0000-0000-0000-0000000000aa', 'aaaaaaaa-0000-0000-0000-000000000001', '{}',
   '{"kind":"chore_done","chore":{"title":"Limpar Cooktop","completed_date":"2026-12-01","by":"Camila","next_due_date":"2026-12-08"}}');
set role authenticated;
select pg_temp.undo_refused('a completion that carries no row id', 'e0000000-0000-0000-0000-000000000020');
select pg_temp.check('and its status says it is not undoable',
  (casa.brain_write_status(array['e0000000-0000-0000-0000-000000000020']::uuid[]) #>> '{e0000000-0000-0000-0000-000000000020,undoable}') = 'false');

-- Another household sees and reuses nothing.
set request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-0000000000bb';
select pg_temp.undo_refused('another household''s request', 'e0000000-0000-0000-0000-000000000011');
select pg_temp.refused('a shopping item with no active list', gen_random_uuid(), '{"kind":"shopping_item","name":"Sal"}');
select pg_temp.check('another household cannot see these requests', casa.brain_write_status(array['e0000000-0000-0000-0000-000000000001']::uuid[]) = '{}'::jsonb);

-- No household, no session, anon.
set request.jwt.claim.sub = 'cccccccc-0000-0000-0000-0000000000cc';
select pg_temp.refused('no household', gen_random_uuid(), '{"kind":"cancelled"}');
set request.jwt.claim.sub = '';
select pg_temp.refused('no session', gen_random_uuid(), '{"kind":"cancelled"}');
reset role;
set role anon;
do $$ begin
  perform casa.brain_apply_write(gen_random_uuid(), '{"kind":"cancelled"}');
  raise exception 'FAILED: anon must not execute';
exception when insufficient_privilege then raise notice 'ok: anon cannot execute';
end $$;
reset role;
\echo ALL CHECKS PASSED
