# Casa's schema

Casa's tables live in the schema `casa` of the Supabase project it shares with
My Brain. They are not part of My Brain's migration chain (`supabase/migrations`
at the repository root): that chain is rebuilt from nothing on every CI run and
knows nothing about Casa.

## What is here

| File | What it is |
| --- | --- |
| `0001_baseline.sql` | Structure only, no rows: tables, constraints, indexes, functions, triggers, row level security and policies, as the hosted project had them on 2026-12-02. Extracted from a `pg_dump` with every `COPY` block removed. |
| `0002_grants.sql` | Table privileges, which that dump did not carry. |
| `0003_revoke_anon.sql` | The anonymous role loses every table privilege (ADR-205). |
| `0004_household_membership_policies.sql` | No account inserts its own membership; an invitee can only decline (ADR-208). |
| `../brain_queries.sql`, `../brain_home.sql`, `../brain_house.sql`, `../brain_writes.sql`, `../brain_import.sql` | The functions and the two tables My Brain uses. Idempotent. |
| `verify.sql` | One read-only query: the fingerprint of the schema and of every function. |
| `expected.txt` | The fingerprint this repository builds. |
| `local_stubs.sql` | The roles and the two `auth` objects a bare Postgres lacks. Never applied to the hosted project. |

## Building it from nothing

    PGHOST=127.0.0.1 PGUSER=postgres bash casa/supabase/casa/tests/schema_check.sh

Loads the files above in order on a disposable Postgres, compares the result
with `expected.txt`, then runs the behavioural harnesses
(`tests/household_policies_local.sql` runs against that build itself, inside a
transaction it rolls back; the others bring their own fixtures). CI runs it in the
`casa` job.

## Changing the schema

1. Add the next numbered file here (`0003_<what>.sql`), or edit a `brain_*.sql`
   file. A numbered file is never edited once applied.
2. Add it to the list in `tests/schema_check.sh` and run the script with
   `--write`. Read the diff of `expected.txt`: it should show only what you meant.
3. Apply the SQL to the hosted project by hand (SQL editor). Do not end the
   batch with a test inside `begin ... rollback`: an explicit `begin` in a
   batch takes the statements before it into the same transaction, and the
   rollback undoes them.
4. Run `verify.sql` on the hosted project and compare with `expected.txt`. The
   change is applied when they are equal, not before.

## Not here

Storage buckets and their policies, Auth configuration, edge function secrets
and the `pg_cron` job are outside the schema `casa` and are not described by
these files.
