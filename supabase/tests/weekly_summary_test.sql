-- The week told on WhatsApp (migrations 20261225045105_phase32_weekly_summary.sql and
-- 20261225124039_phase32_1_late_is_past.sql), on invented rows. What is late depends on today and on the hour, so a row
-- that must be late, or not, stands by them, and the file passes on any day of the week, at any hour.
-- Run against the local stack: npx supabase test db
begin;
select plan(102);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000c1'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name, phone, timezone) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste', '5500900000001', 'America/Recife'),
  ('00000000-0000-0000-0000-0000000000b1', 'Bruno Teste', '5500900000002', 'Asia/Tokyo'),
  ('00000000-0000-0000-0000-0000000000c1', 'Caio Teste', null, 'America/Recife');

create function pg_temp.sign_in(who text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-' || lpad(who, 12, '0'), 'role', 'authenticated')::text, true)
$$;
create function pg_temp.id(n integer) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n::text, 12, '0'))::uuid $$;

-- Who may read the table and run each function.
select ok(not has_table_privilege(r, 'public.weekly_summaries', p), r || ' has no ' || p || ' on the table')
from unnest(array['anon', 'authenticated']) r, unnest(array['select', 'insert', 'update', 'delete']) p;
select ok(has_table_privilege('service_role', 'public.weekly_summaries', 'select, insert'), 'the secret key reads and writes it');
select ok((select relrowsecurity from pg_class where oid = 'public.weekly_summaries'::regclass), 'under row level security');
select ok(has_function_privilege('service_role', 'public.claim_weekly_summaries(timestamptz)', 'execute'), 'the secret key claims');
select ok(not has_function_privilege('authenticated', 'public.claim_weekly_summaries(timestamptz)', 'execute'), 'a member does not');
select ok(not has_function_privilege('anon', 'public.claim_weekly_summaries(timestamptz)', 'execute'), 'nor anon');
select ok(has_function_privilege('authenticated', 'public.weekly_summary(date)', 'execute'), 'a signed-in account may ask for its week');
select ok(not has_function_privilege('anon', 'public.weekly_summary(date)', 'execute'), 'anon may not');
select ok((select not prosecdef and proconfig = array['search_path=""'] and provolatile = 's' from pg_proc where oid = 'public.weekly_summary(date)'::regprocedure), 'it runs as who asks, with no search path, and changes nothing');

-- The claim. 1 June 2031 is a Sunday; Recife is three hours behind UTC, Tokyo nine ahead.
create function pg_temp.claimed(p_at timestamptz) returns text language sql volatile as $$
  select coalesce(string_agg(c.display_name || ' ' || c.week_start, ', ' order by c.display_name), '') from public.claim_weekly_summaries(p_at) c
$$;
select is(pg_temp.claimed('2031-06-01 09:59:59+00'), '', 'Sunday 18:59 in Tokyo: nobody');
select is(pg_temp.claimed('2031-06-01 10:00+00'), 'Bruno Teste 2031-06-02', 'Sunday 19:00 in Tokyo: who lives there, for the next day''s week');
select is(pg_temp.claimed('2031-06-01 10:05+00'), '', 'five minutes later: nobody');
select is(pg_temp.claimed('2031-06-01 21:59:59+00'), '', 'Sunday 18:59 in Recife: nobody');
select is(pg_temp.claimed('2031-06-01 22:00+00'), 'Ana Teste 2031-06-02', 'Sunday 19:00 in Recife: who lives there, and not who has no phone');
select is(pg_temp.claimed('2031-06-01 22:00+00'), '', 'once');
select is(pg_temp.claimed('2031-06-02 11:00+00'), '', 'nor again on Monday morning');
select is(pg_temp.claimed('2031-06-09 00:59:59+00'), 'Ana Teste 2031-06-09, Bruno Teste 2031-06-09', 'Sunday 21:59 in Recife, still; and Monday morning in Tokyo, whose Sunday was missed');
delete from public.weekly_summaries;
select is(pg_temp.claimed('2031-06-02 01:00+00'), 'Bruno Teste 2031-06-02', 'Sunday 22:00 in Recife: nobody there; 10:00 of Monday in Tokyo: this day''s week');
select is(pg_temp.claimed('2031-06-02 10:59:59+00'), '', 'Monday 07:59 in Recife: nobody');
select is(pg_temp.claimed('2031-06-02 14:59:59+00'), 'Ana Teste 2031-06-02', 'Monday 11:59, when Sunday was missed: this day''s week');
delete from public.weekly_summaries;
select is(pg_temp.claimed('2031-06-02 15:00+00'), '', 'Monday 12:00 in Recife: nobody');
select is((select string_agg(pg_temp.claimed(timestamptz '2031-06-03 00:00+00' + h * interval '1 hour'), '') from generate_series(12, 105) h), '', 'no hour from Tuesday to Saturday');
update public.members set timezone = default where display_name = 'Ana Teste';
select is((select c.timezone from public.claim_weekly_summaries('2031-06-08 22:00+00') c where c.display_name = 'Ana Teste'), 'America/Recife', 'the time zone comes with the claim');
select is((select count(*) from public.weekly_summaries), 1::bigint, 'and a claim leaves one row');

