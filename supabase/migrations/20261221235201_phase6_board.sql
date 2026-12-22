-- My Brain v2, migration: the board (phase 6).
-- Short notes that both members see at a glance on the first page, and tick when dealt with.
-- Household-wide: no owner and no visibility.

create table public.board_notes (
  id uuid primary key default gen_random_uuid(),
  content text not null check (btrim(content) <> ''),
  done_at timestamptz,                                 -- null: still on the board
  done_by uuid references public.members (id),
  source text not null default 'app' check (source in ('app', 'whatsapp', 'casa')),
  legacy_id uuid unique,                               -- the row's id in the old Casa app
  created_by uuid default auth.uid() references public.members (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index board_notes_open_idx on public.board_notes (created_at desc) where done_at is null;

create trigger board_notes_touch before update on public.board_notes
  for each row execute function public.touch_updated_at();

alter table public.board_notes enable row level security;
create policy board_notes_household on public.board_notes for all to authenticated
  using (exists (select 1 from public.members m where m.id = (select auth.uid())))
  with check (exists (select 1 from public.members m where m.id = (select auth.uid())));
revoke all on public.board_notes from anon;
grant select, insert, update, delete on public.board_notes to authenticated;
