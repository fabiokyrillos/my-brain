# Phase 15 report

## Header

- Phase: 15 — Who paid an income, and several transactions changed at once
- Version: 2.26.0 (média)
- Date: 2026-12-23 (UTC)
- Pull requests: #540 who paid, and the repetition in one go; #541 several transactions changed at once; and the one that brought this file, with the figures at 320 px
- Commit on `main` after the merge of #541: `128c2415`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The migration file and its pgTAP test | done | `20261223160428_phase15_payer_bulk.sql`; the whole suite, 524 tests in 14 files, on a database made from nothing |
| 1. "de …" in the row, "De quem (opcional)" in the dialog and in the form, search by the name | done | `src/app/financas/transactions.tsx`, `edit-dialog.tsx`, `new-form.tsx` |
| 1. "De quem veio" under "Por categoria" | done | `src/app/financas/page.tsx`, `payers` in `src/lib/finance.ts` |
| 1. The payer in "Duplicar" and in the totals of the conversation | done | `readForCopy`; the group `counterparty` in `src/lib/ai/tools.ts` |
| 2. The repetition saved by `add_transaction_monthly`, and the last day of the month | done | `repetition` in `src/lib/finance.ts`, with `p_month_end` tested |
| 3. "Selecionar", "Escolher os N", the bar | done | `src/app/financas/selection.tsx`, `filters.ts` |
| 3. "Editar N lançamentos", "Conferir antes de mudar", the change, "Desfazer" | changed | `edit-many.tsx`, `many-actions.ts`, `src/lib/bulk.ts` (12 tests); see "Deviations" |
| 4. The "Diferença" tile at 320 px with text at 200% | done | `fitted` in `src/app/financas/page.tsx` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the three pull requests |
| Lint, types, `npm test`, build | done | clean; 171 unit tests |

## The fault to guard against

Production build against the local Supabase, two invented members and a third account that is not one, invented transactions, Chromium. Ten rounds; amounts, days and years differ in each. The sums are worked out by the check from what it inserted, not by the code of the app.

| What was done | Result |
| --- | --- |
| An income with a payer: the row, the dialog, changed, emptied, seen by the other member at the next load; no field on an expense | 10/10 |
| Search by the payer's name: the figure is the sum worked out apart | 10/10 |
| "De quem veio" over a year, five payers, one in three capitals, and none: one row each, in order, adding up to what was received; pressing one lists its incomes | 10/10 |
| "Duplicar" brings the payer of an income; nothing for an expense | 10/10 |
| Six months from 31 January and three from the last day of a 30-day month: the last day of each; "Desfazer" | 10/10 |
| The fourth of six made to fail by a trigger: none saved, the form as typed | 10/10 |
| The conversation (a scripted model, real tools): totals by payer are those of the database; "sem pagador informado" | 10/10 |
| A search with 37 over three pages: all listed, "Escolher os 37" chooses 37, the check's counts equal those worked out apart and add up to 37 | 10/10 |
| Category and description changed: exactly those 37, and no other row of the table, compared one by one; "Desfazer" puts each back, its bank too | 10/10 |
| Three by hand, one "por vir": the bar says 3 and their amount; only the three change | 10/10 |
| Meanwhile another edits the description of one: all 37 change. Another deletes one: "A seleção mudou…", none of the 36 changed, nothing chosen | 10/10 |
| Both kinds: no category, no payer. An instalment: no payment method, and the note. Incomes only: the payer offered; emptied, it leaves all of them | 10/10 |
| From the card to another method: the bank emptied, and brought back by "Desfazer" | 10/10 |
| 620 transactions: 500 listed with the sentence, 500 chosen and changed, the 120 others not | 10/10 |
| A day with 120: the calm line, no "Escolher os N", one by one still works | 10/10 |
| The search changed with 12 chosen: nothing chosen, no bar | 10/10 |
| The account that is not a member: the selection lists nothing; both functions, with real ids, change nothing | 10/10 |
| The whole selection with the keyboard alone, the focus never lost | 10/10 |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%, amounts of seven figures: the tiles, "Por categoria", "De quem veio", the list, the selection, its bar beside the conversation's button, and the two steps: nothing cut, over another, out of its card or in two lines | 10/10 |

