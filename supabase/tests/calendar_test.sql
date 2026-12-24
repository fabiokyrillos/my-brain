-- The calendar link (migration 20261224195846_phase27_calendar_link.sql), on invented rows. The secrets are kept only in
-- this session, and rolled back with it.
-- Run against the local stack: npx supabase test db
begin;
select plan(89);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bia Teste');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.i(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-000000000e' || lpad(n::text, 2, '0'))::uuid $$;
-- The secrets of the test, by a name.
create function pg_temp.keep(name text, secret text) returns void language sql as $$ select set_config('test.' || name, secret, true) $$;
create function pg_temp.secret(name text) returns text language sql stable as $$ select current_setting('test.' || name) $$;
-- What a secret gives of a kind: the numbers of its rows, in the order of the function.
create function pg_temp.told(secret text, p_kind text) returns text language sql volatile as $$
  select coalesce(string_agg(right(f.uid, 2)::integer::text, ',' order by f.n), '') from (select r.*, row_number() over () n from public.calendar_feed(secret) r) f where f.kind = p_kind
$$;
create function pg_temp.many(secret text) returns integer language sql volatile as $$ select count(*)::integer from public.calendar_feed(secret) $$;

-- Who may run what, and what each runs as.
select ok(not has_function_privilege('anon', 'public.calendar_link_new()', 'execute'), 'calendar_link_new: not for anon');
select ok(has_function_privilege('authenticated', 'public.calendar_link_new()', 'execute'), 'calendar_link_new: for who is signed in');
select ok(has_function_privilege('anon', 'public.calendar_feed(text)', 'execute'), 'calendar_feed: for anon');
select ok(has_function_privilege('authenticated', 'public.calendar_feed(text)', 'execute'), 'calendar_feed: for who is signed in');
select ok(not has_function_privilege('anon', 'public.calendar_alarms(integer)', 'execute'), 'calendar_alarms: not for anon');
select ok(not has_function_privilege('authenticated', 'public.calendar_alarms(integer)', 'execute'), 'calendar_alarms: nor for who is signed in');
select ok((select bool_and(prosecdef and proconfig = array['search_path=""']) from pg_proc where oid in ('public.calendar_link_new()'::regprocedure, 'public.calendar_feed(text)'::regprocedure)), 'both run as their owner, with no search path');

-- The table: what may be read and done.
select ok((select relrowsecurity from pg_class where oid = 'public.calendar_links'::regclass), 'the table has row security');
select ok(not has_any_column_privilege('anon', 'public.calendar_links', 'select, insert, update, references') and not has_table_privilege('anon', 'public.calendar_links', 'select, insert, update, delete, truncate'), 'anon: nothing');
select ok(not has_column_privilege('authenticated', 'public.calendar_links', 'token_hash', 'select'), 'signed in: the hash is not read');
select ok(has_column_privilege('authenticated', 'public.calendar_links', 'member_id', 'select') and has_column_privilege('authenticated', 'public.calendar_links', 'created_at', 'select') and has_column_privilege('authenticated', 'public.calendar_links', 'last_read_at', 'select'), 'signed in: the other three are');
select ok(not has_any_column_privilege('authenticated', 'public.calendar_links', 'insert, update') and not has_table_privilege('authenticated', 'public.calendar_links', 'insert, update, truncate'), 'signed in: writes no row');
select ok(has_table_privilege('authenticated', 'public.calendar_links', 'delete'), 'signed in: may delete');

-- When a calendar rings.
select is(public.calendar_alarms(null), array['PT9H'], 'no days of warning said: at nine of the day');
select is(public.calendar_alarms(0), array['PT9H'], 'none: the same');
select is(public.calendar_alarms(1), array['PT9H', '-P0DT15H'], 'one: at nine of the day before too');
select is(public.calendar_alarms(7), array['PT9H', '-P6DT15H'], 'seven');
select is(public.calendar_alarms(30), array['PT9H', '-P29DT15H'], 'thirty');
select results_eq(
  $$select n from generate_series(1, 365) n where timestamp '2031-05-17' - ltrim((public.calendar_alarms(n))[2], '-')::interval is distinct from timestamp '2031-05-17 09:00' - n * interval '1 day'$$,
  $$select 1 where false$$, 'any number of days: nine in the morning, that many days before');

