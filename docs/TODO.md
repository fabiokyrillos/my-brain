Last updated: 2026-12-11 (Unification 1.1 CSV part in the repository; applying its SQL is the owner's word.)

# TODO

The backlog is `docs/initiatives/unification/UNIFICATION_PLAN.md`, section 7, worked one task at a time and in order. This file names the next task and keeps a short list of what sits outside the plan. History before 2026-12-04 is in `docs/reports/shared/STATE_HISTORY.md`.

## Next

- **0.1 Push on the owner's device** (the owner, on his phone): turn notifications off and on in My Brain on each device, create a reminder a few minutes before the next full hour, and expect the push a few minutes past the hour. If it does not arrive, read `notification_deliveries` for the reason.
- **1.1, apply the CSV import's SQL** (on the owner's word): `casa/supabase/casa/brain_writes.sql` then `brain_import.sql` on `dbdbzfffthfuiyiixyhw`, then `verify.sql` there must equal `expected.txt`, and `pg_get_constraintdef` of `casa.brain_writes_kind_check` must name `import_batch` (the fingerprint does not cover check constraints). Then the owner imports July to December 2026 from Conversar.
- **1.1 PDF part:** see the plan.

## Outside the plan

- **Delete the test account `a2f8e4e7…`** (the owner, in the Supabase Auth administration of `dbdbzfffthfuiyiixyhw`). Every `public` table cascades from `auth.users`; it has no row in any `casa` table and no Storage object, so nothing in `casa` goes with it. Afterwards: `auth.users` holds 2 accounts, and Casa's row-count fingerprint is still `d32035da2c63c1b5b7278826e2940797` with `verify.sql` equal to `expected.txt`.
- **Casa's lint:** 244 errors in `casa/` (recorded 2026-12-03). It stops mattering when `casa/` is deleted in phase 5; fix only what a task touches.
- **Vercel's public VAPID key:** no hosted check yet that it matches the sender's (ADR-206).
- **Household notices as push:** plan task 3.5.
- **Camila cannot recover her password by email:** the project has no custom SMTP, and Supabase's default mailer only reaches the organisation's team.
