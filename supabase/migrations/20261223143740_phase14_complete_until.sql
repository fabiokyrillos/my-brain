-- Phase 14: until which month the money records are complete, kept in the database so that the owner
-- can move it himself. Until now it was a constant in the code (30 June 2026), moved by a new version.

-- One row, always there: members read it and change it, nobody adds or removes it.
create table public.finance_settings (
  only_row boolean primary key default true check (only_row),
  records_complete_until date not null
    check (records_complete_until = (date_trunc('month', records_complete_until) + interval '1 month - 1 day')::date),  -- the last day of a month
  updated_by uuid references public.members (id),
  updated_at timestamptz not null default now()
);
insert into public.finance_settings (records_complete_until) values (date '2026-06-30');

create trigger finance_settings_touch before update on public.finance_settings
  for each row execute function public.touch_updated_at();

alter table public.finance_settings enable row level security;
create policy finance_settings_read on public.finance_settings for select to authenticated
  using ((select public.is_member()));
create policy finance_settings_change on public.finance_settings for update to authenticated
  using ((select public.is_member()))
  with check ((select public.is_member()) and updated_by = (select auth.uid()));
revoke all on public.finance_settings from public, anon, authenticated;
grant select, update on public.finance_settings to authenticated;