-- Making a link.
set local role authenticated;
select pg_temp.sign_in('dead');
select throws_ok('select public.calendar_link_new()', '42501', 'only a member has a calendar link', 'an account that is no member makes none');
select set_config('request.jwt.claims', '', true);
select throws_ok('select public.calendar_link_new()', '42501', 'only a member has a calendar link', 'nor does no account');
select pg_temp.sign_in('a1');
select is((select count(*)::integer from public.calendar_links), 0, 'none was made');
select pg_temp.keep('first', public.calendar_link_new());
select matches(pg_temp.secret('first'), '^[0-9a-f]{64}$', 'the secret: 64 characters of 0-9a-f');
select results_eq('select member_id, last_read_at from public.calendar_links', $$values ('00000000-0000-0000-0000-0000000000a1'::uuid, null::timestamptz)$$, 'their own link, not read yet');
select throws_ok('select token_hash from public.calendar_links', '42501', null, 'the hash is refused');
select throws_ok('select * from public.calendar_links', '42501', null, 'and so is everything at once');
select throws_ok($$insert into public.calendar_links (member_id, token_hash) values ('00000000-0000-0000-0000-0000000000a1', 'x')$$, '42501', null, 'a row is not written by hand');
select throws_ok($$update public.calendar_links set last_read_at = null$$, '42501', null, 'nor changed');
select pg_temp.sign_in('b2');
select is((select count(*)::integer from public.calendar_links), 0, 'the other member does not see that there is one');
with gone as (delete from public.calendar_links returning member_id)
select is((select count(*)::integer from gone), 0, 'nor deletes it');
select pg_temp.keep('other', public.calendar_link_new());
select isnt(pg_temp.secret('other'), pg_temp.secret('first'), 'each has a secret of their own');
select is((select count(*)::integer from public.calendar_links), 1, 'and sees only it');
select pg_temp.sign_in('dead');
select is((select count(*)::integer from public.calendar_links), 0, 'an account that is no member sees none');
reset role;
select is((select count(*)::integer from public.calendar_links), 2, 'two links, one for each member');
select is((select token_hash from public.calendar_links where member_id = '00000000-0000-0000-0000-0000000000a1'), encode(sha256(convert_to(pg_temp.secret('first'), 'UTF8')), 'hex'), 'only the hash is kept');
select is((select count(*)::integer from public.calendar_links c where to_jsonb(c)::text like '%' || pg_temp.secret('first') || '%'), 0, 'and the secret nowhere in the row');

-- What it shows. Of the first member, unless said.
select set_config('request.jwt.claims', '', true);
insert into public.reminders (id, owner_id, visibility, title, due_at, recurrence, done_at, notes) values
  (pg_temp.i(1), '00000000-0000-0000-0000-0000000000a1', 'private',   'Meu, uma vez', '2031-05-20 17:05:00+00', 'none', null, 'nota que não aparece'),
  (pg_temp.i(2), '00000000-0000-0000-0000-0000000000a1', 'household', 'Nosso, diário', '2031-05-21 10:00:00+00', 'daily', null, null),
  (pg_temp.i(3), '00000000-0000-0000-0000-0000000000b2', 'private',   'Dela, semanal', '2031-05-22 10:00:00+00', 'weekly', null, null),
  (pg_temp.i(4), '00000000-0000-0000-0000-0000000000b2', 'household', 'Dela e nosso, mensal', '2031-01-31 10:00:00+00', 'monthly', null, null),
  (pg_temp.i(5), '00000000-0000-0000-0000-0000000000a1', 'private',   'Meu, anual', '2028-02-29 10:00:00+00', 'yearly', null, null),
  (pg_temp.i(6), '00000000-0000-0000-0000-0000000000a1', 'household', 'Feito', '2031-05-20 10:00:00+00', 'none', '2031-05-20 11:00:00+00', null);
