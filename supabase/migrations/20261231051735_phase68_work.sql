-- Phase 68: work. A member has companies; a person may be of one of them; a record may be of a company, be asked by a
-- person, have a day by which it is due and be done, and be of a meeting, which is a record too. All of it is the
-- member's own: nothing of work is ever of the household. What was recorded until now does not change.

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.members (id),
  name text not null check (btrim(name) <> '' and char_length(name) <= 80),
  aliases text[] not null default '{}' check (cardinality(aliases) <= 10 and array_position(aliases, null) is null),
  ended_on date,
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);
create unique index companies_name on public.companies (owner_id, lower(btrim(name)));

alter table public.companies enable row level security;
create policy companies_own on public.companies for all to authenticated
  using ((select public.is_member()) and owner_id = (select auth.uid()))
  with check ((select public.is_member()) and owner_id = (select auth.uid()));
revoke all on public.companies from anon, authenticated;
grant select, insert, update, delete on public.companies to authenticated;

alter table public.people
  add constraint people_id_owner unique (id, owner_id),
  add column company_id uuid,
  add constraint people_company foreign key (company_id, owner_id) references public.companies (id, owner_id) on delete set null (company_id),
  add constraint people_work_is_private check (company_id is null or visibility = 'private');
create index people_company on public.people (company_id) where company_id is not null;

alter table public.entries
  drop constraint entries_kind_check,
  add constraint entries_kind_check
    check (kind in ('note', 'decision', 'request', 'commitment', 'appointment', 'event', 'idea', 'fact', 'meeting')),
  add constraint entries_id_owner unique (id, owner_id),
  add column company_id uuid,
  add column meeting_id uuid,
  add column asked_by uuid,
  add column due_on date,
  add column done_at timestamptz,
  add constraint entries_company foreign key (company_id, owner_id) references public.companies (id, owner_id) on delete set null (company_id),
  add constraint entries_meeting foreign key (meeting_id, owner_id) references public.entries (id, owner_id) on delete set null (meeting_id),
  add constraint entries_asked_by foreign key (asked_by, owner_id) references public.people (id, owner_id) on delete set null (asked_by),
  add constraint entries_work_is_private
    check (visibility = 'private' or (company_id is null and meeting_id is null and asked_by is null)),
  add constraint entries_due_or_done check (kind in ('request', 'commitment') or (due_on is null and done_at is null)),
  add constraint entries_meeting_stands_alone check (meeting_id is null or (kind <> 'meeting' and meeting_id <> id));
create index entries_company on public.entries (company_id, occurred_at desc) where company_id is not null;
create index entries_meeting on public.entries (meeting_id) where meeting_id is not null;
create index entries_asked_by on public.entries (asked_by) where asked_by is not null;

-- A meeting and what came out of it, all or nothing. The words of the person stay whole in the meeting.
create function public.save_meeting(p_title text, p_at timestamptz, p_company uuid, p_people uuid[], p_raw text, p_source text, p_items jsonb)
returns table (id uuid, kind text, summary text)
language plpgsql
set search_path to ''
as $function$
declare
  v_meeting uuid;
  v_new uuid;
  v_item jsonb;
begin
  if coalesce(jsonb_typeof(p_items), '') <> 'array' or jsonb_array_length(p_items) > 30 then
    raise exception 'up to 30 items' using errcode = '22023';
  end if;
  insert into public.entries (kind, area, summary, raw_text, occurred_at, source, company_id)
  values ('meeting', 'work', nullif(btrim(p_title), ''), p_raw, coalesce(p_at, now()), p_source, p_company)
  returning entries.id into v_meeting;
  insert into public.entry_people (entry_id, person_id)
  select v_meeting, x from unnest(p_people) x where x is not null group by x;
  return query select v_meeting, 'meeting'::text, nullif(btrim(p_title), '');

  for v_item in select value from jsonb_array_elements(p_items) loop
    if coalesce(btrim(v_item ->> 'summary'), '') = '' or coalesce(v_item ->> 'kind', '') not in ('request', 'commitment', 'decision', 'note', 'idea', 'fact') then
      raise exception 'an item has a summary and a kind' using errcode = '22023';
    end if;
    insert into public.entries (kind, area, summary, raw_text, occurred_at, source, company_id, meeting_id, asked_by, due_on)
    values (v_item ->> 'kind', 'work', btrim(v_item ->> 'summary'), btrim(v_item ->> 'summary'), coalesce(p_at, now()), p_source,
            p_company, v_meeting, (v_item ->> 'asked_by')::uuid, (v_item ->> 'due_on')::date)
    returning entries.id into v_new;
    insert into public.entry_people (entry_id, person_id)
    select v_new, (v_item ->> 'asked_by')::uuid where v_item ->> 'asked_by' is not null;
    return query select v_new, v_item ->> 'kind', btrim(v_item ->> 'summary');
  end loop;
end $function$;

-- Marks what was asked, or promised, as done, or as still to do: all of it or none.
create function public.set_work_done(p_ids uuid[], p_done boolean)
returns integer
language plpgsql
set search_path to ''
as $function$
declare
  v_ids uuid[];
  v_rows integer;
begin
  select coalesce(array_agg(distinct x), '{}') into v_ids from unnest(p_ids) x where x is not null;
  if cardinality(v_ids) not between 1 and 100 or p_done is null then
    raise exception 'between 1 and 100 records, done or not' using errcode = '22023';
  end if;
  update public.entries e set done_at = case when p_done then coalesce(e.done_at, now()) end
  where e.id = any (v_ids) and e.kind in ('request', 'commitment') and e.owner_id = (select auth.uid());
  get diagnostics v_rows = row_count;
  if v_rows <> cardinality(v_ids) then
    raise exception 'a record is not there, or cannot be done' using errcode = 'P0002';
  end if;
  return v_rows;
