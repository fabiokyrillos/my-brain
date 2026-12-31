-- Work: companies, meetings and what was asked (migration 20261231051735_phase68_work.sql), on invented rows.
-- Run against the local stack: npx supabase test db
begin;
select plan(98);

insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000b2'),
  ('00000000-0000-0000-0000-00000000dead');
insert into public.members (id, display_name) values
  ('00000000-0000-0000-0000-0000000000a1', 'Ana Teste'),
  ('00000000-0000-0000-0000-0000000000b2', 'Beto Teste');

create function pg_temp.sign_in(who text) returns void language sql as
  $$ select set_config('request.jwt.claims', format('{"sub": "00000000-0000-0000-0000-%s", "role": "authenticated"}', lpad(who, 12, '0')), true) $$;
create function pg_temp.id(n text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-' || lpad(n, 12, '0'))::uuid $$;
-- What `work_items` gives, by its titles, in its order.
create function pg_temp.titles(p_company uuid default null, p_person uuid default null, p_status text default 'all', p_kind text default null,
  p_meeting uuid default null, p_from timestamptz default null, p_to timestamptz default null, p_query text default null, p_limit integer default 200)
returns text language sql as
$$ select coalesce(string_agg(w.summary, ' | ' order by w.at), '') from (select i.*, row_number() over () as at from public.work_items(p_company, p_person, p_status, p_kind, p_meeting, p_from, p_to, p_query, null, p_limit) i) w $$;
create function pg_temp.items(n integer) returns jsonb language sql as
$$ select coalesce(jsonb_agg(jsonb_build_object('kind', 'request', 'summary', 'Item ' || i)), '[]') from generate_series(1, n) i $$;

-- The companies and the people of one member, and those of the other.
set local role authenticated;
select pg_temp.sign_in('b2');
insert into public.companies (id, name) values (pg_temp.id('c9'), 'Padaria do Porto');
insert into public.people (id, owner_id, name, visibility) values (pg_temp.id('f9'), pg_temp.id('b2'), 'Pessoa do outro', 'private');
insert into public.entries (id, owner_id, source, raw_text, summary, kind, area) values (pg_temp.id('e9'), pg_temp.id('b2'), 'app', 'x', 'Pedido do outro', 'request', 'work');

select pg_temp.sign_in('a1');
select lives_ok($$insert into public.companies (id, name, aliases) values (pg_temp.id('c1'), 'Náutica', '{NTC}'), (pg_temp.id('c2'), 'Aço Norte', '{}')$$, 'a member has two companies');
select is((select count(*)::int from public.companies), 2, 'and sees only these');
select is((select count(distinct owner_id)::int from public.companies where owner_id = pg_temp.id('a1')), 1, 'which are of who made them');
select throws_ok($$insert into public.companies (name) values (' náutica ')$$, '23505', null, 'refused: the same name, in other capitals');
select lives_ok($$insert into public.companies (id, name) values (pg_temp.id('c3'), 'Padaria do Porto')$$, 'the name of a company of the other is free');
delete from public.companies where id = pg_temp.id('c3');
select throws_ok($$insert into public.companies (name) values ('  ')$$, '23514', null, 'refused: a name of nothing');
select throws_ok($$insert into public.companies (name) values (repeat('a', 81))$$, '23514', null, 'refused: a name of 81 letters');
select lives_ok($$insert into public.companies (id, name) values (pg_temp.id('c4'), repeat('a', 80))$$, 'one of 80 is taken');
delete from public.companies where id = pg_temp.id('c4');
select throws_ok($$update public.companies set aliases = array_fill('a'::text, array[11]) where id = pg_temp.id('c1')$$, '23514', null, 'refused: eleven other names');
select throws_ok($$update public.companies set aliases = array[null]::text[] where id = pg_temp.id('c1')$$, '23514', null, 'refused: a name that is null');
select throws_ok($$insert into public.companies (owner_id, name) values (pg_temp.id('b2'), 'De outro')$$, '42501', null, 'refused: a company for the other');
update public.companies set name = 'Mudada' where id = pg_temp.id('c9');
delete from public.companies where id = pg_temp.id('c9');
select pg_temp.sign_in('b2');
select is((select name from public.companies where id = pg_temp.id('c9')), 'Padaria do Porto', 'the company of the other is neither changed nor deleted');
select pg_temp.sign_in('a1');

-- People of a company.
insert into public.people (id, owner_id, name, relation, visibility, company_id) values
  (pg_temp.id('f1'), pg_temp.id('a1'), 'Marina', 'gerente', 'private', pg_temp.id('c1')),
  (pg_temp.id('f2'), pg_temp.id('a1'), 'Tomás', 'gerente', 'private', pg_temp.id('c2'));
insert into public.people (id, owner_id, name, visibility) values (pg_temp.id('f3'), pg_temp.id('a1'), 'Rosa', 'household');
select throws_ok($$update public.people set company_id = pg_temp.id('c1') where id = pg_temp.id('f3')$$, '23514', null, 'refused: a person of both is of no company');
select throws_ok($$insert into public.people (owner_id, name, visibility, company_id) values (pg_temp.id('a1'), 'Rui', 'private', pg_temp.id('c9'))$$, '23503', null, 'refused: a person in the company of the other');
select throws_ok($$update public.people set visibility = 'household' where id = pg_temp.id('f1')$$, '23514', null, 'refused: a person of a company made of both');

-- What a record may say.
select throws_ok($$insert into public.entries (owner_id, source, raw_text, company_id) values (pg_temp.id('a1'), 'app', 'x', pg_temp.id('c9'))$$, '23503', null, 'refused: a record in the company of the other');
select throws_ok($$insert into public.entries (owner_id, source, raw_text, kind, asked_by) values (pg_temp.id('a1'), 'app', 'x', 'request', pg_temp.id('f9'))$$, '23503', null, 'refused: asked by a person of the other');
select throws_ok($$insert into public.entries (owner_id, source, raw_text, kind, meeting_id) values (pg_temp.id('a1'), 'app', 'x', 'request', pg_temp.id('e9'))$$, '23503', null, 'refused: of a record of the other');
select throws_ok($$insert into public.entries (owner_id, source, raw_text, visibility, company_id) values (pg_temp.id('a1'), 'app', 'x', 'household', pg_temp.id('c1'))$$, '23514', null, 'refused: a record of both in a company');
select throws_ok($$insert into public.entries (owner_id, source, raw_text, visibility, kind, asked_by) values (pg_temp.id('a1'), 'app', 'x', 'household', 'request', pg_temp.id('f1'))$$, '23514', null, 'refused: a record of both with who asked');
select throws_ok($$insert into public.entries (owner_id, source, raw_text, kind, due_on) values (pg_temp.id('a1'), 'app', 'x', 'decision', '2031-05-09')$$, '23514', null, 'refused: a decision with a day');
select throws_ok($$insert into public.entries (owner_id, source, raw_text, kind, done_at) values (pg_temp.id('a1'), 'app', 'x', 'note', now())$$, '23514', null, 'refused: a note that is done');
select throws_ok($$insert into public.entries (owner_id, source, raw_text, kind) values (pg_temp.id('a1'), 'app', 'x', 'poem')$$, '23514', null, 'refused: a kind that is none');
select lives_ok($$insert into public.entries (id, owner_id, source, raw_text, summary, kind, visibility, due_on) values (pg_temp.id('e0'), pg_temp.id('a1'), 'app', 'x', 'Pedido da casa', 'request', 'household', '2031-05-09')$$, 'a request of both may have a day');
select is(pg_temp.titles(), '', 'and is not of work');

-- A meeting and what came out of it.
create temp table made as select * from public.save_meeting(' Custos do trimestre ', '2031-05-06T17:00:00Z', pg_temp.id('c1'), array[pg_temp.id('f1'), pg_temp.id('f1'), null], 'a marina pediu a auditoria', 'whatsapp',
  jsonb_build_array(
    jsonb_build_object('kind', 'request', 'summary', ' Fechar a auditoria ', 'asked_by', pg_temp.id('f1'), 'due_on', '2031-05-09'),
    jsonb_build_object('kind', 'commitment', 'summary', 'Mandar o relatório', 'asked_by', null, 'due_on', null),
    jsonb_build_object('kind', 'decision', 'summary', 'Trocar o fornecedor')));
select is((select string_agg(kind || ': ' || summary, ' | ') from made), 'meeting: Custos do trimestre | request: Fechar a auditoria | commitment: Mandar o relatório | decision: Trocar o fornecedor', 'a meeting with three items answers the four, in their order');
select results_eq($$select raw_text, area, visibility, source, company_id, occurred_at from public.entries where kind = 'meeting'$$,
  $$values ('a marina pediu a auditoria', 'work', 'private', 'whatsapp', pg_temp.id('c1'), '2031-05-06T17:00:00Z'::timestamptz)$$, 'the meeting keeps the words whole');
select is((select count(*)::int from public.entries e, made m where m.kind = 'meeting' and e.meeting_id = m.id and e.company_id = pg_temp.id('c1') and e.area = 'work' and e.visibility = 'private'), 3, 'each item is of it and of its company');
select results_eq($$select e.asked_by, e.due_on, e.raw_text from public.entries e join made m using (id) where m.kind = 'request'$$, $$values (pg_temp.id('f1'), '2031-05-09'::date, 'Fechar a auditoria')$$, 'with who asked and the day');
select is((select count(*)::int from public.entry_people ep join made m on m.id = ep.entry_id where ep.person_id = pg_temp.id('f1')), 2, 'the person is of the meeting, once, and of what they asked');

select is((select count(*)::int from public.save_meeting('Sem nada', null, null, null, 'nada', 'app', '[]')), 1, 'a meeting with no items is one record');
select is((select count(*)::int from public.save_meeting('Um', null, null, '{}', 'um', 'app', pg_temp.items(1))), 2, 'with one item, two');
select is((select count(*)::int from public.save_meeting('Trinta', null, null, '{}', 'trinta', 'app', pg_temp.items(30))), 31, 'with thirty, thirty-one');
select throws_ok($$select * from public.save_meeting('Muitos', null, null, '{}', 'muitos', 'app', pg_temp.items(31))$$, '22023', 'up to 30 items', 'refused: thirty-one items');
select throws_ok($$select * from public.save_meeting('Nenhum', null, null, '{}', 'nenhum', 'app', null)$$, '22023', 'up to 30 items', 'refused: items that are no list');
select throws_ok($$select * from public.save_meeting('Errada', null, null, '{}', 'errada', 'app', pg_temp.items(2) || '[{"kind": "request", "summary": "  "}]')$$, '22023', 'an item has a summary and a kind', 'refused: an item with no words');
select throws_ok($$select * from public.save_meeting('Errada', null, null, '{}', 'errada', 'app', pg_temp.items(2) || '[{"kind": "meeting", "summary": "Outra"}]')$$, '22023', 'an item has a summary and a kind', 'refused: a meeting in a meeting');
select throws_ok($$select * from public.save_meeting('Errada', null, null, '{}', 'errada', 'app', '[{"kind": "decision", "summary": "Com dia", "due_on": "2031-05-09"}]')$$, '23514', null, 'refused: a decision with a day');
select throws_ok($$select * from public.save_meeting('Errada', null, pg_temp.id('c9'), '{}', 'errada', 'app', '[]')$$, '23503', null, 'refused: in the company of the other');
select throws_ok($$select * from public.save_meeting('Errada', null, null, '{}', 'errada', 'app', jsonb_build_array(jsonb_build_object('kind', 'request', 'summary', 'Pedido', 'asked_by', pg_temp.id('f9'))))$$, '23503', null, 'refused: an item asked by a person of the other');
select is((select count(*)::int from public.entries where raw_text in ('errada', 'muitos', 'nenhum')), 0, 'and what was refused left nothing');
select throws_ok($$update public.entries set meeting_id = id where kind = 'decision'$$, '23514', null, 'refused: a record of itself');
select throws_ok($$update public.entries set meeting_id = (select id from made where kind = 'meeting') where raw_text = 'nada'$$, '23514', null, 'refused: a meeting of a meeting');
delete from public.entries where raw_text in ('nada', 'um', 'trinta') or summary like 'Item %';

-- Done, and to do again.
create function pg_temp.of(k text) returns uuid language sql as $$ select id from made where kind = k $$;
select is(public.set_work_done(array[pg_temp.of('request'), pg_temp.of('commitment'), pg_temp.of('request')], true), 2, 'two are done, one of them said twice');
select is((select count(*)::int from public.entries where done_at is not null), 2, 'and both say when');
update public.entries set done_at = '2031-05-07T12:00:00Z' where id = pg_temp.of('request');
select is(public.set_work_done(array[pg_temp.of('request')], true), 1, 'done again');
select is((select done_at from public.entries where id = pg_temp.of('request')), '2031-05-07T12:00:00Z'::timestamptz, 'keeps when it was done first');
select is(public.set_work_done(array[pg_temp.of('request'), pg_temp.of('commitment')], false), 2, 'and both are to do again');
select is((select count(*)::int from public.entries where done_at is not null), 0, 'with no day of done');
select throws_ok($$select public.set_work_done(array[pg_temp.of('request'), pg_temp.of('decision')], true)$$, 'P0002', null, 'refused: a decision is never done');
select throws_ok($$select public.set_work_done(array[pg_temp.of('request'), pg_temp.id('e9')], true)$$, 'P0002', null, 'refused: one of the other');
select throws_ok($$select public.set_work_done(array[pg_temp.of('request'), pg_temp.id('77')], true)$$, 'P0002', null, 'refused: one that is not there');
select is((select count(*)::int from public.entries where done_at is not null), 0, 'and none of them was done');
select throws_ok($$select public.set_work_done('{}', true)$$, '22023', null, 'refused: none');
select throws_ok($$select public.set_work_done(null, true)$$, '22023', null, 'refused: nothing at all');
select throws_ok($$select public.set_work_done(array[pg_temp.of('request')], null)$$, '22023', null, 'refused: neither done nor not');
select throws_ok($$select public.set_work_done((select array_agg(gen_random_uuid()) from generate_series(1, 101)), true)$$, '22023', null, 'refused: a hundred and one');

-- What there is of work, by each argument.
insert into public.entries (id, owner_id, source, raw_text, summary, kind, area, company_id, asked_by, due_on, done_at, occurred_at) values
  (pg_temp.id('e1'), pg_temp.id('a1'), 'app', 'x', 'Rever os contratos', 'request', 'work', pg_temp.id('c2'), pg_temp.id('f2'), '2031-05-12', null, '2031-05-01T12:00:00Z'),
  (pg_temp.id('e2'), pg_temp.id('a1'), 'app', 'x', 'Pagar a multa', 'commitment', 'work', null, null, '2031-05-08', null, '2031-05-02T12:00:00Z'),
  (pg_temp.id('e3'), pg_temp.id('a1'), 'app', 'x', 'Comprar capacetes', 'request', 'work', pg_temp.id('c2'), pg_temp.id('f2'), null, '2031-05-03T12:00:00Z', '2031-04-01T12:00:00Z'),
  (pg_temp.id('e4'), pg_temp.id('a1'), 'app', 'x', 'Enviar a planilha', 'request', null, pg_temp.id('c1'), null, null, '2031-05-04T12:00:00Z', '2031-04-02T12:00:00Z'),
  (pg_temp.id('e5'), pg_temp.id('a1'), 'app', 'x', 'O rodapé é azul', 'fact', 'work', pg_temp.id('c1'), null, null, null, '2031-04-03T12:00:00Z');
insert into public.entries (owner_id, source, raw_text, summary, kind, area) values (pg_temp.id('a1'), 'app', 'x', 'Regar as plantas', 'request', 'home');
insert into public.entry_people (entry_id, person_id) values (pg_temp.id('e5'), pg_temp.id('f1'));

select is(pg_temp.titles(p_status => 'open'), 'Pagar a multa | Fechar a auditoria | Rever os contratos | Mandar o relatório', 'open: by its day, and those with none last');
select is(pg_temp.titles(p_status => 'done'), 'Enviar a planilha | Comprar capacetes', 'done: the last done first, with an area or only a company');
select is(split_part(pg_temp.titles(p_company => pg_temp.id('c2')), ' | ', 1), 'Rever os contratos', 'everything: the newest first');
select is(pg_temp.titles(p_company => pg_temp.id('c2')), 'Rever os contratos | Comprar capacetes', 'of one company');
select is(pg_temp.titles(p_company => pg_temp.id('c1'), p_status => 'open'), 'Fechar a auditoria | Mandar o relatório', 'open, of one company');
select is(pg_temp.titles(p_person => pg_temp.id('f2')), 'Rever os contratos | Comprar capacetes', 'asked by one person');
select is(pg_temp.titles(p_person => pg_temp.id('f1'), p_kind => 'fact'), 'O rodapé é azul', 'or that names them');
select is(pg_temp.titles(p_kind => 'decision'), 'Trocar o fornecedor', 'of one kind');
select is(pg_temp.titles(p_kind => 'meeting'), 'Custos do trimestre', 'the meetings');
select is((select count(*)::int from public.work_items(p_meeting => pg_temp.of('meeting'))), 4, 'a meeting with what came out of it');
select is(pg_temp.titles(p_from => '2031-05-01T12:00:00Z', p_to => '2031-05-02T12:00:00Z'), 'Rever os contratos', 'of some days, the last not in it');
select is(pg_temp.titles(p_query => 'contrato'), 'Rever os contratos', 'with words, in another number');
select is(pg_temp.titles(p_query => 'contratos', p_company => pg_temp.id('c1')), '', 'with words, in the company that has none of them');
select is((select count(*)::int from public.work_items(p_query => 'girafa')), 0, 'words that nothing has find nothing');
select is((select count(*)::int from public.work_items(p_query => 'capacetes auditoria', p_status => 'open')), 1, 'any of the words, among what is open');
select is(pg_temp.titles(p_company => pg_temp.id('c2'), p_person => pg_temp.id('f2'), p_status => 'done', p_kind => 'request', p_from => '2031-04-01T00:00:00Z', p_query => 'comprar'), 'Comprar capacetes', 'several at once');
select results_eq($$select summary, found from public.work_items(p_status => 'open', p_limit => 1)$$, $$values ('Pagar a multa', 4::bigint)$$, 'found counts them all, whatever the limit');
select is((select count(*)::int from public.work_items(p_limit => 0)), 1, 'a limit of nothing is one');
select results_eq($$select company, asker, meeting, meeting_at, due_on from public.work_items(p_kind => 'request', p_company => pg_temp.id('c1'), p_status => 'open')$$,
  $$values ('Náutica', 'Marina', 'Custos do trimestre', '2031-05-06T17:00:00Z'::timestamptz, '2031-05-09'::date)$$, 'each says its company, who asked, the meeting and the day');
update public.entries set embedding = (select ('[' || string_agg(case when i = 1 then '1' else '0' end, ',') || ']')::extensions.vector from generate_series(1, 1536) i) where id = pg_temp.id('e5');
update public.entries set embedding = (select ('[' || string_agg(case when i = 2 then '1' else '0' end, ',') || ']')::extensions.vector from generate_series(1, 1536) i) where id = pg_temp.id('e4');
select is((select string_agg(summary, ' | ') from public.work_items(p_embedding => (select ('[' || string_agg(case when i = 1 then '1' else '0' end, ',') || ']')::extensions.vector from generate_series(1, 1536) i))),
  'O rodapé é azul | Enviar a planilha', 'by the meaning, the closest first');

-- The counts of each company.
select results_eq($$select company, open, late, today, soon, last_meeting from public.work_overview('2031-05-09')$$,
  $$values ('Náutica', 2, 0, 1, 0, '2031-05-06T17:00:00Z'::timestamptz), ('Aço Norte', 1, 0, 0, 1, null), (null, 1, 1, 0, 0, null)$$, 'open, late, of today and of the seven days after, and what has no company last');
select is((select soon from public.work_overview('2031-05-05') where company = 'Aço Norte'), 1, 'the seventh day is one of the seven');
select is((select soon from public.work_overview('2031-05-04') where company = 'Aço Norte'), 0, 'the eighth is not');
update public.companies set ended_on = '2031-05-01' where id = pg_temp.id('c1');
select is((select string_agg(coalesce(company, '-'), ' ') from public.work_overview('2031-05-09')), 'Aço Norte Náutica -', 'one whose work ended comes after the others');

-- What is left when a company, a meeting or a person goes.
delete from public.companies where id = pg_temp.id('c2');
select results_eq($$select company_id, asked_by, due_on from public.entries where id = pg_temp.id('e1')$$, $$values (null::uuid, pg_temp.id('f2'), '2031-05-12'::date)$$, 'a company that goes leaves its records, with who asked');
select is((select company_id from public.people where id = pg_temp.id('f2')), null, 'and its people');
delete from public.entries where id = pg_temp.of('meeting');
select results_eq($$select count(*)::int, count(meeting_id)::int, count(company_id)::int from public.entries e join made m using (id)$$, $$values (3, 0, 3)$$, 'a meeting that goes leaves what came out of it, in its company');
delete from public.people where id = pg_temp.id('f1');
select results_eq($$select asked_by, company_id from public.entries where id = pg_temp.of('request')$$, $$values (null::uuid, pg_temp.id('c1'))$$, 'a person who goes leaves what they asked');

-- The other member: nothing of it.
select pg_temp.sign_in('b2');
select is((select string_agg(name, ' ') from public.companies), 'Padaria do Porto', 'the other member sees only their own companies');
select is(pg_temp.titles(), 'Pedido do outro', 'and only their own work');
select is((select count(*)::int from public.work_items(p_company => pg_temp.id('c1'))), 0, 'by the id of a company that is not theirs, nothing');
select results_eq($$select company, open from public.work_overview('2031-05-09')$$, $$values ('Padaria do Porto', 0), (null, 1)$$, 'and their own counts');
select throws_ok($$select public.set_work_done(array[pg_temp.of('request')], true)$$, null, null, 'refused: to finish what is of the first');
select is((select public.export_data() -> 'tables' -> 'companies' @> '[{"name": "Náutica"}]'), false, 'nor is it in their copy of the data');

-- An account that is no member, and nobody.
select pg_temp.sign_in('dead');
select is((select count(*)::int from public.companies), 0, 'non-member: sees no company');
select throws_ok($$insert into public.companies (name) values ('X')$$, '42501', null, 'non-member: makes none');
reset role;
set local role anon;
select throws_ok($$select * from public.companies$$, '42501', null, 'anon: refused the companies');
select throws_ok($$select * from public.work_items()$$, '42501', null, 'anon: refused the items');
select throws_ok($$select * from public.work_overview('2031-05-09')$$, '42501', null, 'anon: refused the counts');
select throws_ok($$select public.set_work_done(array[gen_random_uuid()], true)$$, '42501', null, 'anon: finishes nothing');
select throws_ok($$select * from public.save_meeting('X', null, null, null, 'x', 'app', '[]')$$, '42501', null, 'anon: saves nothing');

select * from finish();
rollback;
