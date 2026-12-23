# Phase 13 report

## Header

- Phase: 13 — An import keeps the invoice's total, and three small things
- Version: 2.24.0 (média)
- Date: 2026-12-23 (UTC)
- Pull requests: #531 an import keeps the invoice's total and closing day; #532 purchases of another trip, the reminder of today, the bar with large text; and the one that brought this file
- Commit on `main` after the merge of #532: `2e6d1bb7`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration file, as in the appendix | done | `supabase/migrations/20261223125543_phase13_invoice.sql` |
| 1. Both forms of the file; any other header refused, naming both | done | `parseStatement` in `src/lib/statement.ts` |
| 1. The two values checked, each fault with its line | done | the same; checked again when they come back from the browser (`isInvoice`) |
| 1. The check shows "fechou em …", "Total da fatura" and the line under it | done | `InvoiceTotal` in `src/app/financas/importar/import-flow.tsx` |
| 1. A file without the two columns: imported, with the notice | done | the same file |
| 1. The list of imports | done | `src/app/financas/importar/page.tsx` |
| 2. "De outra viagem, pelas datas" in the sheet | done | `src/app/nos/add-purchases.tsx`, `readPurchases` in `src/lib/trip-costs.ts` |
| 2. The answer about an appointment of today | done, with a stand-in for the model | `appointmentProblem` in `src/lib/ai/tools.ts`, `prompt.ts` |
| 2. The bar at 320 px with text at 200% | done | `src/components/nav.tsx` |
| Version and changelog | done | 2.24.0 in #531; its entry grew in #532 |
| Lint, types, `npm test`, build | done | clean; 148 pass (7 new) |
| pgTAP | done | 12 files, 438 pass (9 new, in `entry_import_test.sql`: four and six arguments, the two checks) |

The answer about today was not already right: the tool told the assistant to say only that the entry was saved.

## The fault to guard against

Production build against the local Supabase, one invented member, invented statements, trips and purchases, Chromium. Ten runs a row; banks, amounts and dates differ in each run.

| Row | What was done | Result |
| --- | --- | --- |
| 1 | Fifteen columns: the check shows the total, the closing day and the line under it (against a sum made by the script); the row of `statement_imports` has both values; the list shows the total | 10/10 |
| 2 | Thirteen columns: the notice, imported, both values empty, "sem o total da fatura" in the list | 10/10 |
| 3 | Fourteen columns (line 1), a total that changes at the last row (line 4), a negative total, a closing day after the due date, "1.234,56" (line 2): each refused with its line, no "Importar", nothing saved | 10/10, all five |
| 4 | The same statement chosen again: the warning of today, and its purchases under "Parece já lançado" | 10/10 |
| 5 | An import undone: its transactions, its plan and its row are gone | 10/10 |
| 6 | A purchase that trip A has by its dates, moved to B in the sheet (in half of the runs, in three instalments): B's total rises by it and A's falls by it, on both pages and in `trip_spend`; "Desfazer" puts both back. One given by hand to A is not listed | 10/10 |
| 7 | 320 px with text at 200%, on Hoje, Finanças, Casa and Nós: the five items on the screen, none over another, at least 44 px, each one answers where it is pressed, and each was pressed | 10/10 each |
| 8 | An appointment of today with no hour, told after 09:00: the entry, no reminder, "é hoje, então não criei lembrete"; one of tomorrow gets its reminder | 10/10 |

- Row 7 was also run at 320 px with normal text and at 360 and 390 px at 200%: 10/10 each. With the old size of the button the same check fails on the four pages at the three widths with text at 200%.
- Rows 1 to 5 were run again on the code of #532.
- Earlier runs failed by the way they were run: an old server left on a new build; the total of the page read before it was renewed (it follows the message by up to 0.2 s); the button of the conversation looked for by a name that changes with an unseen answer. pgTAP failed once on the rows these checks had left and passed on an empty database.

## Deviations

- **The line under the total** has a third part, "outras linhas", when a row of the file is neither launched, nor launched before, nor a credit (left unticked, or marked "skip"). Without it the line would not account for the whole file.
- **That line follows the ticks**: unticking a purchase moves it from what is launched to what stays out. A purchase in instalments counts by the instalment of this invoice.
- **The purchases of another trip are not filtered by "Antes desta viagem"**, only by the search: they are of the days of the other trip, so that choice would hide nearly all of them.
- **An empty total or closing day** in a file of fifteen columns is refused, not taken as absent.
- **Dates**: the check and the list write the month in full, as in the sentences of the prompt; before it was "6 de nov.".

## Verified, and where

- On the agent's machine: the table above; the check and the sheet looked at in 320 px at 100% and 200%.
- In CI: lint, type check, unit tests and build, green on #531 and #532. pgTAP is not in CI.
- On production, signed out: after #532: the deployment of `2e6d1bb7` succeeded; `/login` and the manifest 200; `/`, `/financas`, `/financas/importar`, `/nos` and `/api/conversa` 307 to `/login`; the files sent to the browser hold 2.24.0.

## Not verified

- **The real model.** That it calls `set_reminder` for an appointment of today and repeats the words of the tool rests on the prompt.
- **A CSV made by the updated skill.** The files were written by the script from the description in the prompt.
- That the hosted database has the migration as in the file: it was not read.
- Anything signed in on production; a real phone, Safari, Firefox, a real screen reader.

## Hosted database

Nothing applied by the agent. The SQL of the phase was applied by the owner before it.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 24,900.
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 28 (12 SQL, 16 TypeScript).
- Files in `supabase/migrations`: 16.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, besides the third part of the line under the total.

## Questions for the coordinator

- **The rows of the check of an import at 320 px with text at 200%**: the description is squeezed to one letter a line and a large amount goes past the edge. It was so before this phase and was left alone. Should it be corrected?

## Follow-ups for the owner

The acceptance script:

1. Make the CSV of one statement with the updated skill. In "Importar fatura", choose it: the check shows "Total da fatura" and "fechou em …", the same as on the paper.
2. Import it: the list of imports shows the bank, the due date and the total.
3. Choose a CSV made before the update: it warns that it has no total, and still imports. Undo that import.
4. In a trip, "Custos", "Adicionar compras": a purchase that another trip has by its dates is under "De outra viagem, pelas datas".
5. After 09:00, tell the conversation of an appointment of today without its hour: it is saved, and the answer says that there is no reminder because it is today.
