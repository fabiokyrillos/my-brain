# Phase 32.1 report

## Header

- Phase: 32.1 — late is what has passed
- Version: 3.16.1 (pequena)
- Date: 2026-12-25
- Pull requests: one, with this file in it: "Phase 32.1: atrasado é só o que já passou (3.16.1)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phases 32 and 33

- Phase 32 was merged as one pull request, #577, commit `7a9c688` of `main`; phase 33 as one pull request, #578, commit `726278b` of `main`. Production was built from each, in one deployment each, with no runtime error since (as the coordinator says; the agent saw only that the checks of both commits on GitHub are green).
- The coordinator's answers to what their reports asked:
  - 32, question 1: yes, only what is past is late. It is this phase.
  - 32, question 2: a message that cannot be kept in the conversation stays not sent.
  - 33, question 1: the page does not say how many files did not come; the ZIP says it. Not now.
  - 33, question 2: a copy is not divided. Not now.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0. What was left from phases 32 and 33 | done | the section above |
| The SQL of the appendix, as given | done | `supabase/migrations/20261225124039_phase32_1_late_is_past.sql`, compared byte by byte with the appendix; against the function of phase 32, three lines differ; same privileges before and after |
| 1. The words | done | `src/lib/week.ts`: the branch for "vence hoje" and its comment are gone, nothing else of the message changed; `week.test.ts`: its test removed, one of a single task late by 1 day added |
| 2. The tests of the database | done | `supabase/tests/weekly_summary_test.sql`, 102 tests (79 before) |
| Version, changelog, `DECISIONS.md` | done | in the three. `CLAUDE.md` (79 lines): no sentence became untrue, so not changed |
| Lint, types, `npm test`, build, pgTAP | done | clean; 395 unit tests; 1,359 pgTAP tests in 28 files, on a database made from the whole chain |
| No other SQL, no dependency | done | one file in `supabase/migrations/`; `package.json` changed only in its version |

## How the test does not depend on the day it runs

- Rows that must be late, or not, stand by `now()` and by today: an hour ago, in an hour, two days ago, yesterday, today.
- What is due on the eve of the week at 23:50 is expected by whether that moment has passed; for the week after it, whose eve is always to come, it is never late.
- For the Sunday evening and the Monday morning, whatever day it is, the last part of the file says what `finance_today()` answers, inside the transaction that is rolled back.
- **Seen:** the file as it is, run at 406 moments with the clock of the whole local database moved (`now()` itself, on that database only): every hour of the seven days, and 00:00:00, 00:00:30, 23:49, 23:50:30 and 23:59:30 of each, in the week of 2026-12-28 and in that of 2027-04-26. All 102 passed at each of the 406.
- With the function of phase 32, the first of the new checks fail, as they should; with the new function, six of the checks of the file of before failed on this Friday, which is why their rows moved.

## The fault to guard against

Production build against the local database, two invented members in different time zones (ten pairs) and an account that is not a member; each round with its own rows and its own week, from 2026 to 2031. The call is the one of n8n, to the route. The clock of the whole local database was moved to the Sunday and to the Monday of each round, so that the claim, today and `now()` were those of that moment. What was expected was worked out from the rows by the check's own SQL and its own words, with none of the app's code and not with `weekly_summary`.

| What was done, or seen | Result |
| --- | --- |
| Nothing due on the day of the run nor still to come before the week: the message of each member with the migration not applied and then applied, the same letter by letter; so too with the build of 3.16.0 on both functions; and the whole answer of `weekly_summary` the same | 10/10 |
| Monday 08:00, when Sunday was missed, also with what was due on that Sunday and what is due on the Monday: the same message before and after | 10/10 |
| The rows of section 2, on Sunday at 19:00 and 21:55 and on Monday at 08:00 and 11:55: the whole message as the rows say; the late ones that the database counts, and no other | 10/10 |
| A reminder still to come (in five minutes, in an hour, at 23:50) and a task due that day: in no line; on the Monday, the task due that day is in the week and not among the late | 10/10 |
| No line says "0 dias" or "vence hoje" | 10/10 |
| Three more late reminders private of the other: the member's message and count do not change; two of their own do count | 10/10 |
| `weekly_summary`: the same keys, in the same kinds, as before | 10/10 |
| Anon, an account that is not a member, and the secret key by itself: refused with the same answer as before (`42501`) | 10/10 |
| In every call of the route, `weekly_summary` is asked with the publishable key and the member's session, never with the secret key | 10/10 |
| The reminders and the notices of the house of the same call: the same messages, the same kept in the conversation, the same rows after, by the build and the function of before and by those of now | 10/10 |
| Reading the week changes no row; by the route, only the claim, the message and its conversation; no session left open | 10/10 |
| Control: with the function of before, the same check sees the fault | 10/10 |

What the checks found in the app: nothing. The failures along the way were of the checks: rows marked as announced on the real day, which is before the moved clock; and two things taken for granted, that the notices of the house go at any hour (they wait for 08:00 in Recife) and that a task due that day is always among the five oldest. They were corrected and the ten rounds were run again; the table has those.

## Deviations

- **The names of a test changed with it**: "the late chores: one, several, a day, and one that is due today" is now "the late chores: one, several, and by a day".
- **In the pgTAP file, two rows leave after the check that needs them** (the one of Sunday at 23:50, and the one of Sunday at 11:00 for who lives in Tokyo), because whether they are late now depends on the hour. That a reminder is before the week by the clock of who lives in Tokyo is checked in a week already past.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- The message on a real phone, and the real call of n8n on a Sunday at 19:00.
- That the function on the hosted project is the one of the appendix: the prompt says that the owner applied it, and it was not looked at.

## Hosted database

Nothing applied, and nothing called. The SQL of the appendix was applied by the owner before the phase began, on 2026-12-25.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 36,790, one fewer than before this phase.
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 64 (28 SQL, 36 TypeScript), unchanged.
- Files in `supabase/migrations`: 32 (31 before).
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

None. One thing to know: a task's day is that of Recife (`finance_today`), also for a member who lives elsewhere. Far to the east (Tokyo), Monday at 08:00 is still Sunday in Recife, so a task due on that Sunday is in no part of that member's message, as on the Sunday evening.

## Follow-ups for the owner

The acceptance script:

1. On Sunday at 19:00, the message of the week on both phones: what it calls late is really past.
