-- Local harness for brain_import.sql and the import_batch kind of
-- brain_writes.sql (task 1.1, ADR-209). Disposable Postgres only:
--   psql -v ON_ERROR_STOP=1 -f tests/brain_import_local.sql
-- Every row here is invented.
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
grant execute on function casa.brain_fold(text) to authenticated;
create table casa.household_members (household_id uuid, user_id uuid, status text);
create function casa.get_user_household_id(_user_id uuid) returns uuid
  language sql stable security definer set search_path = 'casa' as
  $$ select household_id from casa.household_members where user_id = _user_id and status = 'active' limit 1 $$;
create table casa.profiles (user_id uuid, display_name text);
grant select on casa.profiles to authenticated;
create table casa.expenses (id uuid primary key default gen_random_uuid(), date date not null, description text not null,
  category text not null, origin text not null, amount numeric(10,2) not null, type text not null,
  created_at timestamptz default now(), user_id uuid, household_id uuid, created_by_name text);
create table casa.incomes (id uuid primary key default gen_random_uuid(), date date not null, account text not null, provider text,
  description text not null, category text not null, amount numeric(10,2) not null, created_at timestamptz default now(),
  user_id uuid, household_id uuid, created_by_name text);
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
insert into casa.expenses (date, description, category, origin, amount, type, household_id, created_at) values
  ('2026-11-01','Mercado Extra','Alimentação','Conta da Casa',50,'Despesa','aaaaaaaa-0000-0000-0000-000000000001','2026-11-01'),
  ('2026-11-05','Mercado Extra','Alimentação','Conta da Casa',80,'Despesa','aaaaaaaa-0000-0000-0000-000000000001','2026-11-05'),
  ('2026-09-01','Mercado Extra','Casa','',10,'Despesa','aaaaaaaa-0000-0000-0000-000000000001','2026-09-01'),
  ('2026-10-01','Uber *Trip','Transporte','Conta da Casa',20,'Despesa','aaaaaaaa-0000-0000-0000-000000000001','2026-10-01'),
  ('2026-12-01','Café','Alimentação','Conta da Casa',8,'Despesa','aaaaaaaa-0000-0000-0000-000000000001','2026-12-01'),
  -- An instalment entered ahead of its date, as the owner does.
  ('2027-01-15','Geladeira','Casa','Conta da Casa',300,'Despesa','aaaaaaaa-0000-0000-0000-000000000001','2026-12-01'),
  ('2026-12-01','Café','Segredo','Cofre de B',8,'Despesa','bbbbbbbb-0000-0000-0000-000000000001','2026-12-01');
insert into casa.incomes (date, account, description, category, amount, household_id) values
  ('2026-11-05','Conta da Casa','Salário','Salário e Rendimentos',5000,'aaaaaaaa-0000-0000-0000-000000000001'),
  ('2026-11-07','Cofre de B','x','Só de B',10,'bbbbbbbb-0000-0000-0000-000000000001');

\i brain_writes.sql
\i brain_import.sql

create function pg_temp.check(label text, ok boolean) returns void language plpgsql as
  $$ begin if not coalesce(ok, false) then raise exception 'FAILED: %', label; end if; raise notice 'ok: %', label; end $$;
create function pg_temp.preview_refused(label text, p_request jsonb) returns void language plpgsql as $$
begin
  perform casa.brain_import_preview(p_request);
  raise exception 'FAILED (accepted): %', label;
exception
  when invalid_parameter_value or insufficient_privilege then raise notice 'ok: refused, %', label;
end $$;
create function pg_temp.refused(label text, p_id uuid, p_request jsonb) returns void language plpgsql as $$
begin
  perform casa.brain_apply_write(p_id, p_request);
  raise exception 'FAILED (accepted): %', label;
exception
  when invalid_parameter_value or insufficient_privilege then raise notice 'ok: refused, %', label;
end $$;
create function pg_temp.undo_refused(label text, p_id uuid) returns void language plpgsql as $$
begin
  perform casa.brain_undo_write(p_id);
  raise exception 'FAILED (undone): %', label;
exception
  when invalid_parameter_value or insufficient_privilege then raise notice 'ok: undo refused, %', label;
end $$;

-- The merchant key.
select pg_temp.check('merchant key drops a processor prefix and an instalment',
  casa.brain_merchant_key('IFD*Hapoke Parcela 2/3') = 'hapoke');
select pg_temp.check('merchant key drops a trailing n/m', casa.brain_merchant_key('Loja Ótima 03/10') = 'loja otima');

set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-0000000000aa';