-- The week: the one that starts on the next Monday, and what each member has in it. Ana lives in Recife, Bruno in Tokyo.
create temp table w on commit drop as select date_trunc('week', public.finance_today())::date + 7 as monday, public.finance_today() as today;
grant select on w to authenticated, anon;
create function pg_temp.at(d integer, h time, tz text default 'America/Recife') returns timestamptz language sql stable as $$ select ((select monday from w) + d + h) at time zone tz $$;
create function pg_temp.week(k text) returns jsonb language sql stable as $$ select public.weekly_summary((select monday from w)) -> k $$;
-- One field of the rows of a list, in its order.
create function pg_temp.of(list jsonb, k text default 'title') returns text language sql immutable as $$ select coalesce(string_agg(r ->> k, ', ' order by n), '') from jsonb_array_elements(list) with ordinality x (r, n) $$;

create temp table m (k text, id uuid) on commit drop;
insert into m values ('ana', '00000000-0000-0000-0000-0000000000a1'), ('bruno', '00000000-0000-0000-0000-0000000000b1');
insert into public.reminders (owner_id, visibility, title, due_at, done_at)
select (select id from m where k = v.who), v.vis, v.title, v.due, v.done
from (values
  ('ana', 'private', 'Ana domingo 23:50', pg_temp.at(-1, '23:50'), null::timestamptz),
  ('ana', 'private', 'Ana atrasado', now() - interval '1 hour', null),
  ('ana', 'private', 'Ana segunda 00:10', pg_temp.at(0, '00:10'), null),
  ('ana', 'private', 'Ana domingo fim', pg_temp.at(6, '23:50'), null),
  ('ana', 'private', 'Ana depois', pg_temp.at(7, '00:10'), null),
  ('ana', 'private', 'Ana feito', pg_temp.at(2, '10:00'), now()),
  ('ana', 'household', 'Nosso', pg_temp.at(3, '10:00'), null),
  ('bruno', 'private', 'Bruno', pg_temp.at(4, '10:00'), null),
  ('bruno', 'private', 'Bruno atrasado', now() - interval '2 days', null)
) v (who, vis, title, due, done);
insert into public.entries (id, owner_id, visibility, kind, raw_text, summary, occurred_at)
select pg_temp.id(v.n), (select id from m where k = v.who), v.vis, v.kind, v.raw, v.summary, v.at
from (values
  (11, 'ana', 'private', 'appointment', 'x', 'Consulta', pg_temp.at(1, '12:00')),
  (12, 'ana', 'household', 'appointment', 'Só o texto', '  ', pg_temp.at(1, '15:30')),
  (13, 'ana', 'private', 'appointment', 'x', 'Com lembrete', pg_temp.at(2, '09:00')),
  (14, 'ana', 'private', 'appointment', 'x', 'Lembrete na véspera', pg_temp.at(3, '09:00')),
  (15, 'ana', 'private', 'note', 'x', 'Uma nota', pg_temp.at(3, '09:00')),
  (16, 'ana', 'private', 'appointment', 'x', 'Outra semana', pg_temp.at(8, '09:00')),
  (17, 'bruno', 'private', 'appointment', 'x', 'Do Bruno', pg_temp.at(5, '09:00'))
) v (n, who, vis, kind, raw, summary, at);
insert into public.reminders (owner_id, title, due_at, entry_id) select id, 'Do dia', pg_temp.at(2, '08:00'), pg_temp.id(13) from m where k = 'ana';
insert into public.reminders (owner_id, title, due_at, entry_id) select id, 'Da véspera', pg_temp.at(2, '20:00'), pg_temp.id(14) from m where k = 'ana';

