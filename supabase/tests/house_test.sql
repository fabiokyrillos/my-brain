-- The house (migration 20261221153034_phase4a_house.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(46);

create temp table t on commit drop as select public.finance_today() as today;
grant select on t to authenticated, service_role;
-- The hosted project gives service_role its rights on tables by default; the local image does not.
grant select on public.members to service_role;
grant select, update on public.chores, public.important_dates to service_role;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name, phone) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste', '5500900000001'),
  ('00000000-0000-0000-0000-0000000000a2', 'Bruno Teste', null);

-- Two members, one with a phone. Three chores: late, due today, ahead; and one switched off.
insert into public.chores (id, title, every_days, next_due_on, is_active)
select v.id::uuid, v.title, v.every, t.today + v.delta, v.active
from t, (values
  ('00000000-0000-0000-0000-0000000000b1', 'Teste atrasada', 7, -3, true),
  ('00000000-0000-0000-0000-0000000000b2', 'Teste hoje', 30, 0, true),
  ('00000000-0000-0000-0000-0000000000b3', 'Teste adiante', 15, 4, true),
  ('00000000-0000-0000-0000-0000000000b4', 'Teste inativa', 10, -9, false)
) v (id, title, every, delta, active);

-- As the first member, under RLS.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-0000000000a1", "role": "authenticated"}', true);

-- chores_overview: both sides of today.
select results_eq(
  $$select title, days_until, status, last_done_on is null, times_done from public.chores_overview() where title like 'Teste %'$$,
  $$values ('Teste atrasada', -3, 'late', true, 0), ('Teste hoje', 0, 'today', true, 0), ('Teste adiante', 4, 'ahead', true, 0)$$,
  'overview: late, today and ahead, late ones first, the inactive one left out');
select is((select count(*) from public.chores_overview(true) where title = 'Teste inativa' and not is_active), 1::bigint,
  'overview: the inactive one when asked for');

-- complete_chore.
create temp table done1 on commit drop as
  select * from public.complete_chore('00000000-0000-0000-0000-0000000000b1');
select results_eq(
  $$select d.title, d.done_on - t.today, d.next_due_on - t.today from done1 d, t$$,
  $$values ('Teste atrasada', 0, 7)$$, 'done today: the due date is today plus the interval');
select results_eq(
  $$select last_done_by, times_done, days_until, status from public.chores_overview() where title = 'Teste atrasada'$$,
  $$values ('Ana Teste', 1, 7, 'ahead')$$, 'done by the caller by default');
create temp table done2 on commit drop as
  select * from public.complete_chore('00000000-0000-0000-0000-0000000000b2', (select today - 1 from t),
    '00000000-0000-0000-0000-0000000000a2', 'whatsapp');
select results_eq(
  $$select o.last_done_by, o.last_done_on - t.today, o.next_due_on - t.today, k.source
    from public.chores_overview() o, t, public.chore_completions k
    where o.title = 'Teste hoje' and k.id = (select completion_id from done2)$$,
  $$values ('Bruno Teste', -1, 29, 'whatsapp')$$, 'done yesterday by the other member');
create temp table done3 on commit drop as
  select * from public.complete_chore('00000000-0000-0000-0000-0000000000b1', (select today - 5 from t));
select is((select next_due_on - today from done3, t), 7, 'an earlier day does not move the due date back');
select throws_ok(
  $$select public.complete_chore('00000000-0000-0000-0000-0000000000b1', (select today + 1 from t))$$,
  'P0001', 'a chore cannot be done in the future', 'refused: a future day');
select throws_ok(
  $$select public.complete_chore('00000000-0000-0000-0000-0000000000ff')$$,
  'P0001', 'chore not found', 'refused: a chore that does not exist');

-- undo_chore_completion.
select is((select next_due_on - today from public.undo_chore_completion((select completion_id from done3)), t), 7,
  'undo of an earlier completion keeps the due date');
select is((select next_due_on - today from public.undo_chore_completion((select completion_id from done1)), t), -3,
  'undo of the latest one returns to the due date it had');
