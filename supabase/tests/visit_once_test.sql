-- A visit sent again is the same visit (migration 20261229201500_phase63_visit_once.sql), on invented rows.
begin;
select plan(20);

create temp table t on commit drop as select public.finance_today() as today;
grant select on t to authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bruno Teste');

select is((select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'add_place_visit'),
  1::bigint, 'one function of that name');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);

-- Without p_id, twice is two visits, each with an id of its own.
create temp table w1 on commit drop as
  select * from public.add_place_visit(p_place_name => 'Teste Padaria', p_visited_on => (select today - 5 from t), p_rating => 4, p_items => '[{"name": "Sonho"}]');
create temp table w2 on commit drop as
  select * from public.add_place_visit(p_place_name => 'Teste Padaria', p_visited_on => (select today - 5 from t), p_rating => 4, p_items => '[{"name": "Sonho"}]');
select results_eq($$select w1.visit_id <> w2.visit_id, w1.place_id = w2.place_id, w1.place_created, w2.place_created from w1, w2$$,
  $$values (true, true, true, false)$$, 'without the id: two visits to one place, as before');

-- With one, to a new place, sent twice with other words the second time.
create temp table v1 on commit drop as
  select * from public.add_place_visit(p_place_name => 'Teste Bistrô', p_kind => 'bar', p_visited_on => (select today - 1 from t), p_rating => 4.5, p_notes => 'primeira',
    p_items => '[{"name": "Prato um", "rating": 5}, {"name": "Prato dois"}]', p_id => '00000000-0000-0000-0000-000000000b01');
select results_eq($$select visit_id, place, place_created, visited_on - today from v1, t$$,
  $$values ('00000000-0000-0000-0000-000000000b01'::uuid, 'Teste Bistrô', true, -1)$$, 'the visit has the id of the form, and its place is new');
create temp table v2 on commit drop as
  select * from public.add_place_visit(p_place_name => 'Teste Bistrô', p_kind => 'bar', p_visited_on => (select today - 2 from t), p_rating => 1, p_notes => 'segunda',
    p_items => '[{"name": "Prato três"}]', p_id => '00000000-0000-0000-0000-000000000b01');
select results_eq('select * from v2', 'select * from v1', 'sent again: the same answer, that the place is new included');
select is((select count(*) from public.place_visits where place_id = (select place_id from v1)), 1::bigint, 'sent again: one visit');
select is((select count(*) from public.places where name = 'Teste Bistrô'), 1::bigint, 'sent again: one place');
select results_eq($$select name from public.visit_items where visit_id = (select visit_id from v1) order by name$$,
  $$values ('Prato dois'), ('Prato um')$$, 'sent again: its dishes once');
select results_eq($$select rating, notes, visited_on - today from public.place_visits, t where id = (select visit_id from v1)$$,
  $$values (4.5, 'primeira', -1)$$, 'sent again: the first words are kept');

-- To a place that was there since yesterday, and wanted. All of a test has one instant, and the instant is what says that a visit brought its place.
insert into public.places (id, name, wants_to_go, created_at) values ('00000000-0000-0000-0000-000000000c01', 'Teste Mirante', true, now() - interval '1 day');
create temp table k1 on commit drop as
  select * from public.add_place_visit(p_place_id => '00000000-0000-0000-0000-000000000c01', p_id => '00000000-0000-0000-0000-000000000b02');
create temp table k2 on commit drop as
  select * from public.add_place_visit(p_place_id => '00000000-0000-0000-0000-000000000c01', p_id => '00000000-0000-0000-0000-000000000b02');
select results_eq('select * from k2', 'select * from k1', 'a known place: the same answer');
select results_eq('select place_created from k1', 'values (false)', 'a known place: not created');
select results_eq($$select wants_to_go, (select count(*) from public.place_visits v where v.place_id = p.id) from public.places p where id = (select place_id from k1)$$,
  $$values (false, 1::bigint)$$, 'a known place: off Quero ir, with one visit');

-- Sent again, a day that would be refused is not looked at: what is there is what is answered. A new one is refused.
select results_eq($$select visited_on from public.add_place_visit(p_place_id => (select place_id from v1), p_visited_on => (select today + 1 from t), p_id => '00000000-0000-0000-0000-000000000b01')$$,
  'select today - 1 from t', 'sent again with a day to come: the visit that is there');
select throws_ok($$select public.add_place_visit(p_place_name => 'Teste Novo', p_visited_on => (select today + 1 from t), p_id => '00000000-0000-0000-0000-000000000b03')$$,
  'P0001', 'a visit cannot be in the future', 'refused: a day to come');
select is((select count(*) from public.places where name = 'Teste Novo'), 0::bigint, 'refused: nothing written, not even the place');

-- By the other member.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a2", "role": "authenticated"}', true);
select results_eq($$select * from public.add_place_visit(p_place_name => 'Outro nome', p_id => '00000000-0000-0000-0000-000000000b01')$$,
  'select * from v1', 'the second sent by the other member: the same visit');
select is((select count(*) from public.places where name = 'Outro nome'), 0::bigint, 'the second sent by the other member: no other place');

-- By who is no member, with an id that is there and with a new one, and by nobody.
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select throws_ok($$select public.add_place_visit(p_place_name => 'Teste X', p_id => '00000000-0000-0000-0000-000000000b04')$$, '42501', null, 'non-member: records nothing');
select throws_ok($$select public.add_place_visit(p_place_name => 'Teste X', p_id => '00000000-0000-0000-0000-000000000b01')$$, '42501', null, 'non-member: is not told of a visit that is there');
set local role anon;
select throws_ok($$select public.add_place_visit(p_place_name => 'Teste X', p_id => '00000000-0000-0000-0000-000000000b05')$$, '42501', null, 'anon: may not call it');
reset role;
select is((select count(*) from public.places where name = 'Teste X') + (select count(*) from public.place_visits where id::text like '%b04' or id::text like '%b05'), 0::bigint, 'nothing was written by either');

select * from finish();
rollback;
