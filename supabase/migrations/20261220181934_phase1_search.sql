-- My Brain v2, phase 1: search and reminder helpers.
-- No table is changed and no row is touched. Adds one index and two functions.

-- One person per name for each owner, so the agent can link people by name.
create unique index people_owner_name_idx on public.people (owner_id, lower(name));

-- Hybrid search over entries: words (Portuguese full text) and meaning (embedding),
-- fused by reciprocal rank, with optional filters. Runs as the caller, so RLS decides
-- what is visible. With no query and no embedding it lists by date.
create function public.search_entries(
  p_query text default null,
  p_embedding extensions.vector(1536) default null,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_area text default null,
  p_kind text default null,
  p_person_id uuid default null,
  p_limit integer default 12
)
returns table (
  id uuid,
  owner_id uuid,
  visibility text,
  occurred_at timestamptz,
  kind text,
  area text,
  summary text,
  raw_text text,
  score double precision
)
language sql stable security invoker set search_path = ''
as $$
  with q as (
    -- Any of the words, not all of them: questions are longer than the notes they look for.
    select case when p_query is null or btrim(p_query) = '' then null
           else nullif(replace(plainto_tsquery('portuguese'::regconfig, p_query)::text, '&', '|'), '')::tsquery
           end as tsq
  ),
  base as (
    select e.*
    from public.entries e
    where (p_from is null or e.occurred_at >= p_from)
      and (p_to is null or e.occurred_at < p_to)
      and (p_area is null or e.area = p_area)
      and (p_kind is null or e.kind = p_kind)
      and (p_person_id is null or exists (
            select 1 from public.entry_people ep
            where ep.entry_id = e.id and ep.person_id = p_person_id))
  ),
  by_words as (
    select b.id, row_number() over (order by ts_rank(b.fts, q.tsq) desc, b.occurred_at desc) as rk
    from base b cross join q
    where q.tsq is not null and b.fts @@ q.tsq
    order by rk
    limit 40
  ),
  by_meaning as (
    select b.id, row_number() over (order by b.embedding operator(extensions.<=>) p_embedding) as rk
    from base b
    where p_embedding is not null and b.embedding is not null
    order by rk
    limit 40
  ),
  fused as (
    select coalesce(w.id, m.id) as id,
           coalesce(1.0 / (60 + w.rk), 0) + coalesce(1.0 / (60 + m.rk), 0) as score
    from by_words w full join by_meaning m on m.id = w.id
  )
  select b.id, b.owner_id, b.visibility, b.occurred_at, b.kind, b.area, b.summary, b.raw_text,
         coalesce(f.score, 0)::double precision as score
  from base b
  left join fused f on f.id = b.id
  cross join q
  where f.id is not null or (q.tsq is null and p_embedding is null)
  order by f.score desc nulls last, b.occurred_at desc
  limit least(greatest(coalesce(p_limit, 12), 1), 50);
$$;

-- Completing a reminder: a one-off is marked done; a recurring one moves to its next date.
create function public.complete_reminder(p_id uuid)
returns public.reminders
language plpgsql security invoker set search_path = ''
as $$
declare
  r public.reminders;
  step interval;
begin
  select * into r from public.reminders where id = p_id for update;
  if not found then
    raise exception 'reminder % not found', p_id;
  end if;

  if r.recurrence = 'none' then
    update public.reminders set done_at = now() where id = p_id returning * into r;
    return r;
  end if;

  step := case r.recurrence
            when 'daily' then interval '1 day'
            when 'weekly' then interval '7 days'
            when 'monthly' then interval '1 month'
            else interval '1 year'
          end;
  loop
    r.due_at := r.due_at + step;
    exit when r.due_at > now();
  end loop;

  update public.reminders
  set due_at = r.due_at, last_notified_at = null
  where id = p_id
  returning * into r;
  return r;
end $$;

revoke all on function public.search_entries(text, extensions.vector, timestamptz, timestamptz, text, text, uuid, integer) from public, anon;
revoke all on function public.complete_reminder(uuid) from public, anon;
grant execute on function public.search_entries(text, extensions.vector, timestamptz, timestamptz, text, text, uuid, integer) to authenticated;
grant execute on function public.complete_reminder(uuid) to authenticated;
