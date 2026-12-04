-- ADR-206 -- a due reminder reaches the push sender on its own.
--
-- The sender (`send-push`, Phase 2M) has been deployed since 2026-08 and has
-- never had a producer: every push the owner received was a hand-authorised
-- request (ADR-141 Decision 4). The heartbeat writes the in-app notification
-- for a due reminder every hour; this migration hands that same notification to
-- the sender, once.
--
-- WHAT IT DOES NOT DECIDE. Consent, a live device, the type mute, quiet hours,
-- the 24-hour cooldown and the daily cap are all `begin_push_delivery`'s, in the
-- sender, unchanged. The text on the lock screen is the sender's too: the
-- request names a reminder by id and the sender reads its title by
-- `(user_id, reminder_id)`. This function only says "this notification exists
-- and nobody has asked for its push yet".
--
-- ONCE, AND WHY THE LEDGER IS THE MEMORY. `begin_push_delivery` writes a row to
-- `notification_deliveries` for every request it receives, permitted or
-- refused. So "no delivery row carries this notification's hash" means exactly
-- "the sender has not been reached for it": a request lost before the sender
-- answered (cold start, 5xx, network) is asked again on the next tick, and one
-- the sender answered -- delivered, suppressed for quiet hours, anything -- is
-- never asked twice. No second ledger, no column, no state of this function's
-- own.
--
-- BOUNDED. Only notifications younger than six hours, which is the sender's own
-- push TTL: an older reminder push would be delivered late enough to mislead.
-- At most fifty per tick.
--
-- NO SECRET IN THIS REPOSITORY. The sender's URL and the dispatch secret are
-- read from Vault (`push_dispatch_url`, `push_dispatch_secret`), like the entry
-- dispatch of 202607170026. With either missing the function does nothing,
-- which is the state of a local stack and of CI.

create or replace function private.pending_reminder_pushes()
returns table (
  notification_id uuid,
  user_id uuid,
  reminder_id uuid,
  locale text,
  dedupe_hash text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    notification.id,
    notification.user_id,
    reminder.id,
    case when profile.locale = 'en' then 'en' else 'pt-BR' end,
    pg_catalog.encode(
      pg_catalog.sha256(pg_catalog.convert_to('notification:' || notification.id::text, 'UTF8')),
      'hex'
    )
  from public.notifications notification
  -- The heartbeat keys a reminder notification as `reminder:<id>`. The join is
  -- on the owner as well, so a key naming someone else's reminder matches
  -- nothing.
  join public.reminders reminder
    on reminder.user_id = notification.user_id
   and 'reminder:' || reminder.id::text = notification.dedupe_key
  join public.profiles profile on profile.user_id = notification.user_id
  where notification.type = 'reminder'
    and notification.created_at > pg_catalog.now() - interval '6 hours'
    and not exists (
      select 1
      from public.notification_deliveries delivery
      where delivery.user_id = notification.user_id
        and delivery.channel = 'push'
        and delivery.dedupe_hash = pg_catalog.encode(
          pg_catalog.sha256(pg_catalog.convert_to('notification:' || notification.id::text, 'UTF8')),
          'hex'
        )
    )
  order by notification.created_at, notification.id
  limit 50
$$;

comment on function private.pending_reminder_pushes() is
  'ADR-206. Reminder notifications of the last six hours whose push the sender has not been asked for: no notification_deliveries row carries their hash. Read by private.dispatch_reminder_pushes() only.';

revoke all on function private.pending_reminder_pushes() from public, anon, authenticated, service_role;

create or replace function private.dispatch_reminder_pushes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  dispatch_url text;
  dispatch_secret text;
  item record;
  dispatched integer := 0;
begin
  select decrypted_secret into dispatch_url
    from vault.decrypted_secrets where name = 'push_dispatch_url';
  select decrypted_secret into dispatch_secret
    from vault.decrypted_secrets where name = 'push_dispatch_secret';
  -- Not configured is not an error: it is every environment but the hosted one.
  if dispatch_url is null or dispatch_secret is null then
    return 0;
  end if;

  for item in select * from private.pending_reminder_pushes() loop
    -- Queued by pg_net and sent after this transaction commits. The body names
    -- the reminder and carries no text: `title` and `body` would be discarded
    -- by the sender anyway (ADR-141 Decision 2).
    perform net.http_post(
      url := dispatch_url,
      headers := pg_catalog.jsonb_build_object(
        'Content-Type', 'application/json',
        'x-dispatch-secret', dispatch_secret
      ),
      body := pg_catalog.jsonb_build_object(
        'userId', item.user_id,
        'type', 'reminder',
        'locale', item.locale,
        'dedupeHash', item.dedupe_hash,
        'reminderId', item.reminder_id
      ),
      timeout_milliseconds := 20000
    );
    dispatched := dispatched + 1;
  end loop;

  return dispatched;
end;
$$;

comment on function private.dispatch_reminder_pushes() is
  'ADR-206. Asks the push sender, once per reminder notification, to deliver it. Reads the sender URL and the dispatch secret from Vault and does nothing without them. Every delivery control stays in begin_push_delivery.';

revoke all on function private.dispatch_reminder_pushes() from public, anon, authenticated, service_role;

-- Every five minutes, two minutes off the hour: the heartbeat that creates the
-- notifications runs at minute 0, so the first tick after it is at minute 2,
-- and a request the sender never answered is retried at 7, 12, ... inside the
-- six-hour bound. Five minutes is far longer than the sender takes, so a tick
-- never overlaps the answer to the one before it.
do $$
declare
  existing_job bigint;
begin
  select jobid into existing_job
  from cron.job
  where jobname = 'my-brain-reminder-push-dispatch';

  if existing_job is not null then
    perform cron.unschedule(existing_job);
  end if;

  perform cron.schedule(
    'my-brain-reminder-push-dispatch',
    '2-59/5 * * * *',
    'select private.dispatch_reminder_pushes()'
  );
end;
$$;
