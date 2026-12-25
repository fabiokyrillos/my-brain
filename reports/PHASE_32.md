# Phase 32 report

## Header

- Phase: 32 — the week, on WhatsApp
- Version: 3.15.0 (média)
- Date: 2026-12-25
- Pull requests: one, with this file in it: "Phase 32: a semana no WhatsApp (3.15.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation. Phase 31 was merged as one pull request, #576, commit `6ffd98b` of `main`, from which production was built, in one deployment; its report had no question. The owner's tool that writes the statement file was updated by the coordinator after it

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0. What was left from phase 31 | done | the last line of the header |
| The SQL of the appendix, as given | done | `supabase/migrations/20261225045105_phase32_weekly_summary.sql`, compared byte by byte with the appendix; `supabase/tests/weekly_summary_test.sql`, 79 tests |
| 1. The words of the message | done | `src/lib/week.ts`, `week.test.ts` (12 tests) |
| 2. The route claims, reads as the member, keeps and sends | done | `src/app/api/whatsapp/reminders/route.ts` (`tellWeek`) |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 388 unit tests; 1,336 pgTAP tests in 28 files |
| No other SQL, no dependency | done | one file in `supabase/migrations/`; `package.json` changed only in its version |

## The fault to guard against

Production build against the local database: two invented members with a phone, in different time zones, one without, and an account that is not a member; each round with its own data, zones and week. The check worked out every message from the rows themselves, with its own SQL and its own words: none of the app's code, and not `weekly_summary`. Every request that the server made went through a proxy that wrote it down and could refuse it or make it wait.

On the local database only, and never in a migration, the check redefined the default of `p_now` of `claim_weekly_summaries`, which is the clock; and, for the rows that need the morning notices of the house (it was night), that of `p_after` of `claim_house_notices`. "Today" stayed the real day, 2026-12-25: the ten weeks went from three weeks before it to four years after.

| What was done, or seen | Result |
| --- | --- |
| Sunday 18:59: nothing. 19:00: one message for each member with a phone, none for the one without. 19:05, 21:59, 22:00: none more | 10/10 |
| Two calls at the same instant, and three: one message each | 10/10 |
| The hour missed: Monday 07:59 nothing, 08:00 the week that starts that day, 08:05 none more, 12:00 nothing; Tuesday to Saturday, at the same hours: nothing | 10/10 |
| What is private of the other, reminder, appointment, expiry or pending action, is in neither word nor count; what is of the house is in both | 10/10 |
| Every line against the database, the whole message letter by letter: order, days and hours in the member's own zone, 23:50 on Sunday and 00:10 on Monday, "e mais N", the late ones, the tasks, how many done, the praise only over fifteen days, dates, the four states of a trip, what expires, "Esperando você" | 10/10 |
| The plurals with 0, 1 and 2; weeks inside a month, across two months and across two years | 10/10 |
| A week with nothing; each section alone | 10/10 |
| Titles with an asterisk, an underscore, line breaks, an emoji, 200 characters: one line each, nothing turned bold or italic | 10/10 |
| The week is read with the publishable key and the member's own session; the secret key only claims, opens the session, and keeps the message | 10/10 |
| The message is in the member's WhatsApp conversation as it was sent | 10/10 |
| "feito" after it, and quoting it, with a reminder announced before, a chore, or both: the same thing done, the same answer, and the model given the same as without it, but for the message itself | 10/10 |
| One member's week made to fail (the sign-in in two places, the read refused or down, an answer that is no week, the store): the other has theirs, the answer to n8n is valid, the reminders and the notices of the house of the same call go; five minutes later it is not tried again | 10/10 |
| The same failures, whose errors quoted a title, a name and a phone: none of these in the log, nor an id; only where it stopped, and a code | 10/10 |
| A call with no week to tell, on the same rows, by the build of before this phase and by this one: the same answers, the same messages kept, the same rows, the same requests but for the claim | 10/10 |
| A claim of the weeks that fails: the rest of the call goes | 10/10 |
| No money and no amount in any message, with transactions, a limit and an invoice in the data; no call to the model | 10/10 |
| No row of the database, and no file, changes but the claim, the message, and its conversation (made when there is none, or its `updated_at`); no session is left open | 10/10 |
| An account that is not a member: refused by the function, and never claimed | 10/10 |
| A read that hangs: the other's week and what fell due go within 30 seconds, and nothing is kept of what was not sent (it takes a minute each, so two rounds) | 2/2 |

What the checks found in the app: nothing. The failures along the way were of the checks: two ties of the order that they did not break as the database does, a run of line breaks written as two spaces, and an amount found inside a random word. They were corrected, and the ten rounds of every check were run again; the table has those.

## Deviations

- **A mark of WhatsApp in a title is told by a character that looks like it.** WhatsApp has no way to escape an asterisk or an underscore, and one left alone could turn the rest of a line bold. Only one that could open or close is changed (`a_b` stays), and only in this message; a tilde is left as it is.
- **A chore due on the Sunday itself reads "(vence hoje)".** The database already counts it as late, with 0 days, because it is due before the week; "0 dias" would say nothing.
- **An appointment with no time stands at noon among the others**, where the database keeps it, with no hour written.
- **A trip under way reads "em andamento, até sex 6"**, a day as the brief writes days, with no month, also when it ends after the week.
- **A message that cannot be kept in the conversation is not sent**: "a member whose week cannot be read or written gets nothing that week", taken to the letter.
- **A week may take twenty seconds.** Without a limit, one read that hangs would hold the reminders claimed in the same call until the host ends it, and they are not claimed again.
- **One line in the assistant's rules for WhatsApp** says that "Sua semana" announces nothing to be done, so that a "feito" after it is read as without it.
- **`supabase/tests/export_test.sql` has one more exception**: the new table is not in the copy of the data, as the appendix says.
- **Appointments, dates, trips and expiries have no limit in the database**, unlike the reminders (12) and the chores (8, 5, 3): a week with very many of them makes a long message. Nothing is cut by the server, which counts nothing.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- The message on a real phone: how WhatsApp draws it, and the two characters that stand for the marks.
- The real call of n8n on a Sunday at 19:00, and how long it takes there.
- What the real model answers to "feito" after the message: the model was a stand-in, and what was compared is what it is given.

## Hosted database

Nothing applied in this phase by the agent. The SQL of the appendix was applied by the owner before it began, and nothing was called there.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 36,390 (36,060 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 63 (28 SQL, 35 TypeScript); 61 before.
- Files in `supabase/migrations`: 31 (30 before).
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says.

## Questions for the coordinator

1. On Sunday at 19:00, `weekly_summary` counts as late what is due that same Sunday and is still to come: a reminder at 23:50 is one of the "lembretes atrasados". Should they count only what is past the moment, or be told apart? It is a change of the SQL.
2. Is a message without its place in the conversation better sent than not sent? Now it is not sent.

## Follow-ups for the owner

The acceptance script:

1. On Sunday at 19:00, look at WhatsApp: the message of the week, on both phones.
2. Compare it with "Hoje", "Casa" and "Lembretes" in the app.