insert into public.countries (code, name, flag) values ('PT', 'Portugal', '🇵🇹') on conflict (code) do nothing;

set local role authenticated;
select pg_temp.sign_in('a1');
select is(public.weekly_summary((select monday from w)) - array['reminders','reminders_more','reminders_late','appointments','dates','trips','expiries','chores','pending','shopping'],
  (select jsonb_build_object('from', monday, 'to', monday + 6, 'today', today) from w), 'the ten parts, the two ends of the week and today');
select is(pg_temp.of(pg_temp.week('reminders')), 'Ana segunda 00:10, Do dia, Da véspera, Nosso, Ana domingo fim', 'the open reminders of the week that Ana may read, in order, from 00:00 of Monday to 24:00 of Sunday');
select is(pg_temp.of(pg_temp.week('reminders'), 'household'), 'false, false, false, true, false', 'and which are of the house');
delete from public.reminders where title = 'Ana domingo 23:50';
select is(pg_temp.week('reminders_late'), '1', 'what is before the week is only counted, and that of the other member is not');
select is(pg_temp.of(pg_temp.week('appointments')), 'Consulta, Só o texto, Lembrete na véspera', 'her appointments: not one that a reminder of its day tells, nor another kind, nor another week');
select is(pg_temp.week('appointments') -> 0 -> 'at', 'null', 'noon is no time');
select is((pg_temp.week('appointments') -> 1 ->> 'at')::timestamptz, pg_temp.at(1, '15:30'), 'any other is one');
select is(pg_temp.of(pg_temp.week('appointments'), 'on_day'), (select concat_ws(', ', monday + 1, monday + 1, monday + 3) from w), 'each with its day');

select pg_temp.sign_in('b1');
select is(pg_temp.of(pg_temp.week('reminders')), 'Nosso, Bruno', 'Bruno: his own and those of the house');
select is(pg_temp.week('reminders_late'), '1', 'his late one');
select is(pg_temp.of(pg_temp.week('appointments')), 'Só o texto, Do Bruno', 'his appointments, and that of the house');
select is(pg_temp.of(pg_temp.week('appointments'), 'on_day'), (select concat_ws(', ', monday + 2, monday + 5) from w), '15:30 of Tuesday in Recife is Wednesday in Tokyo');
insert into public.reminders (title, due_at) values ('Domingo tarde', pg_temp.at(-1, '14:00')), ('Domingo cedo', pg_temp.at(-1, '11:00'));
select is(pg_temp.of(pg_temp.week('reminders')), 'Domingo tarde, Nosso, Bruno', 'Sunday 14:00 in Recife is Monday in Tokyo, and 11:00 is not');
delete from public.reminders where title = 'Domingo cedo';
insert into public.reminders (title, due_at) values ('Ontem', now() - interval '1 day');
select is(pg_temp.week('reminders_late'), '2', 'a second late one is counted');

-- More than fit.
insert into public.reminders (title, due_at) select 'Muitos ' || n, pg_temp.at(1, '10:00') + n * interval '1 minute' from generate_series(1, 9) n;
select is(jsonb_array_length(pg_temp.week('reminders')), 12, 'twelve are told');
select is(pg_temp.week('reminders_more'), '0', 'with twelve there is no more');
insert into public.reminders (title, due_at) values ('O décimo terceiro', pg_temp.at(4, '23:00'));
select is(pg_temp.week('reminders_more'), '1', 'the thirteenth is counted');
select ok(position('O décimo terceiro' in pg_temp.of(pg_temp.week('reminders'))) = 0, 'and is the latest one');