insert into public.important_dates (id, title, event_date, is_yearly, notify_days_before) values
  (pg_temp.i(11), 'Todo ano', '1990-02-28', true, 7),
  (pg_temp.i(12), 'Uma vez', '2031-12-31', false, 0),
  (pg_temp.i(13), 'Um dia antes', '2024-02-29', true, 1);
insert into public.countries (code, name) values ('ZZ', 'País Teste') on conflict do nothing;
insert into public.cities (id, name, country_code) values (pg_temp.i(90), 'Cidade Teste', 'ZZ');
insert into public.trips (id, title, notes) values
  (pg_temp.i(21), 'Uma parada', 'nota que não aparece'), (pg_temp.i(22), 'Três paradas', null), (pg_temp.i(23), 'Sem parada', null);
insert into public.trip_stops (trip_id, city_id, starts_on, ends_on) values
  (pg_temp.i(21), pg_temp.i(90), '2031-07-01', '2031-07-01'),
  (pg_temp.i(22), pg_temp.i(90), '2031-12-20', '2031-12-31'),
  (pg_temp.i(22), pg_temp.i(90), '2031-12-10', '2031-12-15'),
  (pg_temp.i(22), pg_temp.i(90), '2031-12-15', '2031-12-20');
insert into public.entries (id, owner_id, visibility, summary, raw_text, expires_on, warn_days) values
  (pg_temp.i(31), '00000000-0000-0000-0000-0000000000a1', 'private',   'Resumo meu', 'texto que não aparece', '2031-12-31', 0),
  (pg_temp.i(32), '00000000-0000-0000-0000-0000000000a1', 'household', null, repeat('é', 130), '2032-02-28', 30),
  (pg_temp.i(33), '00000000-0000-0000-0000-0000000000b2', 'private',   'Resumo dela', 'dela', '2031-06-01', 1),
  (pg_temp.i(34), '00000000-0000-0000-0000-0000000000b2', 'household', '   ', 'Texto dela e nosso', '2031-06-02', 7),
  (pg_temp.i(35), '00000000-0000-0000-0000-0000000000a1', 'private',   'Não vence', 'x', null, 30);

-- With no session, as the calendar asks.
set local role anon;
select is(pg_temp.told(pg_temp.secret('first'), 'reminder'), '1,2,4,5', 'first member: their reminders and those of the house, the open ones');
select is(pg_temp.told(pg_temp.secret('other'), 'reminder'), '2,3,4', 'the other member: theirs and those of the house');
select is(pg_temp.told(pg_temp.secret('first'), 'date'), '11,12,13', 'the dates, for the first');
select is(pg_temp.told(pg_temp.secret('other'), 'date'), '11,12,13', 'and for the other');
select is(pg_temp.told(pg_temp.secret('first'), 'trip'), '21,22', 'the trips with a stop, for the first');
select is(pg_temp.told(pg_temp.secret('other'), 'trip'), '21,22', 'and for the other');
select is(pg_temp.told(pg_temp.secret('first'), 'expiry'), '31,32,34', 'what expires, of the first and of the house');
select is(pg_temp.told(pg_temp.secret('other'), 'expiry'), '32,33,34', 'and of the other and of the house');
select is(pg_temp.many(pg_temp.secret('first')), 12, 'and nothing else, for the first');
select is(pg_temp.many(pg_temp.secret('other')), 11, 'nor for the other');
select results_eq($$select kind from public.calendar_feed(pg_temp.secret('other'))$$, $$values ('date'), ('date'), ('date'), ('expiry'), ('expiry'), ('expiry'), ('reminder'), ('reminder'), ('reminder'), ('trip'), ('trip')$$, 'in the order of the kinds');