-- The preview.
create temp table p as select casa.brain_import_preview('{
  "kind": "expense", "today": "2026-12-10", "sha256": "abc",
  "lines": [
    {"i": 1, "date": "2026-12-01", "description": "café", "amount": 8, "category": ""},
    {"i": 2, "date": "2026-12-01", "description": "Café", "amount": "8.00", "category": ""},
    {"i": 3, "date": "2026-12-02", "description": "UBER *TRIP HELP", "amount": 15, "category": ""},
    {"i": 4, "date": "2026-12-03", "description": "Mercado Extra", "amount": 60, "category": "alimentacao"},
    {"i": 5, "date": "2026-12-04", "description": "Loja Nova", "amount": 30, "category": "Inventada"},
    {"i": 6, "date": "2026-12-05", "description": "mercado extra", "amount": 70},
    {"i": 7, "date": "2027-01-15", "description": "Geladeira", "amount": 300, "category": "Casa"},
    {"i": 8, "date": "2026-12-06", "description": "Algo sem historico", "amount": 5, "category": ""}
  ]}'::jsonb) as r;

select pg_temp.check('one existing row matches one line: the first café is a duplicate',
  (select r #> '{lines,0,duplicate}' = '{"date":"2026-12-01","description":"Café","amount":8.00}'::jsonb from p));
select pg_temp.check('the second café is not',
  (select r #> '{lines,1,duplicate}' = 'null'::jsonb from p));
select pg_temp.check('a category by the same description, the most used one',
  (select r #>> '{lines,1,category}' = 'Alimentação' and r #>> '{lines,1,basis}' = 'exact'
      and r #>> '{lines,5,category}' = 'Alimentação' from p));
select pg_temp.check('a category by the first word of the merchant',
  (select r #>> '{lines,2,category}' = 'Transporte' and r #>> '{lines,2,basis}' = 'word' from p));
select pg_temp.check('the file''s category, in the household''s spelling',
  (select r #>> '{lines,3,category}' = 'Alimentação' and r #>> '{lines,3,basis}' = 'file' from p));
select pg_temp.check('a category the household does not use waits for a choice',
  (select r #> '{lines,4,category}' = 'null'::jsonb and r #>> '{lines,4,basis}' = 'unknown_file' from p));
select pg_temp.check('an instalment entered ahead is a duplicate of its row',
  (select r #>> '{lines,6,duplicate,description}' = 'Geladeira' from p));
select pg_temp.check('nothing suggests a category for a new merchant',
  (select r #> '{lines,7,category}' = 'null'::jsonb from p));
select pg_temp.check('the summary, computed here',
  (select r -> 'summary' = '{"lines":8,"count":4,"total":153.00,"duplicates":{"count":2,"total":308.00},"uncategorized":2,
     "by_category":[{"category":"Alimentação","count":3,"total":138.00},{"category":"Transporte","count":1,"total":15.00}]}'::jsonb from p));
select pg_temp.check('no earlier batch of this file', (select r -> 'already' = 'null'::jsonb from p));
select pg_temp.check('the vocabulary is this household''s only',
  (select r -> 'vocabulary' = '{"categories":["Alimentação","Casa","Transporte"],"origins":["Conta da Casa"],"accounts":[]}'::jsonb from p));
select pg_temp.check('the preview wrote nothing', (select count(*) = 6 from casa.expenses));

select pg_temp.preview_refused('a date that is not ISO', '{"kind":"expense","today":"2026-12-10","lines":[{"i":1,"date":"01/12/2026","description":"X","amount":1}]}');
select pg_temp.preview_refused('a date over two years ahead', '{"kind":"expense","today":"2026-12-10","lines":[{"i":1,"date":"2028-12-11","description":"X","amount":1}]}');
select pg_temp.preview_refused('an amount of zero', '{"kind":"expense","today":"2026-12-10","lines":[{"i":1,"date":"2026-12-01","description":"X","amount":0}]}');
select pg_temp.preview_refused('a negative amount', '{"kind":"expense","today":"2026-12-10","lines":[{"i":1,"date":"2026-12-01","description":"X","amount":-5}]}');
select pg_temp.preview_refused('an empty description', '{"kind":"expense","today":"2026-12-10","lines":[{"i":1,"date":"2026-12-01","description":"  ","amount":1}]}');
select pg_temp.preview_refused('a line number twice', '{"kind":"expense","today":"2026-12-10","lines":[{"i":1,"date":"2026-12-01","description":"X","amount":1},{"i":1,"date":"2026-12-01","description":"Y","amount":1}]}');
select pg_temp.preview_refused('an unknown kind', '{"kind":"transfer","today":"2026-12-10","lines":[{"i":1,"date":"2026-12-01","description":"X","amount":1}]}');
select pg_temp.preview_refused('no lines', '{"kind":"expense","today":"2026-12-10","lines":[]}');
select pg_temp.preview_refused('more than 5000 lines', jsonb_build_object('kind','expense','today','2026-12-10','lines',
  (select jsonb_agg(jsonb_build_object('i', g, 'date', '2026-12-01', 'description', 'X', 'amount', 1)) from generate_series(1, 5001) g)));

-- The write.
select pg_temp.check('a batch is written: a ticked duplicate, the rest, and an unticked duplicate skipped',
  casa.brain_apply_write('f0000000-0000-0000-0000-000000000001', '{
    "kind": "import_batch", "today": "2026-12-10",
    "file": {"name": "dezembro.csv", "sha256": "abc", "kind": "expense"},
    "default_origin": "Conta da Casa",
    "lines": [
      {"i": 1, "date": "2026-12-01", "description": "café", "amount": 8, "category": "Alimentação", "force": true},
      {"i": 2, "date": "2026-12-01", "description": "Café", "amount": 8, "category": "alimentacao"},
      {"i": 3, "date": "2026-12-02", "description": "UBER *TRIP HELP", "amount": 15, "category": "Transporte", "origin": "conta da casa"},
      {"i": 5, "date": "2026-12-04", "description": "Loja Nova", "amount": 30, "category": "Casa", "origin": "Cartão Novo"},
      {"i": 7, "date": "2027-01-15", "description": "Geladeira", "amount": 300, "category": "Casa"}
    ]}') - 'ids'
  = '{"kind":"import_batch","file_kind":"expense","skipped":[7],"count":4,"total":61.00,"already":false,
      "by_category":[{"category":"Casa","count":1,"total":30.00},{"category":"Alimentação","count":2,"total":16.00},{"category":"Transporte","count":1,"total":15.00}]}'::jsonb);
select pg_temp.check('four rows written as Casa writes them',
  (select count(*) = 4 from casa.expenses where created_by_name = 'Fábio Kyrillos' and user_id = 'aaaaaaaa-0000-0000-0000-0000000000aa'
     and household_id = 'aaaaaaaa-0000-0000-0000-000000000001' and type = 'Despesa'));
select pg_temp.check('origins: the batch''s default, the household''s spelling, and a new one as typed',
  (select array_agg(origin order by amount, description) = array['Conta da Casa','Conta da Casa','Conta da Casa','Cartão Novo']
   from casa.expenses where created_by_name is not null));
select pg_temp.check('the same id again changes nothing and says so',
  (casa.brain_apply_write('f0000000-0000-0000-0000-000000000001', '{"kind":"import_batch"}') ->> 'already')::boolean
  and (select count(*) = 10 from casa.expenses where household_id = 'aaaaaaaa-0000-0000-0000-000000000001'));
select pg_temp.check('the batch reports itself, without its ids',
  (select not (r ? 'ids') and (r ->> 'count')::int = 4 and r ->> 'undoable' = 'true' and r ->> 'removed' = 'false'
   from (select casa.brain_write_status(array['f0000000-0000-0000-0000-000000000001']::uuid[]) -> 'f0000000-0000-0000-0000-000000000001' as r) s));
select pg_temp.check('a preview of the same file says it was imported',
  (casa.brain_import_preview('{"kind":"expense","today":"2026-12-10","sha256":"abc","lines":[{"i":1,"date":"2026-12-01","description":"X","amount":1}]}') -> 'already') <> 'null'::jsonb);

select pg_temp.refused('one line with a category nobody uses refuses the batch', gen_random_uuid(),
  '{"kind":"import_batch","today":"2026-12-10","file":{"kind":"expense"},"lines":[
    {"i":1,"date":"2026-12-07","description":"Boa","amount":1,"category":"Casa"},
    {"i":2,"date":"2026-12-07","description":"Má","amount":1,"category":"Inventada"}]}');
select pg_temp.refused('a category only another household uses', gen_random_uuid(),
  '{"kind":"import_batch","today":"2026-12-10","file":{"kind":"expense"},"lines":[{"i":1,"date":"2026-12-07","description":"X","amount":1,"category":"Segredo"}]}');
select pg_temp.refused('a batch with nothing but unticked duplicates', gen_random_uuid(),
  '{"kind":"import_batch","today":"2026-12-10","file":{"kind":"expense"},"lines":[{"i":1,"date":"2026-11-01","description":"Mercado Extra","amount":50,"category":"Alimentação"}]}');
select pg_temp.refused('a type Casa does not know', gen_random_uuid(),
  '{"kind":"import_batch","today":"2026-12-10","file":{"kind":"expense"},"lines":[{"i":1,"date":"2026-12-07","description":"X","amount":1,"category":"Casa","type":"Transferência"}]}');
select pg_temp.refused('a file of no known kind', gen_random_uuid(),
  '{"kind":"import_batch","today":"2026-12-10","file":{"kind":"transfer"},"lines":[{"i":1,"date":"2026-12-07","description":"X","amount":1,"category":"Casa"}]}');
select pg_temp.check('no refusal wrote anything', (select count(*) = 10 from casa.expenses where household_id = 'aaaaaaaa-0000-0000-0000-000000000001'));

-- An income batch.
select pg_temp.check('an income batch, under the batch''s account in the household''s spelling',
  casa.brain_apply_write('f0000000-0000-0000-0000-000000000002', '{
    "kind": "import_batch", "today": "2026-12-10", "file": {"kind": "income"}, "default_account": "conta da casa",
    "lines": [{"i": 1, "date": "2026-12-05", "description": "Freela", "amount": 1500, "category": "salario e rendimentos", "provider": "Cliente"}]}')
    #>> '{count}' = '1');
-- Read in a statement of its own: a subquery beside the call may be planned to run before it.
select pg_temp.check('the income row, as Casa writes it',
  (select count(*) = 1 from casa.incomes where description = 'Freela' and account = 'Conta da Casa'
     and category = 'Salário e Rendimentos' and provider = 'Cliente' and created_by_name = 'Fábio Kyrillos'));

-- Another household's member.
set request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-0000000000bb';
select pg_temp.check('another household sees none of these rows as duplicates',
  (casa.brain_import_preview('{"kind":"expense","today":"2026-12-10","lines":[{"i":1,"date":"2026-11-01","description":"Mercado Extra","amount":50}]}')
     #> '{lines,0,duplicate}') = 'null'::jsonb);
select pg_temp.undo_refused('another household cannot undo the batch', 'f0000000-0000-0000-0000-000000000001');
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-0000000000aa';

-- Undo: the whole batch, and only the batch.
select pg_temp.check('undoing the batch deletes exactly its four rows',
  casa.brain_undo_write('f0000000-0000-0000-0000-000000000001') = '{"kind":"import_batch","deleted":4,"restored":false,"already":false}'::jsonb);
select pg_temp.check('the café that was there before stays',
  (select count(*) = 1 from casa.expenses where description = 'Café' and household_id = 'aaaaaaaa-0000-0000-0000-000000000001')
  and (select count(*) = 6 from casa.expenses where household_id = 'aaaaaaaa-0000-0000-0000-000000000001'));
select pg_temp.check('undoing again changes nothing and says so',
  (casa.brain_undo_write('f0000000-0000-0000-0000-000000000001') ->> 'already')::boolean);
select pg_temp.check('the batch reads as undone',
  (casa.brain_write_status(array['f0000000-0000-0000-0000-000000000001']::uuid[]) #>> '{f0000000-0000-0000-0000-000000000001,undone}') = 'true');
select pg_temp.check('a preview of the same file no longer says it was imported',
  (casa.brain_import_preview('{"kind":"expense","today":"2026-12-10","sha256":"abc","lines":[{"i":1,"date":"2026-12-01","description":"X","amount":1}]}') -> 'already') = 'null'::jsonb);
select pg_temp.check('undoing the income batch deletes exactly it',
  casa.brain_undo_write('f0000000-0000-0000-0000-000000000002') = '{"kind":"import_batch","deleted":1,"restored":false,"already":false}'::jsonb);
select pg_temp.check('and leaves the income that was there',
  (select count(*) = 1 from casa.incomes where household_id = 'aaaaaaaa-0000-0000-0000-000000000001'));

-- Two identical lines in the file and one equal row in Casa. The preview
-- reserves the row for the first line; the write must reserve the same row
-- whichever lines the owner ticks (owner's report, 2026-12-11).
insert into casa.expenses (date, description, category, origin, amount, type, household_id)
values ('2026-12-08', 'Feira Livre', 'Alimentação', 'Conta da Casa', 25, 'Despesa', 'aaaaaaaa-0000-0000-0000-000000000001');
select pg_temp.check('the preview: the first of two identical lines repeats the row, the second is new',
  (select r #>> '{lines,0,duplicate,description}' = 'Feira Livre' and r #> '{lines,1,duplicate}' = 'null'::jsonb
   from (select casa.brain_import_preview('{"kind":"expense","today":"2026-12-10","lines":[
     {"i":2,"date":"2026-12-08","description":"Feira Livre","amount":25,"category":"Alimentação"},
     {"i":3,"date":"2026-12-08","description":"Feira Livre","amount":25,"category":"Alimentação"}]}') as r) s));

-- Only the second ticked. The first, unticked, is sent marked skip: it reserves
-- the row as the preview did, so the second is written.
select pg_temp.check('only the second ticked: it is written, as the preview said it was new',
  casa.brain_apply_write('f0000000-0000-0000-0000-000000000003', '{"kind":"import_batch","today":"2026-12-10","file":{"kind":"expense"},"lines":[
     {"i":2,"date":"2026-12-08","description":"Feira Livre","amount":25,"skip":true},
     {"i":3,"date":"2026-12-08","description":"Feira Livre","amount":25,"category":"Alimentação"}]}') - 'ids'
  = '{"kind":"import_batch","file_kind":"expense","skipped":[2],"count":1,"total":25.00,"already":false,
      "by_category":[{"category":"Alimentação","count":1,"total":25.00}]}'::jsonb);
select pg_temp.check('and Casa holds two Feira Livre rows', (select count(*) = 2 from casa.expenses where description = 'Feira Livre'));
select pg_temp.check('undoing it deletes the one row it wrote',
  (casa.brain_undo_write('f0000000-0000-0000-0000-000000000003') ->> 'deleted') = '1');
select pg_temp.check('and leaves the row that was there', (select count(*) = 1 from casa.expenses where description = 'Feira Livre'));

select pg_temp.check('both ticked: the first, forced, and the second are written',
  (casa.brain_apply_write('f0000000-0000-0000-0000-000000000004', '{"kind":"import_batch","today":"2026-12-10","file":{"kind":"expense"},"lines":[
     {"i":2,"date":"2026-12-08","description":"Feira Livre","amount":25,"category":"Alimentação","force":true},
     {"i":3,"date":"2026-12-08","description":"Feira Livre","amount":25,"category":"Alimentação"}]}') - 'ids' - 'by_category')
  = '{"kind":"import_batch","file_kind":"expense","skipped":[],"count":2,"total":50.00,"already":false}'::jsonb);
select pg_temp.check('and Casa holds three', (select count(*) = 3 from casa.expenses where description = 'Feira Livre'));
select casa.brain_undo_write('f0000000-0000-0000-0000-000000000004');

-- Only the first ticked: the second, new and unticked, is not sent at all.
select pg_temp.check('only the first ticked: it alone is written',
  (casa.brain_apply_write('f0000000-0000-0000-0000-000000000005', '{"kind":"import_batch","today":"2026-12-10","file":{"kind":"expense"},"lines":[
     {"i":2,"date":"2026-12-08","description":"Feira Livre","amount":25,"category":"Alimentação","force":true}]}') - 'ids' - 'by_category')
  = '{"kind":"import_batch","file_kind":"expense","skipped":[],"count":1,"total":25.00,"already":false}'::jsonb);
select pg_temp.check('and Casa holds two', (select count(*) = 2 from casa.expenses where description = 'Feira Livre'));
select casa.brain_undo_write('f0000000-0000-0000-0000-000000000005');

select pg_temp.check('a reserving line needs no category, and one whose row is gone writes nothing',
  (casa.brain_apply_write('f0000000-0000-0000-0000-000000000006', '{"kind":"import_batch","today":"2026-12-10","file":{"kind":"expense"},"lines":[
     {"i":2,"date":"2026-12-09","description":"Sumiu","amount":7,"skip":true},
     {"i":3,"date":"2026-12-09","description":"Padaria","amount":9,"category":"Alimentação"}]}') - 'ids' - 'by_category')
  = '{"kind":"import_batch","file_kind":"expense","skipped":[2],"count":1,"total":9.00,"already":false}'::jsonb);
select pg_temp.check('the reserving line was not written', (select count(*) = 0 from casa.expenses where description = 'Sumiu'));
select casa.brain_undo_write('f0000000-0000-0000-0000-000000000006');
select pg_temp.refused('a batch of reserving lines only', gen_random_uuid(),
  '{"kind":"import_batch","today":"2026-12-10","file":{"kind":"expense"},"lines":[{"i":2,"date":"2026-12-08","description":"Feira Livre","amount":25,"skip":true}]}');
select pg_temp.check('Casa is back to the one Feira Livre row', (select count(*) = 1 from casa.expenses where description = 'Feira Livre'));

-- Nobody without a session.
reset role;
set role anon;
select pg_temp.preview_refused('the anonymous role cannot preview', '{"kind":"expense","today":"2026-12-10","lines":[{"i":1,"date":"2026-12-01","description":"X","amount":1}]}');
reset role;