-- What is of the house: the same for both.
select pg_temp.sign_in('a1');
insert into public.important_dates (title, event_date, is_yearly, kind)
select v.title, monday + v.d, false, 'other' from w, (values ('Data segunda', 0), ('Data domingo', 6), ('Data antes', -1), ('Data depois', 7)) v (title, d);
select is(pg_temp.of(pg_temp.week('dates')), 'Data segunda, Data domingo', 'the dates from Monday to Sunday');
insert into public.important_dates (title, event_date, is_yearly, kind) select 'Todo ano', (monday + 2 - interval '25 years')::date, true, 'birthday' from w;
select is(pg_temp.of(pg_temp.week('dates')), 'Data segunda, Todo ano, Data domingo', 'one of every year, on this year''s day');

insert into public.cities (id, name, country_code) values (pg_temp.id(61), 'Cidade Um', 'PT');
insert into public.trips (id, title) select pg_temp.id(70 + n), 'Viagem ' || n from generate_series(1, 7) n;
insert into public.trip_stops (trip_id, city_id, starts_on, ends_on) select pg_temp.id(v.n), pg_temp.id(61), monday + v.a, monday + v.b
from w, (values (71, -20, 0), (72, 6, 9), (73, 30, 31), (74, 31, 32), (75, -9, -1), (76, 10, 12), (76, 12, 15)) v (n, a, b);
select is(pg_temp.of(pg_temp.week('trips')), 'Viagem 1, Viagem 2, Viagem 6, Viagem 3', 'a trip with a day in the week, or that starts up to thirty days after it began; none that is over, later, or without a stop');
select is(pg_temp.of(pg_temp.week('trips'), 'days_until'), (select concat_ws(', ', monday - 20 - today, monday + 6 - today, monday + 10 - today, monday + 30 - today) from w), 'the days until each, from today');
select is(pg_temp.of(pg_temp.week('trips'), 'ends_on'), (select concat_ws(', ', monday, monday + 9, monday + 15, monday + 31) from w), 'the last day is that of the last stop');

insert into public.entries (owner_id, visibility, raw_text, summary, expires_on) select '00000000-0000-0000-0000-0000000000a1', v.vis, 'x', v.title, monday + v.d
from w, (values ('private', 'Vence dela', 0), ('household', 'Vence nosso', 6), ('household', 'Vence depois', 7), ('household', 'Venceu', -1)) v (vis, title, d);
select is(pg_temp.of(pg_temp.week('expiries')), 'Vence dela, Vence nosso', 'what expires from Monday to Sunday');
select pg_temp.sign_in('b1');
select is(pg_temp.of(pg_temp.week('expiries')), 'Vence nosso', 'and not what is private of the other');

insert into public.chores (id, title, every_days, next_due_on, is_active) select pg_temp.id(100 + v.n), v.title, 7, v.due, v.active
from w, lateral (values (1, 'Atrasada 3', today - 3, true), (2, 'Atrasada 9', today - 9, true), (3, 'Segunda', monday, true), (4, 'Domingo', monday + 6, true), (5, 'Depois', monday + 7, true), (6, 'Parada', monday + 1, false), (7, 'Parada atrasada', today - 30, false)) v (n, title, due, active);
select is(pg_temp.of(pg_temp.week('chores') -> 'week'), 'Segunda, Domingo', 'the active chores due in the week');
select is(pg_temp.week('chores') -> 'week_more', '0', 'with no more');
select is(pg_temp.week('chores') -> 'late', '2', 'the active ones due before it');
select is(pg_temp.of(pg_temp.week('chores') -> 'late_list'), 'Atrasada 9, Atrasada 3', 'the oldest first');
select is(pg_temp.of(pg_temp.week('chores') -> 'late_list', 'days_late'), '9, 3', 'with the days until today');
insert into public.chores (title, every_days, next_due_on) select 'Mais ' || n, 7, monday + 2 from w, generate_series(1, 7) n;
insert into public.chores (title, every_days, next_due_on) select 'Velha ' || n, 7, today - 20 - n from w, generate_series(1, 4) n;
select is(jsonb_array_length(pg_temp.week('chores') -> 'week'), 8, 'eight are told');
select is(pg_temp.week('chores') -> 'week_more', '1', 'and the ninth counted');
select is(pg_temp.of(pg_temp.week('chores') -> 'late_list'), 'Velha 4, Velha 3, Velha 2, Velha 1, Atrasada 9', 'the five oldest');
select is(pg_temp.week('chores') -> 'late', '6', 'of all that are late');