- Runs that were not ten of ten, and why. The first run of the assistant's row lost an answer, because the check sent two messages to one conversation 7 ms apart as the same member. A run of the selection stopped at the fourth part because the check's own output was too large. Another gave 9/10 on the third account, because the check opened its page while the last one was still loading. One run moved rows that another check, run at the same time, was rewriting. The checks were corrected, or run apart, and all ten rounds repeated.
- Faults of the app that the checks found, corrected before the merge: the focus was lost after the change; a long payer cut the description in the table; the bar and "Mudar N lançamentos" passed the edge with large text; at 320 px with text at 200% the figures of the tiles, of "Por categoria", of "De quem veio" and of the list passed their edge or broke in two lines.
- The ten rounds of the first two pull requests were run before the last changes of size. After them: three rounds of who paid, four of the selection, and the ten of the sizes, all passed.
- "Copiar" of Phase 14 was checked again, ten rounds, all passed.

## Deviations

- **No answer from the server during the change** does not say "Nada foi alterado": the change may have been made. The sheet says that it could not reach the server and asks to look at the list first. When the database refuses, the words are those of the prompt.
- **How many transactions there are** moved from beside the heading of "Lançamentos" to the line above the list, where the prompt puts "Selecionar". The phone did not say it before.
- **Rows without a payment method** no longer end with "—" on the phone.
- **"Desfazer" of a change of many does not outlive a reload**: its data is only in the page, as the prompt allows.
- **More than 500 in a period where one day has more than 100**: the calm line shows, and "Escolher os 500" is not offered, since that day cannot be read whole.

## Verified, and where

- On the agent's machine: everything above. A list of 500 is 54 kB compressed; with the processor slowed four times, a press answers in about 35 ms, the first one and "Escolher os 500" in about half a second.
- In CI: lint, type check, unit tests and build, green on #540 and #541.
- On production: see the last pull request; nothing was opened signed in.

## Not verified

- Anything signed in on production, and that the SQL there is as in the file: the prompt says that the owner applied it. If it were not there, "De quem veio", the repetition and the change of many would answer with an error.
- A real phone, Safari, Firefox, a screen reader, the real model.
- Two people in two browsers at the same moment: the edit and the deletion by "another" were made in the database while the check was open.
- pgTAP was run on #540 and not again: no SQL changed after it.

## Hosted database

Nothing applied by the agent. `20261223160428` had been applied by the owner before the phase.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 26,600.
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 31 (14 SQL, 17 TypeScript).
- Files in `supabase/migrations`: 18.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- The check says how many leave the card and so lose its bank.
- `DoneLine` also shows what an action left when only the address of the same page changes.
- The large figures of a month and of a period, and the amounts of "Por categoria", also keep to one line with large text.

## Questions for the coordinator

- **A repeated id**: `transactions_bulk_set` refuses a list with the same id twice only when `p_expected` is the length of that list. The app never sends one twice. Worth closing the next time that function changes?
- **"Desfazer" overwrites**: it puts the five fields back as they were, so what the other person edits in those rows between the change and "Desfazer" is lost. Is that right?
- **Pressing a payer is a search**, so it can also list an income whose description, or whose longer payer's name, holds that name. Is a filter of its own wanted?
- **The assistant's note** under an answer by payer still says that it searched the descriptions, since no other change to the tools was allowed. Correct it?

## Follow-ups for the owner

The acceptance script:

1. In Finanças, choose the whole year: "De quem veio" is under "Por categoria". Press one payer: its incomes are listed.
2. Open an income, change "De quem (opcional)" and save: the row says "de …".
3. Search a merchant written in several ways, "Selecionar", "Escolher os N", "Editar os N"; tick "Categoria" and "Descrição", "Conferir", "Mudar N lançamentos". Then "Desfazer".
4. Filter "Receitas", "Selecionar", choose the incomes of one payer that have no "de …", "Editar", and tick "De quem".
5. Launch an income on the last day of a month, with "Repetir todo mês até" three months ahead: each is on the last day of its month.
