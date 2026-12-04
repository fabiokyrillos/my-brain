-- ADR-206 -- the reminder push dispatcher (migration 202612040111).
--
-- What this suite proves: which notifications are offered to the sender and
-- which are not, that the dispatcher is inert without its Vault secrets, and
-- that neither function is reachable from an API role. It does not prove a
-- push: that takes the hosted sender and a real device.

begin;

select plan(15);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
) values
  ('ad206001-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
   'dispatch-owner-a@example.test', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
  ('ad206002-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
   'dispatch-owner-b@example.test', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

update public.profiles set locale = 'en' where user_id = 'ad206002-0000-4000-8000-000000000002';

insert into public.reminders (id, user_id, title, remind_at, status) values
  ('ad206a01-0000-4000-8000-000000000001', 'ad206001-0000-4000-8000-000000000001', 'Fresh', now() - interval '10 minutes', 'sent'),
  ('ad206a02-0000-4000-8000-000000000002', 'ad206001-0000-4000-8000-000000000001', 'Already asked', now() - interval '20 minutes', 'sent'),
  ('ad206a03-0000-4000-8000-000000000003', 'ad206001-0000-4000-8000-000000000001', 'Too old', now() - interval '7 hours', 'sent'),
  ('ad206b01-0000-4000-8000-000000000001', 'ad206002-0000-4000-8000-000000000002', 'Of owner B', now() - interval '5 minutes', 'sent');

insert into public.notifications (id, user_id, type, title, body, dedupe_key, created_at) values
  -- Offered: a reminder notification of the last six hours, never asked for.
  ('ad206c01-0000-4000-8000-000000000001', 'ad206001-0000-4000-8000-000000000001', 'reminder', 't', 'b',
   'reminder:ad206a01-0000-4000-8000-000000000001', now() - interval '9 minutes'),
  -- Not offered: the sender already answered for it (a delivery row exists).
  ('ad206c02-0000-4000-8000-000000000002', 'ad206001-0000-4000-8000-000000000001', 'reminder', 't', 'b',
   'reminder:ad206a02-0000-4000-8000-000000000002', now() - interval '19 minutes'),
  -- Not offered: older than the sender's own push TTL.
  ('ad206c03-0000-4000-8000-000000000003', 'ad206001-0000-4000-8000-000000000001', 'reminder', 't', 'b',
   'reminder:ad206a03-0000-4000-8000-000000000003', now() - interval '6 hours 30 minutes'),
  -- Not offered: not a reminder.
  ('ad206c04-0000-4000-8000-000000000004', 'ad206001-0000-4000-8000-000000000001', 'task_overdue', 't', 'b',
   'task:ad206a01-0000-4000-8000-000000000001:2026-12-04', now() - interval '5 minutes'),
  -- Not offered: a key that names ANOTHER owner's reminder.
  ('ad206c05-0000-4000-8000-000000000005', 'ad206001-0000-4000-8000-000000000001', 'reminder', 't', 'b',
   'reminder:ad206b01-0000-4000-8000-000000000001', now() - interval '4 minutes'),
  -- Offered, for owner B, in English.
  ('ad206c06-0000-4000-8000-000000000006', 'ad206002-0000-4000-8000-000000000002', 'reminder', 't', 'b',
   'reminder:ad206b01-0000-4000-8000-000000000001', now() - interval '3 minutes');

-- The sender's ledger says notification c02 was already asked for. A refusal
-- counts exactly like a delivery: the sender was reached.
insert into public.notification_deliveries
  (user_id, channel, notification_type, dedupe_hash, outcome, suppression_reason)
values (
  'ad206001-0000-4000-8000-000000000001', 'push', 'reminder',
  encode(sha256(convert_to('notification:ad206c02-0000-4000-8000-000000000002', 'UTF8')), 'hex'),
  'suppressed', 'quiet_hours'
);

-- 1. Posture -------------------------------------------------------------------

select has_function('private', 'pending_reminder_pushes', array[]::text[], 'the selection exists');
select has_function('private', 'dispatch_reminder_pushes', array[]::text[], 'the dispatcher exists');
select is(
  (select bool_and(prosecdef and proconfig @> array['search_path=""'])
     from pg_proc where pronamespace = 'private'::regnamespace
      and proname in ('pending_reminder_pushes', 'dispatch_reminder_pushes')),
  true, 'both are SECURITY DEFINER with an empty search_path');
select is(
  (select count(*)::int from pg_proc p, unnest(array['anon', 'authenticated', 'service_role']) as r(role)
    where p.pronamespace = 'private'::regnamespace
      and p.proname in ('pending_reminder_pushes', 'dispatch_reminder_pushes')
      and has_function_privilege(r.role, p.oid, 'execute')),
  0, 'no API role may execute either');
select is(
  (select schedule from cron.job where jobname = 'my-brain-reminder-push-dispatch'),
  '2-59/5 * * * *', 'scheduled every five minutes, two minutes off the hour');
select is(
  (select command from cron.job where jobname = 'my-brain-reminder-push-dispatch'),
  'select private.dispatch_reminder_pushes()', 'and the job calls the dispatcher and nothing else');

-- 2. What is offered -----------------------------------------------------------

select is(
  (select array_agg(notification_id::text order by notification_id) from private.pending_reminder_pushes()),
  array['ad206c01-0000-4000-8000-000000000001', 'ad206c06-0000-4000-8000-000000000006'],
  'exactly the fresh, unasked reminder notifications, across owners');
select is(
  (select reminder_id::text from private.pending_reminder_pushes() where notification_id = 'ad206c01-0000-4000-8000-000000000001'),
  'ad206a01-0000-4000-8000-000000000001', 'each names the reminder its key carries');
select is(
  (select locale from private.pending_reminder_pushes() where notification_id = 'ad206c01-0000-4000-8000-000000000001'),
  'pt-BR', 'in the owner''s locale');
select is(
  (select locale from private.pending_reminder_pushes() where notification_id = 'ad206c06-0000-4000-8000-000000000006'),
  'en', 'which may be English');
select is(
  (select dedupe_hash from private.pending_reminder_pushes() where notification_id = 'ad206c01-0000-4000-8000-000000000001'),
  encode(sha256(convert_to('notification:ad206c01-0000-4000-8000-000000000001', 'UTF8')), 'hex'),
  'the hash is of the notification, so one notification is one push');
select ok(
  (select bool_and(dedupe_hash ~ '^[0-9a-f]{64}$') from private.pending_reminder_pushes()),
  'and it has the shape the sender requires');

-- 3. Once ----------------------------------------------------------------------

insert into public.notification_deliveries
  (user_id, channel, notification_type, dedupe_hash, outcome, attempts)
values (
  'ad206001-0000-4000-8000-000000000001', 'push', 'reminder',
  encode(sha256(convert_to('notification:ad206c01-0000-4000-8000-000000000001', 'UTF8')), 'hex'),
  'pending', 0
);
select is(
  (select array_agg(notification_id::text) from private.pending_reminder_pushes()),
  array['ad206c06-0000-4000-8000-000000000006'],
  'once the sender holds a notification it is not offered again');

-- 4. Inert without its secrets ---------------------------------------------------

select is(
  (select count(*)::int from vault.decrypted_secrets where name in ('push_dispatch_url', 'push_dispatch_secret')),
  0, 'this stack holds neither dispatch secret');
select is(private.dispatch_reminder_pushes(), 0, 'so the dispatcher asks for nothing, with work pending');

select * from finish();
rollback;