insert into public.chore_completions (chore_id, done_on, due_before) select pg_temp.id(100 + v.n), monday + v.d, monday + v.d - v.late
from w, (values (1, -7, 16), (1, -1, 40), (2, -3, 15), (3, -2, 20), (4, -2, 30), (5, -2, 17), (5, -8, 90), (6, 0, 90), (3, -4, null)) v (n, d, late);
select is(pg_temp.week('chores') -> 'done', '7', 'what was done from the Monday before to the Sunday before');
select is(pg_temp.of(pg_temp.week('chores') -> 'caught_up'), 'Atrasada 3, Domingo, Segunda', 'the three latest of those over fifteen days late, a chore once');
select is(pg_temp.of(pg_temp.week('chores') -> 'caught_up', 'days_late'), '40, 30, 20', 'with its longest delay');
delete from public.chore_completions where due_before is null or done_on - due_before > 15;
select is(pg_temp.week('chores') -> 'caught_up', '[]', 'fifteen days are not over fifteen');

insert into public.shopping_items (name, bought_at) values ('Item um', null), ('Item dois', null), ('Item três', now());
insert into public.pending_actions (kind, payload, status) values ('create_reminder', '{}', 'proposed'), ('create_reminder', '{}', 'proposed'), ('create_reminder', '{}', 'confirmed');
select is(pg_temp.week('shopping'), '2', 'what is still to be bought');
select is(pg_temp.week('pending'), '2', 'what waits for his word');
select pg_temp.sign_in('a1');
select is(pg_temp.week('pending'), '0', 'and not for hers');

-- What is late: only what has passed. On rows of its own.
reset role;
delete from public.reminders;
delete from public.chores;
create function pg_temp.week_of(d date, k text) returns jsonb language sql stable as $$ select public.weekly_summary(d) -> k $$;
insert into public.reminders (owner_id, visibility, title, due_at, done_at)
select (select id from m where k = v.who), v.vis, v.title, v.due, v.done
from (values
  ('ana', 'private', 'Há uma hora', now() - interval '1 hour', null::timestamptz),
  ('ana', 'private', 'Daqui a uma hora', now() + interval '1 hour', null),
  ('ana', 'private', 'Véspera da outra semana', pg_temp.at(6, '23:50'), null),
  ('ana', 'private', 'Feito', now() - interval '2 hours', now()),
  ('bruno', 'private', 'Do Bruno, há uma hora', now() - interval '1 hour', null)
) v (who, vis, title, due, done);
set local role authenticated;
select pg_temp.sign_in('a1');
select is(pg_temp.week('reminders_late'), '1', 'the open one of an hour ago: not one in an hour, nor one done, nor one private of the other');
select is(pg_temp.week_of((select monday + 7 from w), 'reminders_late'), '1', 'nor, for the week after, the one of its eve at 23:50, which is still to come');
insert into public.reminders (title, due_at) values ('Véspera', pg_temp.at(-1, '23:50'));
select is(pg_temp.week('reminders_late'), case when pg_temp.at(-1, '23:50') < now() then '2' else '1' end::jsonb, 'the eve of the coming week at 23:50 is late only once it has passed');
select pg_temp.sign_in('b1');
insert into public.reminders (title, due_at) values ('Antes, em Tóquio', pg_temp.at(-15, '11:00')), ('Já segunda, em Tóquio', pg_temp.at(-15, '14:00'));
select is(pg_temp.week_of((select monday - 14 from w), 'reminders_late'), '1', 'in a week already past, late is what is before its Monday where he lives');
select is(pg_temp.of(pg_temp.week_of((select monday - 14 from w), 'reminders')), 'Já segunda, em Tóquio', 'and what is in it is told in it');

