# Phase 14 report

## Header

- Phase: 14 — Copy a transaction, the total of a search, "complete until" set by the owner, and Parcelamentos
- Version: 2.25.0 (média)
- Date: 2026-12-23 (UTC)
- Pull requests: #536 until when the records are complete; #537 the copy and the repetition; #538 the total of a search and Parcelamentos; and the one that brought this file
- Commit on `main` after the merge of #538: `1bd8bfb2`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. "Duplicar" in the dialog of a transaction; not for an instalment | done | `Foot` in `src/components/edit-dialog.tsx`; `readForCopy` in `src/lib/finance.ts` |
| 1. "Novo lançamento" filled with the copy, a month later, with the calm line | done | `src/app/financas/novo/page.tsx`, `monthsAfter` |
| 1. "Repetir todo mês até", for every new transaction not in instalments | done | `new-form.tsx`, `repeatDays` |
| 1. All or none | changed | `addOnDays`; see the first deviation |
| 1. The line at the foot of Finanças, and "Desfazer" | done | `sayOn` in `src/components/done-line.tsx`, `removeLaunched` |
| 2. The migration, its pgTAP test, and the month read from the database | done | `20261223143740_phase14_complete_until.sql`, `finance_settings_test.sql` (20 tests), `readCompleteUntil` |
| 2. "Mudar" in the notice and in "Conta e mais", with "Desfazer" | done | `src/app/financas/complete-until.tsx`, `moveCompleteUntil` |
| 3. The total of a filtered list as a figure | done | `Figures` in `src/app/financas/page.tsx` |
| 4. The months ahead as columns, the whole above, every month in the table | done | `monthsAhead`, `ColumnChart` with one series |
| 4. Three orders, kept in the address | done | `orderPlans`, `ordem=` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the three pull requests |
| Lint, types, `npm test`, build, pgTAP | done | clean; 158 unit tests; 458 pgTAP tests in 13 files |

## The fault to guard against

Production build against the local Supabase, two invented members, invented transactions, Chromium. Ten rounds; amounts, days and years differ in each. The sums are worked out by the check from what it inserted, not by the code of the app.

| Row | What was done | Result |
| --- | --- | --- |
| 1 | An expense on the card of 31 January and an income of 31 March copied: every field, the last day of the shorter month (leap years too), the line; launched, in that month's list, the original the same in the database; no "De quem", import, statement's text, trip or record | 10/10 |
| 2 | A copy repeated until six months ahead: six on the right days, each month's total one amount higher; "Desfazer" leaves those years exactly as they were | 10/10 |
| 3 | The fourth made to fail by a trigger of the local database: none saved, and every field of the form as typed, the month of the repetition too | 10/10 |
| 4 | No "Duplicar" on an instalment; one of a statement copied without its import, and still there after "Desfazer importação" | 10/10 |
| 5 | "Complete until" moved by one member: seen by the other at the next load, on the notice, the comparison, Análise and the assistant (a scripted model, real tools); "Desfazer" puts it back | 10/10 |
| 6 | Two members saving different months at once: one stands, one row, no error | 10/10 |
| 7 | A description over a year, a month and six months: the figure and the count, with the rows counted through every page; two figures when it holds both kinds; nothing found, no figure | 10/10 |
| 8 | Plans ending in 3, 14 and 30 months, among others: twelve columns to scale, each month's sum and count; the whole past the twelfth; the table with every month; a press and the keyboard choose | 10/10 |
| 9 | The three orders with two equal instalments and two equal amounts to pay: the same at every load, kept across "Ver encerradas" and "back" | 10/10 |
| 10 | The dialogs, the copy's form, the line at the foot, the figure, the chart and the segments at 320, 390 and 1280 px, and at 320 and 390 px with text at 200%: nothing cut, over another or out of its card | 10/10 |

- Runs that were not ten of ten, and why. Row 2 first gave 8/10 because the check expected day 31 from a copy that opens on day 30 (see "Deviations"). Row 4 gave 9/10 because a row of the run before had been left in the test database. Row 5 gave 6/10 on one line when it ran at the same time as the check of row 4, whose imports it saw. The checks were corrected, or run apart, and all ten rounds repeated. No fault of the app was behind them.
- Row 10 found faults that were corrected: the amount, the selects, "Duplicar" and the line at the foot with large text; the names of the months in the chart; the amounts in the card under it.
- Two quick presses on "Lançar" launch once (10/10).

## Deviations

- **All or none is not one database transaction.** `add_transaction` saves one, and no other SQL was allowed. The months are saved one by one; when one is refused, those before it are deleted. If the deleting fails too, the form names the days that stayed. If the server stops halfway, some could stay with no word said.
- **"Duplicar" is not shown for a refund** (an amount below zero): the form and `add_transaction` launch only amounts above zero.
- **A repetition keeps the day of the form's date**, as the prompt says: the copy of 31 May opens on 30 June, and repeats on 30 July, not 31.
- **"Lançado: …" with "Desfazer" comes after every new transaction**, not only a copy; for a purchase in instalments it deletes the whole purchase.
- **"com esta busca"** when only the description is searched, "com estes filtros" otherwise; "até hoje" is added when the period has something of the search still to come.
- **"em 7 parcelas"** says apart what is not an instalment ("em 4 parcelas e 1 outro lançamento"), since a repetition makes it common.
- **"Termina antes" with "Ver encerradas"**: the open ones first, then the finished, the last to end first. Before, that list was from the latest to the soonest end.
- **The changelog** says a little more than the text given.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, green on #536, #537 and #538.
- On production, signed out: after #538 the deployment of `1bd8bfb2` succeeded; `/login` and the manifest 200; `/`, `/financas`, `/financas?ver=parcelas`, `/financas/novo` and `/mais` 307 to `/login`; the files sent to the browser hold 2.25.0.

## Not verified

- Anything signed in on production, and that the migration there is as in the file: the prompt says that the owner applied it. If the row could not be read, the app would go on with June of 2026 and "Mudar" would answer with an error.
- A real phone, Safari, Firefox, a real screen reader; the real model answering about a month now complete.
- pgTAP was run on #536 and not again: no SQL changed after it.

## Hosted database

Nothing applied by the agent. `20261223143740` had been applied by the owner before the phase.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 25,500.
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 29 (13 SQL, 16 TypeScript).
- Files in `supabase/migrations`: 17.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- Selects and dates stop growing at 5.5% of the width of the screen, in every form, so that large text is not cut.
- The line at the foot of any page puts "Desfazer" under its words when both do not fit, and shows three lines at most.

## Questions for the coordinator

- **All or none**: is a function in the database that saves the months of a repetition in one transaction worth a small migration?
- **"De quem"** of an income is not copied, since the prompt lists what is. For a salary repeated every month it would be useful: should it come too?
- **A salary paid on the last day**: should a repetition that starts on the last day of a month keep to the last day of each?
- **The "Diferença" tile** at 320 px with text at 200% passes its edge by 3 to 10 px with five figures or more. It was so before. Should it be corrected?

## Follow-ups for the owner

The acceptance script:

1. In Finanças, open a salary of last month and press "Duplicar": the form is filled, a month later. "Lançar".
2. Again, with "Repetir todo mês até" three months ahead: three transactions. "Desfazer" removes the three.
3. "Mudar" in the notice, choose the last month imported, "Salvar": the notice leaves the months before it, and the comparison shows figures.
4. In "Lançamentos", with the whole year chosen, search a description: its total is at the top of the list.
5. "Parcelamentos": the months ahead are columns, with the whole amount above them. Choose "Maior parcela" and "Mais a pagar".