end $function$;

-- What was recorded of work, by any of these at once; found is how many there are in all. Open is what was asked or
-- promised and is not done. With words, the closest first; open, by its day; anything else, the newest first.
create function public.work_items(
  p_company uuid default null, p_person uuid default null, p_status text default 'all', p_kind text default null,
  p_meeting uuid default null, p_from timestamptz default null, p_to timestamptz default null,
  p_query text default null, p_embedding extensions.vector default null, p_limit integer default 30)
returns table (id uuid, kind text, summary text, raw_text text, occurred_at timestamptz, company_id uuid, company text,
               asked_by uuid, asker text, due_on date, done_at timestamptz, meeting_id uuid, meeting text, meeting_at timestamptz, found bigint)
language sql
stable
set search_path to ''
as $function$
  with q as (
    select case when p_query is null or btrim(p_query) = '' then null
           else nullif(replace(plainto_tsquery('portuguese'::regconfig, p_query)::text, '&', '|'), '')::tsquery end as words
  ),
  base as (
    select e.* from public.entries e
    where e.owner_id = (select auth.uid())
      and (e.area = 'work' or e.company_id is not null)
      and (p_company is null or e.company_id = p_company)
      and (p_person is null or e.asked_by = p_person
           or exists (select 1 from public.entry_people ep where ep.entry_id = e.id and ep.person_id = p_person))
      and (p_kind is null or e.kind = p_kind)
      and (p_meeting is null or e.meeting_id = p_meeting or e.id = p_meeting)
      and (p_from is null or e.occurred_at >= p_from) and (p_to is null or e.occurred_at < p_to)
      and case p_status when 'open' then e.kind in ('request', 'commitment') and e.done_at is null
                        when 'done' then e.done_at is not null else true end
  ),
  by_words as (
    select b.id, row_number() over (order by ts_rank(b.fts, q.words) desc, b.occurred_at desc) as at
    from base b cross join q where q.words is not null and b.fts @@ q.words order by at limit 60
  ),
  by_meaning as (
    select b.id, row_number() over (order by b.embedding operator(extensions.<=>) p_embedding) as at
    from base b where p_embedding is not null and b.embedding is not null order by at limit 60
  ),
  scored as (
    select b.*, coalesce(1.0 / (60 + w.at), 0) + coalesce(1.0 / (60 + m.at), 0) as score
    from base b left join by_words w on w.id = b.id left join by_meaning m on m.id = b.id
    where (select q.words from q) is null and p_embedding is null or w.id is not null or m.id is not null
  )
  select s.id, s.kind, s.summary, s.raw_text, s.occurred_at, s.company_id, c.name, s.asked_by, p.name, s.due_on, s.done_at,
         s.meeting_id, mt.summary, mt.occurred_at, count(*) over ()
  from scored s
  left join public.companies c on c.id = s.company_id
  left join public.people p on p.id = s.asked_by
  left join public.entries mt on mt.id = s.meeting_id
  order by s.score desc, case when p_status = 'open' then s.due_on end nulls last,
           case when p_status = 'done' then s.done_at end desc nulls last, s.occurred_at desc, s.id
  limit least(greatest(coalesce(p_limit, 30), 1), 200)
$function$;

-- For each company, and for what has none: what is open, late, of today and of the seven days after it, and its last meeting.
create function public.work_overview(p_today date)
returns table (company_id uuid, company text, ended_on date, open integer, late integer, today integer, soon integer, last_meeting timestamptz)
language sql
stable
set search_path to ''
as $function$
  with w as (
    select e.company_id, e.kind, e.due_on, e.occurred_at, e.kind in ('request', 'commitment') and e.done_at is null as is_open
    from public.entries e
    where e.owner_id = (select auth.uid()) and (e.area = 'work' or e.company_id is not null)
  )
  select c.id, c.name, c.ended_on,
         (count(*) filter (where w.is_open))::integer,
         (count(*) filter (where w.is_open and w.due_on < p_today))::integer,
         (count(*) filter (where w.is_open and w.due_on = p_today))::integer,
         (count(*) filter (where w.is_open and w.due_on > p_today and w.due_on <= p_today + 7))::integer,
         max(w.occurred_at) filter (where w.kind = 'meeting')
  from public.companies c full join w on w.company_id = c.id
  group by c.id, c.name, c.ended_on
  order by c.id is null, c.ended_on is not null, 4 desc, c.name
$function$;

revoke all on function public.save_meeting(text, timestamptz, uuid, uuid[], text, text, jsonb) from public, anon;
revoke all on function public.set_work_done(uuid[], boolean) from public, anon;
revoke all on function public.work_items(uuid, uuid, text, text, uuid, timestamptz, timestamptz, text, extensions.vector, integer) from public, anon;
revoke all on function public.work_overview(date) from public, anon;
grant execute on function public.save_meeting(text, timestamptz, uuid, uuid[], text, text, jsonb) to authenticated;
grant execute on function public.set_work_done(uuid[], boolean) to authenticated;
grant execute on function public.work_items(uuid, uuid, text, text, uuid, timestamptz, timestamptz, text, extensions.vector, integer) to authenticated;
grant execute on function public.work_overview(date) to authenticated;

comment on table public.companies is 'The companies that a member works for, their own: the other member never sees them.';
comment on column public.people.company_id is 'The company that this person is of; relation says what they are there.';
comment on column public.entries.meeting_id is 'The record of the meeting that this came out of.';
comment on column public.entries.due_on is 'Of what was asked or promised: the day by which it is due, when one was said.';
comment on column public.entries.done_at is 'Of what was asked or promised: when it was done; null while it is open.';
