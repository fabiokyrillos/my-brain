-- What expires (migration 20261224183327_phase26_expiries.sql), on invented rows. "Today" is a fixed day, only in here.
-- Run against the local stack: npx supabase test db
begin;
select plan(56);

create or replace function public.finance_today() returns date language sql stable set search_path = '' as $$ select date '2031-05-17' $$;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b2', 'Bia Teste');
insert into public.categories (id, kind, name) values ('00000000-0000-0000-0000-0000000000c1', 'expense', 'Teste');
insert into public.transactions (id, kind, occurred_on, description, amount, category_id, payment_method) values
  ('00000000-0000-0000-0000-0000000000f1', 'expense', '2031-02-09', 'Geladeira Teste', 100, '00000000-0000-0000-0000-0000000000c1', 'pix'),
  ('00000000-0000-0000-0000-0000000000f2', 'expense', '2030-11-20', 'Fogão Teste', 50, '00000000-0000-0000-0000-0000000000c1', 'pix');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.e(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-000000000e' || lpad(n::text, 2, '0'))::uuid $$;
-- The numbers of the records that `expiries` answers, in its order.
create function pg_temp.told(p_all boolean) returns text language sql stable as $$
  select coalesce(string_agg(right(x.entry_id::text, 2)::integer::text, ',' order by x.n), '') from (select r.*, row_number() over () n from public.expiries(p_all) r) x
$$;
-- "days_left/state" of one.
create function pg_temp.state(n integer, p_all boolean default true) returns text language sql stable as $$
  select r.days_left || '/' || r.state from public.expiries(p_all) r where r.entry_id = pg_temp.e(n)
$$;

-- Who may run it, and what it runs as.
select ok(not has_function_privilege('anon', 'public.expiries(boolean)', 'execute'), 'expiries: not for anon');
select ok(has_function_privilege('authenticated', 'public.expiries(boolean)', 'execute'), 'expiries: for who is signed in');
select ok(not (select prosecdef from pg_proc where oid = 'public.expiries(boolean)'::regprocedure), 'it runs as who asks');
select ok((select provolatile from pg_proc where oid = 'public.expiries(boolean)'::regprocedure) = 's', 'and writes nothing');

-- The columns, as a member.
set local role authenticated;
select pg_temp.sign_in('a1');
select is(pg_temp.told(true), '', 'nothing yet: no row');
select lives_ok($$insert into public.entries (id, raw_text) values (pg_temp.e(1), 'sem vencimento')$$, 'a record with no expiry');
select results_eq($$select expires_on, warn_days, transaction_id from public.entries where id = pg_temp.e(1)$$, $$values (null::date, 30, null::uuid)$$, 'expires never, 30 days, of no purchase');
select is(pg_temp.told(true), '', 'and is not among what expires');
select throws_ok($$update public.entries set warn_days = -1 where id = pg_temp.e(1)$$, '23514', null, 'refused: a warning under 0');
select throws_ok($$update public.entries set warn_days = 366 where id = pg_temp.e(1)$$, '23514', null, 'refused: a warning over 365');
select throws_ok($$update public.entries set warn_days = null where id = pg_temp.e(1)$$, '23502', null, 'refused: no number of days');
select lives_ok($$update public.entries set warn_days = 0 where id = pg_temp.e(1)$$, 'the least');
select lives_ok($$update public.entries set warn_days = 365 where id = pg_temp.e(1)$$, 'and the most');
select throws_ok($$update public.entries set transaction_id = '00000000-0000-0000-0000-0000000000f9' where id = pg_temp.e(1)$$, '23503', null, 'refused: a purchase that does not exist');
select lives_ok($$update public.entries set expires_on = '1999-01-01' where id = pg_temp.e(1)$$, 'a day long past is accepted');
select is(pg_temp.state(1), '-11824/expired', 'and has expired');
select lives_ok($$update public.entries set expires_on = null, warn_days = 30 where id = pg_temp.e(1)$$, 'it is taken away');
select is(pg_temp.told(true), '', 'and nothing expires again');
select throws_ok($$update public.entries set expires_on = '2031-06-01', raw_text = 'outro' where id = pg_temp.e(1)$$, null, null, 'refused: the original text does not change with it');
select results_eq($$select raw_text, expires_on from public.entries where id = pg_temp.e(1)$$, $$values ('sem vencimento', null::date)$$, 'and neither of the two was written');

-- Each state, at its edges. Of the first member.
insert into public.entries (id, visibility, summary, raw_text, expires_on, warn_days, transaction_id, created_at) values
  (pg_temp.e(2), 'private',   'Venceu ontem',       'dois',   '2031-05-16', 0,   null, '2031-01-01'),
  (pg_temp.e(3), 'household', 'Vence hoje',         'três',   '2031-05-17', 0,   null, '2031-01-01'),
  (pg_temp.e(4), 'private',   'Amanhã, no dia',     'quatro', '2031-05-18', 0,   null, '2031-01-01'),
  (pg_temp.e(5), 'private',   'No fim do aviso',    'cinco',  '2031-06-01', 15,  null, '2031-01-01'),
  (pg_temp.e(6), 'household', 'Um dia antes dele',  'seis',   '2031-06-02', 15,  '00000000-0000-0000-0000-0000000000f1', '2031-01-01'),
  (pg_temp.e(7), 'private',   'O maior aviso',      'sete',   '2032-05-16', 365, null, '2031-01-01'),
  (pg_temp.e(8), 'household', 'Muito longe',        'oito',   '2040-01-31', 365, null, '2031-01-01');
select is(pg_temp.state(2), '-1/expired', 'yesterday: expired, whatever its warning');
select is(pg_temp.state(3), '0/soon', 'today: not expired yet');
select is(pg_temp.state(4), '1/later', 'tomorrow, with the warning on the day: later');
select is(pg_temp.state(5), '15/soon', 'the first day of the warning');
select is(pg_temp.state(6), '16/later', 'the day before it');
select is(pg_temp.state(7), '365/soon', 'a year ahead, warned a year ahead');
select is(pg_temp.state(8), '3181/later', 'far');
select is(pg_temp.told(true), '2,3,4,5,6,7,8', 'all: the first to expire first');
select is(pg_temp.told(false), '2,3,5,7', 'only what needs attention: expired and soon');
select is(pg_temp.told(null), '2,3,4,5,6,7,8', 'null is all');
select is((select count(*)::integer from public.expiries()), 7, 'and so is nothing said');
select is(pg_temp.state(4, false), null, 'what is later is not in the second');

-- The order of those of one day: by when they were saved, then by id.
insert into public.entries (id, summary, raw_text, expires_on, created_at) values
  (pg_temp.e(13), 'C', 'c', '2031-05-20', '2031-01-03'),
  (pg_temp.e(12), 'B', 'b', '2031-05-20', '2031-01-02'),
  (pg_temp.e(11), 'A', 'a', '2031-05-20', '2031-01-03');
select is(pg_temp.told(false), '2,3,12,11,13,5,7', 'of one day: the first saved first, then by id');
delete from public.entries where id in (pg_temp.e(11), pg_temp.e(12), pg_temp.e(13));

-- The title.
insert into public.entries (id, summary, raw_text, expires_on) values
  (pg_temp.e(21), null, 'O texto é o título', '2031-05-21'),
  (pg_temp.e(22), '   ', 'Resumo em branco', '2031-05-22'),
  (pg_temp.e(23), null, repeat('x', 200), '2031-05-23');
select is((select title from public.expiries() where entry_id = pg_temp.e(2)), 'Venceu ontem', 'the title is the summary');
select is((select title from public.expiries() where entry_id = pg_temp.e(21)), 'O texto é o título', 'with none, the text');
select is((select title from public.expiries() where entry_id = pg_temp.e(22)), 'Resumo em branco', 'and with a blank one');
select is((select length(title) from public.expiries() where entry_id = pg_temp.e(23)), 120, 'of a long text, its beginning');
delete from public.entries where id in (pg_temp.e(21), pg_temp.e(22), pg_temp.e(23));

-- Its files and its purchase.
select is((select files from public.expiries() where entry_id = pg_temp.e(3)), 0, 'no file: zero');
insert into public.attachments (entry_id, storage_path, mime_type, size_bytes)
select pg_temp.e(n), pg_temp.e(n) || '/' || gen_random_uuid(), 'image/jpeg', 10 from (values (3), (3), (6)) v (n);
select is((select files from public.expiries() where entry_id = pg_temp.e(3)), 2, 'how many it has');
select is((select count(*)::integer from public.expiries() where entry_id = pg_temp.e(3)), 1, 'in one row');
select results_eq(
  $$select files, visibility, owner_id, transaction_id, purchase, purchased_on, warn_days from public.expiries() where entry_id = pg_temp.e(6)$$,
  $$values (1, 'household', '00000000-0000-0000-0000-0000000000a1'::uuid, '00000000-0000-0000-0000-0000000000f1'::uuid, 'Geladeira Teste', date '2031-02-09', 15)$$,
  'the purchase, with its day, and whose the record is');
select results_eq($$select transaction_id, purchase, purchased_on from public.expiries() where entry_id = pg_temp.e(3)$$, $$values (null::uuid, null::text, null::date)$$, 'of no purchase: nothing');

-- What each may read.
select pg_temp.sign_in('b2');
select is(pg_temp.told(true), '3,6,8', 'the other member: only what is of the house');
select is(pg_temp.told(false), '3', 'and of it what needs attention');
select is((select files from public.expiries() where entry_id = pg_temp.e(3)), 2, 'with its files');
select is((select owner_id from public.expiries() where entry_id = pg_temp.e(3)), '00000000-0000-0000-0000-0000000000a1'::uuid, 'and who wrote it');
select is((select purchase from public.expiries() where entry_id = pg_temp.e(6)), 'Geladeira Teste', 'and its purchase');
select pg_temp.sign_in('dead');
select is(pg_temp.told(true), '', 'an account that is not a member: nothing');
select throws_ok($$insert into public.entries (raw_text, expires_on) values ('de fora', '2031-06-01')$$, '42501', null, 'and saves nothing');
reset role;
set local role anon;
select throws_ok($$select * from public.expiries()$$, '42501', null, 'who is not signed in may not ask');
reset role;

-- The link goes with the purchase, and the record stays.
set local role authenticated;
select pg_temp.sign_in('b2');
select lives_ok($$delete from public.transactions where id = '00000000-0000-0000-0000-0000000000f1'$$, 'the purchase is deleted');
select results_eq($$select transaction_id, purchase, purchased_on, expires_on, files from public.expiries() where entry_id = pg_temp.e(6)$$, $$values (null::uuid, null::text, null::date, date '2031-06-02', 1)$$, 'the record stays, with its day and its file, of no purchase');
select pg_temp.sign_in('a1');
update public.entries set transaction_id = '00000000-0000-0000-0000-0000000000f2' where id in (pg_temp.e(2), pg_temp.e(6));
select is((select count(*)::integer from public.expiries() where transaction_id = '00000000-0000-0000-0000-0000000000f2'), 2, 'one purchase may have two records');
select pg_temp.sign_in('b2');
select is((select count(*)::integer from public.expiries() where transaction_id = '00000000-0000-0000-0000-0000000000f2'), 1, 'of which the other member is told of the one of the house');
select pg_temp.sign_in('a1');
delete from public.entries where id = pg_temp.e(6);
select results_eq($$select description, amount, occurred_on from public.transactions where id = '00000000-0000-0000-0000-0000000000f2'$$, $$values ('Fogão Teste', 50.00, date '2030-11-20')$$, 'the record deleted, the purchase is as it was');
select is(pg_temp.told(true), '2,3,4,5,7,8', 'and the others are all there');

select * from finish();
rollback;
