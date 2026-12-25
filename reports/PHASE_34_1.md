# Phase 34.1 report

## Header

- Phase: 34.1 — a card that was given up, and the invoices to come in one figure
- Version: 3.17.1 (pequena)
- Date: 2026-12-25
- Pull requests: one, with this file in it: "Phase 34.1: a previsão das faturas em um número (3.17.1)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 34

- Phase 34 was merged as one pull request, #580, commit `b00ceb8` of `main`, and production was built from it, in one deployment, with no runtime error since (as the coordinator says; the agent did not look at production). Its migration on the hosted project is the one of its appendix: the coordinator compared them.
- The real model was seen: on production the owner asked "quanto sai da conta em janeiro?" and the assistant answered with `account_month`, as a forecast, with the line about the everyday purchases. The coordinator compared its figure with the function's total for that month, and they are the same.
- The coordinator's answers to the three questions of that report:
  - 1 (a card given up) and 2 (the invoices to come in one figure) are this phase.
  - 3 (the closing day is that of the latest statement) stays as it is: it is a forecast, and the next statement corrects it.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0. What was left from phase 34 | done | the section above |
| The SQL of the appendix, as given | done | `supabase/migrations/20261225153856_phase34_1_given_up_and_cards_total.sql`, compared byte by byte with the appendix; same signature and same privileges after it on the local database |
| 1. The invoices foreseen, in one figure | done | `invoices_foreseen` in `accountGiven` (`src/lib/account.ts`), used by the tool `account_month`; the rule in `src/lib/ai/prompt.ts` |
| 2. The tests of the database | done | `supabase/tests/account_month_test.sql`, 112 tests (84 before) |
| Unit tests | done | `src/lib/account.test.ts`, 9 tests (7 before) |
| Version, changelog, `DECISIONS.md` | done | in the three. `CLAUDE.md` (79 lines): no sentence became untrue, so not changed |
| Lint, types, `npm test`, build, pgTAP | done | clean; 404 unit tests (402 before); 1,471 pgTAP tests in 29 files, on a database made from the whole chain |
| No other SQL, no dependency, no page | done | one file in `supabase/migrations/`; `package.json` changed only in its version; nothing under `src/app/` changed |

## The tests of the database

- **The checks that the file had:** all 84 stay, each with what it expected. None was about the first change; the old file, as it was, passes on the new function.
- **The new ones on the function of before:** 15 of the 28 fail, which are those about the two changes; the others say what did not change.
- **They do not depend on the day.** The bank given up has its last statement due on the last day of the fourth month back, and the bank in use on the first day of the third, both told from today. **Seen:** the file as it is, run at 630 moments with the clock of a local database moved (`now()` itself): 305 days, which have the 31 days of the month and the 7 of the week, a leap February and turns of the year; one hour of each day, and six hours of those at the edges of a month, on both sides of midnight in Recife and in UTC. All 112 passed at each of the 630.

## The fault to guard against

Production build against the local database, two invented members and an account that is not one; ten rounds, each with its own rows and its own day, from 2027 to 2032 (31 January, 29 February, 1 March, 30 April, 28 February and others), with the clocks of the database, of the server and of the browser moved to it. What was expected was worked out from the rows by the check's own SQL and words, with none of the app's code and not with `account_month`. "Before" and "after" are the function of phase 34 and that of this phase, put one after the other in the same database.

| What was done, or seen | Result |
| --- | --- |
| Every bank in use, before and after the migration: four past months, the current one and three to come: the block letter by letter, its markup, and the rest of the page | 10/10 |
| The same months after it, every line against the rows | 10/10 |
| Two banks given up among the rows (one whose last statement was due on the last day of the fourth month back), before: both are waited for and in the forecast of the current month and of three to come | 10/10 |
| The same, after: every line is what the banks in use have; one whose last statement was due on the first day of the third month back is still expected | 10/10 |
| Every bank in use complete in the current month: before, the banks given up and "Outras compras no cartão" are still foreseen; after, no invoice is | 10/10 |
| A past month with the banks given up: the page is the same before and after, and names them where it did | 10/10 |
| The page in this build and in that of 3.17.0, both with the new function: the same | 10/10 |
| Every figure of the block is one of the function's answer | 10/10 |
| "quanto vou pagar de fatura mês que vem?", in the app and through the WhatsApp door: one figure, equal to the function's and to the one worked out from the rows; what it is made of, one by one, beside it | 10/10 |
| The current month with one statement come and one to come: two figures, and their sum nowhere in the answer nor in what the tool gives | 10/10 |
| The current month with all come: what came, and nothing foreseen | 10/10 |
| Next month with one statement already come: two figures, no sum | 10/10 |
| "quanto sai da conta em …?" (a month to come, the current, a past one): the same answer as 3.17.0 with the function of before, and the same given by the tool but for the new figure | 10/10 |
| "quanto gastei em …?": the same answer as 3.17.0, and what was bought by the rows | 10/10 |
| The tool with banks given up: before, they are in it; after, its figures are what the banks in use have | 10/10 |
| Every amount that the tool gives, and every one of the answer, is one of the function's | 10/10 |
| A past month: the tool gives no figure of a forecast | 10/10 |
| Anon and the account that is not a member: no block, no answer, the function refuses; `account_month` is asked only with the publishable key and a member's session | 10/10 |
| No row changes by opening the page; asking writes only the conversation, with no reminder and no proposal | 10/10 |
| Control: the function broken on purpose in six places (two months or four in the place of three; three months back from the month asked for; a month with no bank expected; the figure without the costs on a card; the figure with what is paid with no card) | all six seen by the pgTAP file; four of them were also tried on the checks of the page and of the conversation, and seen |

The model was scripted in these rounds: it asks for the tool and its reply is made of what the tool gave.

## Deviations

- **Two figures also for a month to come.** The prompt asks for them in the current month. A statement due next month may already be imported, and there too the function gives no figure of the two together, so the rule says it of any month that is not over.
- **When nothing more is foreseen** (every statement came), the rule asks only for what came.
- **What the tool gives moved** from `src/lib/ai/tools.ts` to `accountGiven` in `src/lib/account.ts`, with the same keys and one more: `npm test` cannot load the first file.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- The words of the real model with the new rule: there is no OpenAI key on the agent's machine. The acceptance script is the first time.
- That the function on the hosted project is the one of the appendix: the prompt says that the owner applied it, and it was not looked at.
- The figures against the owner's statements: no row of the owner's was read.

## Hosted database

Nothing applied, and nothing called. The SQL of the appendix was applied by the owner before the phase began, on 2026-12-25.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 37,250 (37,210 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 66 (29 SQL, 37 TypeScript), unchanged.
- Files in `supabase/migrations`: 34 (33 before).
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. **A purchase of a bank given up that has no cycle is still foreseen.** Its rows leave the forecast when the card has a closing day from a statement. One launched by hand with that bank and no card, or whose statements never had a closing day, counts as a purchase with no known cycle: dated in the month before, it is in "Outras compras no cartão" while another statement is still to come (seen on invented rows). Should such a row be left out by its bank?
2. **Instalments still owed on a card given up are in no forecast**, as asked. The same happens to a card in use whose statements are not imported for more than three months: its instalments leave the forecast without a word on "Mês" until one is imported. Should the block say so?

## Follow-ups for the owner

The acceptance script:

1. In the conversation: "quanto vou pagar de fatura mês que vem?": one figure, as a forecast. If a statement due next month was already imported, two figures: what came and what is foreseen.