-- Each field of each kind.
select results_eq($$select * from public.calendar_feed(pg_temp.secret('first')) where uid = 'reminder-' || pg_temp.i(1)$$,
  $$values ('reminder-' || pg_temp.i(1), 'reminder', 'Meu, uma vez', null::date, null::date, '2031-05-20 17:05:00+00'::timestamptz, null::text, array['PT0S'])$$, 'a reminder: its moment, no repetition, an alert at it');
select results_eq($$select right(uid, 2), repeats from public.calendar_feed(pg_temp.secret('first')) where kind = 'reminder'$$, $$values ('01', null), ('02', 'daily'), ('04', 'monthly'), ('05', 'yearly')$$, 'how each reminder repeats');
select results_eq($$select repeats from public.calendar_feed(pg_temp.secret('other')) where uid = 'reminder-' || pg_temp.i(3)$$, $$values ('weekly')$$, 'and weekly');
select results_eq($$select * from public.calendar_feed(pg_temp.secret('first')) where uid = 'date-' || pg_temp.i(11)$$,
  $$values ('date-' || pg_temp.i(11), 'date', 'Todo ano', '1990-02-28'::date, '1990-03-01'::date, null::timestamptz, 'yearly', array['PT9H', '-P6DT15H'])$$, 'a yearly date: from the day it happened, a day long');
select results_eq($$select * from public.calendar_feed(pg_temp.secret('first')) where uid = 'date-' || pg_temp.i(12)$$,
  $$values ('date-' || pg_temp.i(12), 'date', 'Uma vez', '2031-12-31'::date, '2032-01-01'::date, null::timestamptz, null::text, array['PT9H'])$$, 'a date that happens once, with no notice');
select results_eq($$select on_day, until_day, repeats, alarms from public.calendar_feed(pg_temp.secret('first')) where uid = 'date-' || pg_temp.i(13)$$,
  $$values ('2024-02-29'::date, '2024-03-01'::date, 'yearly', array['PT9H', '-P0DT15H'])$$, 'one on 29 February, a day of notice');
select results_eq($$select * from public.calendar_feed(pg_temp.secret('first')) where uid = 'trip-' || pg_temp.i(21)$$,
  $$values ('trip-' || pg_temp.i(21), 'trip', 'Uma parada', '2031-07-01'::date, '2031-07-02'::date, null::timestamptz, null::text, array[]::text[])$$, 'a trip of one stop of one day: no alert');
select results_eq($$select on_day, until_day, alarms from public.calendar_feed(pg_temp.secret('first')) where uid = 'trip-' || pg_temp.i(22)$$,
  $$values ('2031-12-10'::date, '2032-01-01'::date, array[]::text[])$$, 'one of three: from the first day of all to the last');
select results_eq($$select * from public.calendar_feed(pg_temp.secret('first')) where uid = 'expiry-' || pg_temp.i(31)$$,
  $$values ('expiry-' || pg_temp.i(31), 'expiry', 'Resumo meu', '2031-12-31'::date, '2032-01-01'::date, null::timestamptz, null::text, array['PT9H'])$$, 'an expiry: its summary, its day, no days of warning');
select results_eq($$select title, on_day, until_day, alarms from public.calendar_feed(pg_temp.secret('first')) where uid = 'expiry-' || pg_temp.i(32)$$,
  $$values (repeat('é', 120), '2032-02-28'::date, '2032-02-29'::date, array['PT9H', '-P29DT15H'])$$, 'with no summary, the beginning of the text, and thirty days');
select results_eq($$select title from public.calendar_feed(pg_temp.secret('first')) where uid = 'expiry-' || pg_temp.i(34)$$, $$values ('Texto dela e nosso')$$, 'a blank summary is none');
select is((select count(*)::integer from public.calendar_feed(pg_temp.secret('first')) f where f::text ~ 'não aparece'), 0, 'no note and no text of a record');
select is((select count(*)::integer from public.calendar_feed(pg_temp.secret('first')) f where f.title ~ '^(Dela, semanal|Resumo dela|Feito|Não vence|Sem parada)$'), 0, 'nothing private of the other, nothing done, nothing with no day');