insert into public.chores (title, every_days, next_due_on, is_active)
select v.title, 7, v.due, v.active from w, lateral (values ('Ontem', today - 1, true), ('Hoje', today, true), ('Véspera', monday - 1, true), ('Parada', today - 1, false)) v (title, due, active);
select is(pg_temp.week('chores') -> 'late', '1', 'one of yesterday is late: not one of today, nor one of the eve of the week, today or still to come, nor one that is stopped');
select is(pg_temp.of(pg_temp.week('chores') -> 'late_list'), 'Ontem', 'and it alone is told');
select is(pg_temp.of(pg_temp.week('chores') -> 'late_list', 'days_late'), '1', 'one day late');
select is(pg_temp.week('chores') -> 'week', '[]', 'what is due before the week and is not late is in no part of it');
insert into public.chores (title, every_days, next_due_on) select 'Há ' || n, 7, today - n from w, generate_series(2, 7) n;
select is(pg_temp.week('chores') -> 'late', '7', 'all the late ones are counted');
select is(pg_temp.of(pg_temp.week('chores') -> 'late_list'), 'Há 7, Há 6, Há 5, Há 4, Há 3', 'the five oldest are told');
select is(pg_temp.of(pg_temp.week('chores') -> 'late_list', 'days_late'), '7, 6, 5, 4, 3', 'each with its days');

-- A week already past, asked again.
reset role;
delete from public.chores;
insert into public.chores (title, every_days, next_due_on) select v.title, 7, monday + v.d from w, (values ('Antes dela', -15), ('Segunda dela', -14), ('Domingo dela', -8)) v (title, d);
set local role authenticated;
select is(pg_temp.of(pg_temp.week_of((select monday - 14 from w), 'chores') -> 'week'), 'Segunda dela, Domingo dela', 'a week already past: what is due inside it is in it');
select is(pg_temp.of(pg_temp.week_of((select monday - 14 from w), 'chores') -> 'late_list'), 'Antes dela', 'and is not late for it');
select is(pg_temp.week_of((select monday - 14 from w), 'chores') -> 'late', '1', 'nor counted');
select is(pg_temp.of(pg_temp.week_of((select monday - 14 from w), 'chores') -> 'late_list', 'days_late'), (select (today - monday + 15)::text from w), 'the days of the one before it run to today');

-- The two days on which a week is told, whatever day it is: here today is what the test says, until the rollback.
reset role;
delete from public.chores;
insert into public.chores (title, every_days, next_due_on) select v.title, 7, monday + v.d from w, (values ('Sábado', -2), ('Domingo', -1), ('Segunda', 0), ('Terça', 1)) v (title, d);
create function pg_temp.today_is(d date) returns void language plpgsql as $$
begin execute format('create or replace function public.finance_today() returns date language sql stable set search_path = '''' as %L', format('select %L::date', d)); end $$;
select pg_temp.today_is(monday) from w;
set local role authenticated;
select is(pg_temp.week('today'), (select to_jsonb(monday) from w), 'the Monday morning, when the week starts today');
select is(pg_temp.of(pg_temp.week('chores') -> 'late_list'), 'Sábado, Domingo', 'what is due before today is late');
select is(pg_temp.of(pg_temp.week('chores') -> 'late_list', 'days_late'), '2, 1', 'yesterday by one day');
select is(pg_temp.of(pg_temp.week('chores') -> 'week'), 'Segunda, Terça', 'and what is due today is in the week');
reset role;
select pg_temp.today_is(monday - 1) from w;
set local role authenticated;
select is(pg_temp.of(pg_temp.week('chores') -> 'late_list'), 'Sábado', 'the Sunday before: what is due that same day is not late');
select is(pg_temp.week('chores') -> 'late', '1', 'nor counted');
select is(pg_temp.of(pg_temp.week('chores') -> 'week'), 'Segunda, Terça', 'nor in the week');

-- Who and when.
select throws_ok($$select public.weekly_summary((select monday + 1 from w))$$, '22023', null, 'a Tuesday is refused');
select throws_ok($$select public.weekly_summary((select monday - 1 from w))$$, '22023', null, 'a Sunday too');
select throws_ok($$select public.weekly_summary(null)$$, '22023', null, 'and no day');
select throws_ok($$select * from public.claim_weekly_summaries()$$, '42501', null, 'a member cannot claim');
select throws_ok($$select * from public.weekly_summaries$$, '42501', null, 'nor read who was told');
select pg_temp.sign_in('dead');
select throws_ok($$select public.weekly_summary((select monday from w))$$, '42501', null, 'an account that is not a member has no week');
set local role anon;
select throws_ok($$select public.weekly_summary((select monday from w))$$, '42501', null, 'nor has anon');

select * from finish();
rollback;
