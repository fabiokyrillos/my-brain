-- My Brain v2, migration 0001: core tables (phases 0 to 2).
-- Finance, house and trips tables come with their own phases.
-- Access rule everywhere: owner_id = auth.uid() or visibility = 'household'.

-- A no-op on the hosted project, where vector already exists; makes a fresh local stack self-sufficient.
create extension if not exists vector with schema extensions;

create table public.members (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null,
  phone text unique,                       -- WhatsApp allowlist, E.164
  timezone text not null default 'America/Recife',
  created_at timestamptz not null default now()
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.members (id),
  visibility text not null default 'private' check (visibility in ('private', 'household')),
  name text not null,
  relation text,
  birthday date,
  notes text,
  created_at timestamptz not null default now()
);

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.members (id),
  visibility text not null default 'private' check (visibility in ('private', 'household')),
  occurred_at timestamptz not null default now(),   -- when it happened
  created_at timestamptz not null default now(),    -- when it was recorded
  source text not null default 'app' check (source in ('app', 'whatsapp', 'import')),
  kind text not null default 'note'
    check (kind in ('note', 'decision', 'request', 'commitment', 'appointment', 'event', 'idea', 'fact')),
  area text
    check (area in ('work', 'health', 'family', 'home', 'finance', 'travel', 'study', 'leisure', 'ideas', 'other')),
  raw_text text not null,                            -- the original, never changed
  summary text,
  data jsonb not null default '{}'::jsonb,
  embedding extensions.vector(1536),
  fts tsvector generated always as (
    to_tsvector('portuguese'::regconfig, coalesce(summary, '') || ' ' || raw_text)
  ) stored
);
create index entries_owner_time_idx on public.entries (owner_id, occurred_at desc);
create index entries_area_time_idx on public.entries (area, occurred_at desc);
create index entries_fts_idx on public.entries using gin (fts);
create index entries_embedding_idx on public.entries
  using hnsw (embedding extensions.vector_cosine_ops);

create function public.entries_keep_original() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.raw_text is distinct from old.raw_text then
    raise exception 'entries.raw_text is immutable';
  end if;
  return new;
end $$;
create trigger entries_keep_original before update on public.entries
  for each row execute function public.entries_keep_original();

create table public.entry_people (
  entry_id uuid not null references public.entries (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  primary key (entry_id, person_id)
);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.entries (id) on delete cascade,
  storage_path text not null,
  file_name text,
  mime_type text,
  created_at timestamptz not null default now()
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.members (id),
  visibility text not null default 'private' check (visibility in ('private', 'household')),
  title text not null,
  notes text,
  due_at timestamptz not null,
  recurrence text not null default 'none'
    check (recurrence in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  entry_id uuid references public.entries (id) on delete set null,
  person_id uuid references public.people (id) on delete set null,
  last_notified_at timestamptz,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index reminders_due_idx on public.reminders (due_at) where done_at is null;

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.members (id),
  channel text not null default 'app' check (channel in ('app', 'whatsapp')),
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'tool')),
  content text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index messages_conversation_idx on public.messages (conversation_id, created_at);

create table public.pending_actions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.members (id),
  conversation_id uuid references public.conversations (id) on delete set null,
  kind text not null,                       -- expense, income, chore_done, shopping_item...
  payload jsonb not null,
  status text not null default 'proposed'
    check (status in ('proposed', 'confirmed', 'cancelled', 'undone')),
  result jsonb,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- Row level security: one rule.
alter table public.members enable row level security;
create policy members_read on public.members for select to authenticated using (true);
create policy members_update_self on public.members for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array['people', 'entries', 'reminders'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy %I on public.%I for select to authenticated
      using (owner_id = auth.uid() or visibility = 'household')$p$, t || '_read', t);
    execute format($p$create policy %I on public.%I for insert to authenticated
      with check (owner_id = auth.uid())$p$, t || '_insert', t);
    execute format($p$create policy %I on public.%I for update to authenticated
      using (owner_id = auth.uid() or visibility = 'household')
      with check (owner_id = auth.uid() or visibility = 'household')$p$, t || '_update', t);
    execute format($p$create policy %I on public.%I for delete to authenticated
      using (owner_id = auth.uid() or visibility = 'household')$p$, t || '_delete', t);
  end loop;

  foreach t in array array['conversations', 'pending_actions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy %I on public.%I for all to authenticated
      using (owner_id = auth.uid()) with check (owner_id = auth.uid())$p$, t || '_own', t);
  end loop;
end $$;

alter table public.entry_people enable row level security;
create policy entry_people_via_entry on public.entry_people for all to authenticated
  using (exists (select 1 from public.entries e where e.id = entry_id))
  with check (exists (select 1 from public.entries e where e.id = entry_id));

alter table public.attachments enable row level security;
create policy attachments_via_entry on public.attachments for all to authenticated
  using (exists (select 1 from public.entries e where e.id = entry_id))
  with check (exists (select 1 from public.entries e where e.id = entry_id));

alter table public.messages enable row level security;
create policy messages_via_conversation on public.messages for all to authenticated
  using (exists (select 1 from public.conversations c where c.id = conversation_id))
  with check (exists (select 1 from public.conversations c where c.id = conversation_id));

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