-- What is not a secret gives nothing, and reads as nothing.
select is(pg_temp.many(null), 0, 'null');
select is(pg_temp.many(''), 0, 'no secret');
select is(pg_temp.many(left(pg_temp.secret('first'), 63)), 0, '63 characters');
select is(pg_temp.many(pg_temp.secret('first') || '0'), 0, '65');
select is(pg_temp.many(upper(pg_temp.secret('first')) || ''), 0, 'capitals');
select is(pg_temp.many(translate(left(pg_temp.secret('first'), 1), '0123456789abcdef', '123456789abcdef0') || substr(pg_temp.secret('first'), 2)), 0, 'a character changed');
select is(pg_temp.many(repeat('0', 64)), 0, 'the right form, of nobody');
select is(pg_temp.many(' ' || left(pg_temp.secret('first'), 63)), 0, 'a space in its place');
select throws_ok('select * from public.calendar_links', '42501', null, 'with no session the table is refused');
select throws_ok('select public.calendar_link_new()', '42501', null, 'and so is making a link');
reset role;
select is(pg_temp.many((select token_hash from public.calendar_links where member_id = '00000000-0000-0000-0000-0000000000a1')), 0, 'the hash itself is no secret');

-- When it was read.
select isnt((select last_read_at from public.calendar_links where member_id = '00000000-0000-0000-0000-0000000000a1'), null, 'a read is written down');
update public.calendar_links set last_read_at = null;
select is(pg_temp.many(repeat('0', 64)), 0, 'a wrong secret');
select is((select count(last_read_at)::integer from public.calendar_links), 0, 'writes nothing down');
select is(pg_temp.many(pg_temp.secret('other')), 11, 'a read of the other');
select results_eq('select member_id, last_read_at from public.calendar_links where last_read_at is not null', $$values ('00000000-0000-0000-0000-0000000000b2'::uuid, now())$$, 'is of that link alone, at its moment');
delete from public.reminders; delete from public.important_dates; delete from public.trips; delete from public.entries;
update public.calendar_links set last_read_at = null;
select is(pg_temp.many(pg_temp.secret('first')), 0, 'nothing with a day: no row');
select is((select last_read_at from public.calendar_links where member_id = '00000000-0000-0000-0000-0000000000a1'), now(), 'but it was read');

-- Another link in its place.
insert into public.important_dates (title, event_date) values ('Uma', '2031-05-17');
update public.calendar_links set created_at = '2030-01-01';
set local role authenticated;
select pg_temp.sign_in('a1');
select pg_temp.keep('second', public.calendar_link_new());
select isnt(pg_temp.secret('second'), pg_temp.secret('first'), 'another secret');
select matches(pg_temp.secret('second'), '^[0-9a-f]{64}$', 'of the same form');
select results_eq('select created_at, last_read_at from public.calendar_links', 'values (now(), null::timestamptz)', 'made now, not read yet');
set local role anon;
select is(pg_temp.many(pg_temp.secret('first')), 0, 'the one of before stops working');
select is(pg_temp.many(pg_temp.secret('second')), 1, 'the new one works');
select is(pg_temp.many(pg_temp.secret('other')), 1, 'that of the other still does');

-- Deleted.
set local role authenticated;
delete from public.calendar_links;
select is((select count(*)::integer from public.calendar_links), 0, 'their own link, deleted');
set local role anon;
select is(pg_temp.many(pg_temp.secret('second')), 0, 'no longer works');
select is(pg_temp.many(pg_temp.secret('other')), 1, 'and that of the other does');
reset role;
select is((select count(*)::integer from public.calendar_links), 1, 'only one was deleted');
delete from public.important_dates;
delete from public.cities;
delete from public.members where id = '00000000-0000-0000-0000-0000000000b2';
select is((select count(*)::integer from public.calendar_links), 0, 'the member gone, the link goes');

select * from finish();
rollback;
