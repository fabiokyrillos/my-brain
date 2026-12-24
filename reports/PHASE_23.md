# Phase 23 report

## Header

- Phase: 23 — The list in the order the person chooses
- Version: 3.6.0 (média)
- Date: 2026-12-24 (UTC)
- Pull requests: #562 the version, the two migrations with their tests, the sentences about miles; #563 "Ordem" with its pages, and the selection; the third one, with this file, the conversation
- Commits on `main` after the merges: #562 `e888a12`, #563 `ebfbafc`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| "Data" and "Valor" are the heads that sort, on a computer; the others as they were | done | `src/components/sort-head.tsx`, `headOf` in `src/lib/money-views.ts` |
| "Ordem" on a phone, live, with the same address | done | `src/app/financas/lancamentos/list.tsx` |
| Neither with fewer than two rows; the heads sort in the selection too | done | the same, `src/app/financas/selection.tsx` |
| Pages of forty with "Anteriores" and "Próximos"; "Mais recentes" by day, as before | done | `foot.tsx`; `readPage`, `pagesOf`, `footWords` in `src/lib/money-views.ts` |
| The order in the address, kept by the views, the tab, the filters and "Limpar filtros"; a change goes to the first page | done | `page.tsx`, `months.tsx`, `groups.tsx`, `src/lib/tab-memory.ts` |
| "Selecionar" in the order chosen; with more than can be chosen at once, as it was | done | `choosingOrder`; `allRows` in `src/lib/finance.ts` |
| The conversation: `order` in `finance_list`, the line in the prompt, the link in that order | done | `src/lib/ai/tools.ts`, `prompt.ts`; `chipOf` in `src/lib/money-views.ts` |
| Miles and points: the sentences in "Custos" and in "Subcategorias"; "Adicionar compras" offers them | done | `src/app/nos/costs.tsx`, `src/app/mais/subcategorias/page.tsx` |
| The two migrations, as given | done | `20261224014013_trip_points_not_by_dates.sql`, `20261224014920_phase23_list_order.sql` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 267 unit tests, 10 of them new; 797 pgTAP tests in 20 files, 90 of them new |

## The fault to guard against

Production build against the local Supabase: two invented members and a third account that is not one, invented transactions (about 3,100, a year for each round), Chromium. Ten rounds, each with amounts, days and filters of its own, half at 390 px and half at 1280 px. What is right is worked out by the check, from the raw rows. "As before" is beside a build of the commit before the phase, on the same database. The model that talks is scripted; its tools are the real ones.

| What was done | Result |
| --- | --- |
| 1. Each of the four orders walked through every page by the links of the foot: every row once, in order; forty to a page. Eleven transactions of one amount, one day and one statement stand across the edge of a page | 10/10 |
| 2. The same with a search, a category and its subcategory, one kind, a payer, a period of a year, incomes and expenses together | 10/10 |
| 3. "Anteriores" back to the first page, the same pages; a reload on the third; a page beyond the last is the last; a negative page, zero or a text is the first; a text for an order is "Mais recentes"; no error in the browser or from the server | 10/10 |
| 4. On the third page, the order, a filter, the search and the period changed, one at a time: the first page, the order kept (or the new one) | 10/10 |
| 5. To "Mês a mês" and "Agrupado" and back, to "Futuro" and back by the tab, "Limpar filtros": the order kept; another session of the browser: "Mais recentes" | 10/10 |
| 6. "Mais recentes" beside the app of before: the same rows, in the same pages by day, with the same two links | 10/10 |
| 7. On the second page of "Maior valor", a row made smaller, and one deleted: the page stays, with what the database now puts there; no other row of the table changed | 10/10 |
| 8. "Selecionar" under each order: the rows in that order; "Escolher os N", changed, "Desfazer": exactly those rows, and then the whole table as it was. With more than 500: the newest ones and the sentence, as before | 10/10 |
| 9. One row, and none, at both widths: no "Ordem", plain heads | 10/10 |
| 10. The figures above the list, "Mês a mês", "Agrupado", the fold of what is to come, the dialog of a transaction with its subcategory, the selection with its first step, "Mês", "Futuro", "Análise", "Lançar": the words, the links and the fields as before | 10/10 |
| 11. The conversation: the five largest and the five smallest expenses of a month are those of the database, in order, with a filter too; its link opens "Lançamentos" in that order. With no order, and for a total, as before | 10/10 |
| 12. A trip whose dates hold three purchases, one of miles (other capitals in half the rounds, one instalment of six in two): not in the trip, "Custo da viagem" and "Com o quê" are the sums without it; offered by "Adicionar compras"; added by hand it is in, and marked so; taken out it is out; the two sentences are there; renamed, it enters by its dates | 10/10 |
| 13. The account that is not a member, with an order in the address too, and a page, and the selection: nothing seen | 10/10 |
| 14. At 1280 px no select; "Valor" and "Data" pressed once and twice: the four orders, each with its arrow, its name and `aria-sort`, the other head without. The window made narrow: "Ordem" with the same choice; changed there and made wide: the head of that order. At 390 px no head | 10/10 |
| 15. The keyboard alone, at both widths in every round: the order changed by the heads and by the select, the focus staying there; the pages walked; a row opened and left; each order and each page announced | 10/10 |
| 16. 320, 390 and 1280 px, and 320 and 390 px with text at 200%, amounts of seven figures, descriptions of 60 characters (words, and one word), five states of the list | nothing cut, over another or out of its card, no amount in two lines; measured once for each size, as it does not vary |