select is((select times_done from public.chores_overview() where title = 'Teste atrasada'), 0, 'undo deletes the completion');
select throws_ok(
  $$select public.undo_chore_completion((select completion_id from done1))$$,
  'P0001', 'completion not found', 'refused: undoing twice');

-- shopping_add.
create temp table item on commit drop as select * from public.shopping_add('  Item Teste ', null, 'whatsapp');
select results_eq($$select name, quantity, already_listed from item$$, $$values ('Item Teste', null::text, false)$$,
  'a new item, its name trimmed');
select is((select added_by from public.shopping_items where id = (select item_id from item)),
  '00000000-0000-0000-0000-0000000000a1'::uuid, 'added by the caller');
select results_eq($$select item_id = (select item_id from item), quantity, already_listed from public.shopping_add('item teste', '2 caixas')$$,
  $$values (true, '2 caixas', true)$$, 'already listed: the quantity is updated');
select results_eq($$select quantity, already_listed from public.shopping_add('ITEM TESTE')$$,
  $$values ('2 caixas', true)$$, 'already listed, no quantity given: it stays');
select is((select count(*) from public.shopping_items where lower(name) = 'item teste'), 1::bigint, 'never listed twice');
update public.shopping_items set bought_at = now(), bought_by = auth.uid() where id = (select item_id from item);
select results_eq($$select item_id <> (select item_id from item), quantity, already_listed from public.shopping_add('Item Teste')$$,
  $$values (true, null::text, false)$$, 'after it was bought: a new item');
select throws_ok(
  $$update public.shopping_items set bought_at = null where id = (select item_id from item)$$,
  '23505', null, 'a bought item cannot return while one with its name is open');
select throws_ok($$select public.shopping_add('   ')$$, 'P0001', 'an item needs a name', 'refused: an empty name');

-- next_occurrence.
select is(public.next_occurrence('1990-05-12', true, '2026-03-01'), '2026-05-12'::date, 'later this year');
select is(public.next_occurrence('1990-05-12', true, '2026-12-21'), '2027-05-12'::date, 'already passed: next year');
select is(public.next_occurrence('1990-05-12', true, '2026-05-12'), '2026-05-12'::date, 'today');
select is(public.next_occurrence('2027-05-12', true, '2026-12-21'), '2027-05-12'::date, 'a yearly date written with a year to come');
select is(public.next_occurrence('2024-02-29', true, '2026-01-10'), '2026-02-28'::date, '29 February in a short year');
select is(public.next_occurrence('2024-02-29', true, '2027-03-01'), '2028-02-29'::date, '29 February in a leap year');
select is(public.next_occurrence('2025-05-12', false, '2026-12-21'), '2025-05-12'::date, 'a date that happens once stays');

-- dates_overview. Yearly rows hang on this year's day, so the test runs on any day of the year.
insert into public.important_dates (id, title, event_date, is_yearly, kind, notify_days_before)
select v.id::uuid, v.title, t.today + v.delta, v.yearly, v.kind, v.notify
from t, (values
  ('00000000-0000-0000-0000-0000000000d1', 'Teste data hoje', 0, false, 'anniversary', 7),
  ('00000000-0000-0000-0000-0000000000d2', 'Teste data perto', 5, false, 'birthday', 7),
  ('00000000-0000-0000-0000-0000000000d3', 'Teste data longe', 40, false, 'other', 7),
  ('00000000-0000-0000-0000-0000000000d4', 'Teste data passada', -10, false, 'other', 7),
  ('00000000-0000-0000-0000-0000000000d5', 'Teste data sem aviso', 3, false, 'other', 0)
) v (id, title, delta, yearly, kind, notify);
insert into public.important_dates (title, event_date) values ('Teste anual', (select (today - interval '1 year')::date - 1 from t));
select results_eq(
  $$select title, days_until from public.dates_overview() where title like 'Teste data%'$$,
  $$values ('Teste data hoje', 0), ('Teste data sem aviso', 3), ('Teste data perto', 5), ('Teste data longe', 40), ('Teste data passada', -10)$$,
  'dates: the nearest first, the past one last and negative');
