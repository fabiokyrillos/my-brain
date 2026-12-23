# Phase 12 report

## Header

- Phase: 12 — What a trip cost, members only, and a reminder without the question
- Version: 2.23.0 (média)
- Date: 2026-12-23 (UTC)
- Pull requests: #527 only the accounts of the house read what is ours; #528 what a trip cost; #529 a dated appointment gets its reminder without a question; and the one that brought this file
- Commit on `main` after the merge of #529: `adcffcdc`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration file, as in the appendix | done | `supabase/migrations/20261223114910_phase12_trips_access.sql` |
| Anything that counted on the old rule | done: nothing in the app did | one line of `attachments_test.sql` made stricter; row 8 below |
| 1. "Custos": the figure, the bar, the purchases, the "x" | done | `src/app/nos/costs.tsx`, `src/lib/trip-costs.ts` |
| 1. "Adicionar compras" and its sheet | done | `src/app/nos/add-purchases.tsx`, `cost-actions.ts` |
| 1. The row of "Visão geral" | done | `Overview` in `src/app/nos/trips.tsx` |
| 1. The tool of the conversation, and the line of the prompt | done | `trip_costs` in `src/lib/ai/trip-tools.ts`, `prompt.ts` |
| 1. `CLAUDE.md`: the two functions | done | 79 lines |
| 2. A dated appointment gets its reminder at once | done, with a stand-in for the model | `set_reminder` in `src/lib/ai/tools.ts`, `prompt.ts` |
| 3. "Conta e mais" at 320 px with text at 200% | done, every title | `Go` in `src/app/mais/page.tsx` |
| 3. The file that outlives its record | nothing built, as asked | one line in `DECISIONS.md` |
| Version and changelog | done | 2.23.0 in #527; its entry grew with each pull request |
| Lint, types, `npm test`, build | done | clean; 141 pass |
| pgTAP | done | 12 files, 429 pass; new: `members_test.sql` (45), `trip_costs_test.sql` (38) |

## The fault to guard against

Production build against the local Supabase, two invented members and an account that is not one, invented trips and purchases, Chromium, a stand-in for the model. Ten runs a row; in rows 1 to 7 the amounts differ in each run. Rows 1 to 7 and 10 were run again on the code of #529.

| Row | What was done | Result |
| --- | --- | --- |
| 1 | Purchases by the dates, by hand, single and in instalments: "Custos", "Visão geral" and the answer of `/api/conversa` say the same amount, equal to a sum made by the script from what it had written | 10/10 |
| 2 | Three chosen in the sheet, one in ten instalments: count and total rise by them, the ten rows are of the trip; after "Desfazer" every transaction is as it was | 10/10 |
| 3 | "Tirar da viagem" on one given by hand, and its "Desfazer", which gives the focus back to the "x" | 10/10 |
| 4 | A purchase on the day two trips share, given by hand to the second: of that one only. One given in the sheet, then the days of another trip put over it: it stays | 10/10 |
| 5 | The dates moved in "Editar parada": what was there by its date follows them, what was given by hand stays | 10/10 |
| 6 | The trip deleted in the app: its purchases are of no trip, and Finanças reads word for word as before | 10/10 |
| 7 | The same two purchases added from two browsers at once: no error, none twice, both pages right | 10/10 |
| 8 | An account that is not a member: 21 pages open and show nothing of the house; reads of `/api/conversa` find nothing; its messages are refused and none is stored. A member, on the same pages, sees the rows | 10/10 |
| 9 | A dated appointment, with its hour and two in one message without: entries and reminders tied to them, one "Desfazer" for each, no card; an implied date gives the card. The same through the WhatsApp door | 10/10 |
| 10 | 320 px at 100% and 200%, 390 px at 200%: "Custos", the sheet, "Visão geral", "Conta e mais" | 10/10 each |

- **Row 4, first half**: the purchase was given to the second trip by `set_purchase_trip` and not in the app, which has no way to do it (see Questions).
- **Row 9** also has the stand-in break the rule: an appointment of yesterday and something to pay get no reminder, as the server refuses them.
- **Row 10 found faults, put right in #528**: at 200% an "x" was off the screen and the foot of the sheet was out of view. The first run of it had passed without testing large text (the browser it used ignores the font setting); the numbers above are of a browser that follows it.
- Other runs failed by the script itself (it took the conversation's dialog for the sheet, or sent before the panel had loaded); the numbers are of whole runs after it was put right. pgTAP also failed once, on the invented rows left by these checks, and passed on an empty database.

## Deviations

- **The amount of one instalment** ("10x de R$ …") comes from `installment_overview`: neither of the two functions returns it, and a division would not be exact.
- **"Parcelas a vencer"** is the total less what has come due, in cents, in code with a test. No function returns it.
- **With nothing to come due**, "já venceram" stays under the total, repeating it: only the bar and the second amount go, as written.
- **A trip with no dates** has no segments in its sheet: only "Todas" would work.
- **At 200% on a small screen** the foot of the sheet has no "Cancelar", so that the list has room; "Fechar" stays at the top.
- **A long description** is cut with "…" in one line from 360 px up at the normal text size.
- **A purchase given by hand whose day is also in the trip** stays there after the "x", now "pelas datas"; the line at the foot says so.

## Verified, and where

- On the agent's machine: the table above; the sheet with the keyboard; the browser's "back" after adding shows the new total.
- In CI: lint, type check, unit tests and build, green on #527, #528 and #529. pgTAP is not in CI.
- On production, signed out, after #529: the deployment of `adcffcdc` succeeded; `/login` and the manifest 200; `/`, `/nos`, "Custos", `/mais` and `/api/conversa` 307 to `/login`; the files sent to the browser hold 2.23.0.

## Not verified

- **The real model.** Whether it takes "reunião da escola na sexta" for an appointment and "renovar o seguro em março" for an implied date rests on the prompt, and was seen only with a stand-in that follows the rule. Steps 5 and 6 of the acceptance script are the first real test.
- That the hosted database has the migration as in the file: it was not read.
- Anything signed in on production; a real phone, Safari, Firefox, a real screen reader, a real WhatsApp message.

## Hosted database

Nothing applied by the agent. The SQL of the phase was applied by the owner before it.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 24,715.
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 28 (12 SQL, 16 TypeScript).
- Files in `supabase/migrations`: 15.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- The server's refusals for an appointment: without its entry, already past, something to pay, or a second reminder for one entry.
- "Excluir viagem" says that the purchases stay in Finanças.
- "Ver todas" in the sheet when the period is empty.

## Questions for the coordinator

- **A purchase there by its dates and wrong** can be moved to another trip only by the function: the sheet lists purchases of no trip. Should it also show those that another trip has by its dates?
- **An appointment of today without an hour**, told after 09:00, gets no reminder, as 09:00 has passed. Is that right?
- **The bar of the phone at 320 px with text at 200%**: the button of the conversation covers part of "Casa". It was so before this phase and was left alone.

## Follow-ups for the owner

The acceptance script, on the phone:

1. Open a past trip, "Custos": the purchases of those days are there, with "pelas datas".
2. "Adicionar compras": choose the tickets and the hotel, "Adicionar à viagem"; the total rises, and the instalments show.
3. Press the "x" of one, then "Desfazer".
4. "Visão geral" shows the same total, and so does the conversation: "quanto custou a viagem a …?".
5. Write an appointment with its day and hour: the record and the reminder are saved, each with "Desfazer", and nothing asks.
6. Write something that only implies a date: the card still asks.
