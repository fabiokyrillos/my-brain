-- My Brain v2, phase 2: what the WhatsApp door needs from the database.
-- Adds one column, one index and one function. No existing row is changed.

-- 1. The id WhatsApp gives each message, so a message delivered twice is handled once.
alter table public.messages add column external_id text;
create unique index messages_external_id_idx
  on public.messages (external_id) where external_id is not null;

-- 2. Reminders that are due and not yet announced, with who should receive each one.
--    A private reminder goes to its owner; a household one goes to every member.
--    Each reminder is claimed once: the call marks it as announced in the same statement,
--    so two runs at the same moment never send it twice. Completing a recurring reminder
--    clears the mark (complete_reminder), and moving a due date later makes it due again.
--    Only the server's secret key may call it.
create function public.claim_due_reminders(p_limit integer default 20)
returns table (
  reminder_id uuid,
  title text,
  notes text,
  due_at timestamptz,
  recurrence text,
  visibility text,
  member_id uuid,
  display_name text,
  phone text,
  timezone text
)
language plpgsql security invoker set search_path = ''
as $$
begin
  return query
  with due as (
    select r.id
    from public.reminders r
    where r.done_at is null
      and r.due_at <= now()
      and (r.last_notified_at is null or r.last_notified_at < r.due_at)
    order by r.due_at
    limit least(greatest(coalesce(p_limit, 20), 1), 100)
    for update skip locked
  ),
  claimed as (
    update public.reminders r
    set last_notified_at = now()
    from due
    where r.id = due.id
    returning r.id, r.title, r.notes, r.due_at, r.recurrence, r.visibility, r.owner_id
  )
  select c.id, c.title, c.notes, c.due_at, c.recurrence, c.visibility,
         m.id, m.display_name, m.phone, m.timezone
  from claimed c
  join public.members m on (m.id = c.owner_id or c.visibility = 'household')
  where m.phone is not null
  order by c.due_at;
end $$;

revoke all on function public.claim_due_reminders(integer) from public, anon, authenticated;
grant execute on function public.claim_due_reminders(integer) to service_role;