What the size check still names, and was left as it is: on a computer the table ends a long description with "…", as before (its dialog has it whole); with text at 200% the line of the day touches that of its month in the measure, as before, and not in the picture. The measure was proved against four faults planted on purpose. Sizes and keyboard asked for no change.

The ten rounds ran twice: on the builds of the pull requests, and again, with other data, on the last one, which is what the table says.

Checks that failed for a reason of their own, corrected and run again for all ten rounds: in one round the invented statement did not reach the edge of a page; the comparison with the app of before read what is written for a browser without JavaScript, and the fields of "Ordem" itself; and that of the trips met the hidden copy that the browser holds for an instant while a page streams in.

## Deviations

- **All the rows of a filter are gathered by offset**, in "Selecionar" and wherever the app needs every row: one function in the place of two that went back day by day. A day with more than a hundred transactions no longer stops the selection.
- **With more than can be chosen at once there is no control of order in the selection.** It shows the newest 500 and the sentence that was there, and an order of that part would say what is not so. The address keeps the order.
- **Another order in "Selecionar" keeps what is chosen.** Another period, search or filter lets go of it, as before.
- **A list in an order of its own gives the conversation's answer a link even with no total asked for.** Before, only totals gave one; with no order, or the newest, it is still so.
- **The page and the order are announced**, and when the link pressed at the foot is gone the focus passes to the other one.
- **The line in "Subcategorias" stands under that name in any category of expense**, and not in one of income, which is never of a trip.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, green on #562 and #563 before their merges.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data. That the two migrations are on the hosted project is what the phase says; it was not looked at.
- The real model: it was scripted, so what is checked is the tool and what is done with its answer, not whether the model chooses the right order for a question.
- A real phone, Safari, Firefox, a screen reader: what is announced was read from the page in Chromium.
- In the three orders by offset, a row launched by the other member while someone walks the pages may move a row from one page to the next. From the newest the pages are of whole days, which it cannot move.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 30,800 (30,600 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 45 (20 SQL, 25 TypeScript); two SQL files are new.
- Files in `supabase/migrations`: 23, two of them new.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says.

## Questions for the coordinator

None.

## Follow-ups for the owner

The acceptance script:

1. On the computer, "Lançamentos", "Lista": press "Valor", then again; then "Data". On the phone, choose "Maior valor" in "Ordem". "Próximos" and back.
2. Filter a category: the order stays. "Futuro" and back: the same.
3. Ask the conversation for the five largest expenses of the month.
4. Open a trip, "Custos": a purchase of miles is not there unless you added it.