select ok((select days_until between 360 and 366 and next_on > today and is_yearly and kind = 'birthday' and notify_days_before = 7
  from public.dates_overview(), t where title = 'Teste anual'), 'dates: a yearly one that has passed comes back next year');

-- claim_house_notices: the server's key only.
select throws_ok($$select * from public.claim_house_notices()$$, '42501', null, 'a member cannot claim the notices');
reset role;
set local role service_role;
select is((select count(*) from public.claim_house_notices('24:00')), 0::bigint, 'nothing before the hour');
create temp table c1 on commit drop as
  select * from public.claim_house_notices('00:00') where member_id = '00000000-0000-0000-0000-0000000000a1' and title like 'Teste %';
select results_eq(
  $$select notice, title, days, phone from c1 order by notice, title$$,
  $$values ('chore_due', 'Teste atrasada', 3, '5500900000001'),
           ('date_early', 'Teste data perto', 5, '5500900000001'),
           ('date_today', 'Teste data hoje', 0, '5500900000001')$$,
  'the late chore, the date ahead and the date of the day; not the inactive, the done, the far or the unannounced');
select is((select count(*) from public.claim_house_notices('00:00') where title like 'Teste %'), 0::bigint, 'each notice once');
select is((select count(*) from public.chores where title = 'Teste atrasada' and notified_for = next_due_on), 1::bigint,
  'the announced due date is kept');

-- The same date again on its own day: moved to today, it gets its same-day notice, once.
update public.important_dates set event_date = (select today from t) where id = '00000000-0000-0000-0000-0000000000d2';
select results_eq(
  $$select notice, days from public.claim_house_notices('00:00') where title = 'Teste data perto' and member_id = '00000000-0000-0000-0000-0000000000a1'$$,
  $$values ('date_today', 0)$$, 'a date announced ahead is announced again on its day');
select is((select count(*) from public.claim_house_notices('00:00') where title = 'Teste data perto'), 0::bigint, 'and only once');

-- After the chore is done, nothing until its new due date arrives.
reset role;
set local role authenticated;
select lives_ok($$select public.complete_chore('00000000-0000-0000-0000-0000000000b1')$$, 'the announced chore is done');
reset role;
set local role service_role;
select is((select count(*) from public.claim_house_notices('00:00') where title like 'Teste %'), 0::bigint, 'nothing again after a chore is done');
update public.chores set next_due_on = (select today from t) where id = '00000000-0000-0000-0000-0000000000b1';
select results_eq(
  $$select notice, days from public.claim_house_notices('00:00') where title = 'Teste atrasada' and member_id = '00000000-0000-0000-0000-0000000000a1'$$,
  $$values ('chore_due', 0)$$, 'announced again when the next due date arrives');
reset role;

-- A signed-in user who is not a member sees and writes nothing.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "00000000-0000-0000-0000-00000000dead", "role": "authenticated"}', true);
select is(
  (select count(*) from public.chores_overview(true)) + (select count(*) from public.dates_overview()) +
  (select count(*) from public.chore_completions) + (select count(*) from public.shopping_items),
  0::bigint, 'non-member: sees nothing');
select throws_ok($$select public.complete_chore('00000000-0000-0000-0000-0000000000b1')$$,
  'P0001', 'chore not found', 'non-member: cannot complete a chore');
select throws_ok($$select public.shopping_add('X')$$, '42501', null, 'non-member: cannot add to the list');
select throws_ok($$insert into public.chores (title, every_days, next_due_on) values ('X', 1, '2026-01-01')$$,
  '42501', null, 'non-member: cannot create a chore');
select throws_ok($$insert into public.important_dates (title, event_date) values ('X', '2026-01-01')$$,
  '42501', null, 'non-member: cannot create a date');
with gone as (delete from public.chores where title like 'Teste %' returning 1)
select is((select count(*) from gone), 0::bigint, 'non-member: deletes nothing');
reset role;

-- Deleting a chore takes its history.
delete from public.chores where id = '00000000-0000-0000-0000-0000000000b2';
select is((select count(*) from public.chore_completions where chore_id = '00000000-0000-0000-0000-0000000000b2'), 0::bigint,
  'deleting a chore deletes its completions');

select * from finish();
rollback;
