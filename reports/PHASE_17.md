# Phase 17 report

## Header

- Phase: 17 — Finanças reorganised in four tabs
- Version: 3.0.0 (grande)
- Date: 2026-12-23 (UTC)
- Pull requests: #546 the four tabs, "Lançamentos" with the list, the fonts and the version; #547 "Mês a mês", "Agrupado" and the end of "Explorar"; #548 the links from outside, large text, and this file
- Commit on `main` after the merge of #547: `b85d75c3`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. Four tabs, each a route; the strip on the four, not during a selection; the month goes along | done | `src/app/financas/money-page.tsx`, `views.tsx`, `src/lib/money-views.ts` |
| 2. "Mês": no filter, no list, no chart; each row opens "Lançamentos" | done | `src/app/financas/page.tsx`; the build asks `finance_list` nothing there |
| 3. "Lançamentos": search, chips, notice, figures, three views | done | `src/app/financas/lancamentos/` (`page.tsx`, `list.tsx`, `months.tsx`, `groups.tsx`, `chosen.tsx`) |
| 4. "Futuro": the two old tabs in one | done | `src/app/financas/futuro/` |
| 5. "Análise" as the fourth tab, without the instalments block; "Onde mudou" and its months lead on | done | `src/app/financas/analise/page.tsx` |
| 6. "Explorar" gone, old addresses redirected | done | `movedTo` in `src/lib/money-views.ts`, used by `src/proxy.ts`, with its test |
| 6. Links of the conversation and of a record | done | `monthHref`, `src/lib/ai/tools.ts`, `src/lib/conversation.ts`, `src/app/registros/record.tsx` |
| 6. The two fonts as files, with their licence | done | `src/app/fonts/`, 115 kB in four files; a browser loads the two latin ones, 78 kB |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines, the rule in "Do not build") | done | in the three pull requests |
| Lint, types, `npm test`, build, pgTAP | done | clean; 193 unit tests; 570 pgTAP tests in 15 files on a database made from nothing |

## Nothing is lost

Each row done on a phone (390 px) from opening Finanças, by pressing only. "Presses" are those of the check; typing is not counted.

| What he asked for | Where it is | Presses | Result |
| --- | --- | --- | --- |
| The month at a glance, against last month and last year | "Mês" | 2 | 10/10: two months back, with both comparisons |
| Spending by category; income by payer | "Mês"; each row opens "Lançamentos" | 1 | 10/10: the figure there is the amount of the row |
| The list, a transaction edited by pressing it | "Lançamentos", "Lista" | 2 | 10/10: the dialog opens |
| The search as he types, and its total, impossible to miss | "Lançamentos", above the views, always | 2 | 10/10: the sum worked out apart |
| The filters | "Lançamentos", "Filtrar" | not counted | see "His example" in the next table |
| Many changed at once, with the check and "Desfazer" | "Lançamentos", "Lista", "Selecionar" | 4 | 10/10: to the check; the change and the undo are in the next table |
| One payer, description, category or search month by month, with the month that is missing | "Lançamentos", "Mês a mês" | 2 | 10/10: a payer, twelve columns |
| What a total is made of, by description, category or payer | "Lançamentos", "Agrupado" | 2 | 10/10: a category, by description |
| A description alone, exact | a row of "Agrupado", then its chip | 3 | 10/10: its address has the exact description |
| "Duplicar" | the dialog of the transaction | 3 | 10/10: the form comes with who paid |
| "Repetir todo mês até" | "Lançar" | 1 | 10/10: the field is there |
| Who paid, shown, edited, searched | in the transaction, its form and the search | not counted | see the next table |
| The months ahead | "Futuro"; a column opens its month in "Mês" | 3 | 10/10: the month pressed |
| The instalments in three orders | "Futuro" | 2 | 10/10: another order |
| The recurring costs, with "Lançar agora" | "Futuro" | 1 | 10/10: the block and its ways |
| A year against another, where it changed, the forecast | "Análise" | 2 | 10/10: a row of "Onde mudou" opens that category, that year, in "Mês a mês" |
| "Lançar" | the strip of the four tabs | 1 | 10/10: the form |
| "Importar fatura" | the strip of the four tabs; "Conta e mais" | 1 | 10/10: the page |
| "Registros completos até", with "Mudar" | the notice in "Mês" and "Lançamentos"; "Conta e mais" | 1 | 10/10: the dialog |
| The conversation's answers and their links | unchanged, leading to the new places | - | see the next table |

## The fault to guard against

Production build made with the network closed, against the local Supabase: two invented members and a third account that is not one, invented transactions, Chromium. Ten rounds; amounts, shops and months differ in each. The sums are worked out by the check from what it inserted, not by the code of the app; "as before" is the build of `main` before this phase (`79d415e5`) on the same data.

| What was done | Result |
| --- | --- |
| "Mês": totals, comparisons, "Por categoria" and "De quem veio" as before, in five months of each round; `finance_list` never asked for | 10/10 |
| Every category and payer pressed in "Mês", "Sem pagador" too: its chips, and the figure is the amount of the row | 10/10 |
| "Lançamentos" with no filter: two figures. "Mês a mês" from one month: the twelve that end with it, two series, each column the sums worked out apart | 10/10 |
| His example, from the first screen: "Receitas", a payer, "Agrupado", a description, "Mês a mês" with its month marked and named; the payer's chip taken away leaves the description, of every payer. 10 presses in all | 10/10 |
| The quiet line: absent with no filter and for a thing in 3 of 12 months, "ainda" for the current month, nothing before the first month with something | 10/10 |
| "Agrupado" with no kind: two blocks; a row pressed adds its kind and its filter; the groupings shrink, and the last press lands on "Lista" | 10/10 |
| "Ver … na lista", "Selecionar", "Escolher os N", a change, "Desfazer": exactly those rows, every other row compared before and after | 10/10 |
| The selection: the bank emptied and put back, both kinds, an instalment, incomes with the payer emptied, three by hand with one "por vir", another member's edit and deletion meanwhile, another search, a day with 120 | 10/10 |
| 620 transactions: the figure and the months of the 620, 500 to choose, the 120 others untouched. 30 months: 24 columns, 30 rows | 10/10 |
| Exact filters: a payer whose name is inside others', in the figure, the list and the selection | 10/10 |
| The copy (every field, a month later; none on an instalment; one of a statement outlives "Desfazer importação"), and six months of repetition: the last day of each, undone, and none saved when the fourth fails | 10/10 |
| Who paid: edited, emptied, found by the other member's search and in "De quem veio" | 10/10 |
| "Registros completos" moved by one member: seen by the other in "Mês", "Análise" and the assistant; undone; two members at once | 10/10 |
| "Futuro": the three blocks as before. "Análise": the figures as before, without the instalments block | 10/10 |
| Fifteen addresses, those of before and those that stay, each where it should be, with its filters | 10/10 |
| The conversation (a scripted model, the real tools), nine kinds of question; a record; "Conta e mais" | 10/10 |
| After "Lançar", an import and its undo: the place it lands, the line at the foot, the table of before | 10/10 |
| The account that is not a member: four tabs empty, nothing of the members in the page | 10/10 |
| The four tabs, and the whole selection, with the keyboard alone, the focus never lost | 10/10 |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%, amounts of seven figures and a payer of 60 characters, fifteen states of the four tabs: nothing cut, over another, out of its card or in two lines | 10/10 |
| A build with the network closed to everything (only the machine's own loopback) | passed |

- One correction came after the ten rounds had been run: that of the focus after a change of many, only in `selection.tsx`. After it, the selection and the keyboard were run again ten times, the writing three, the sizes and the links two. The others were not run again.
- Runs that were not ten of ten, and why. The check of "Nothing is lost" failed at first in up to nine of ten rounds of a row, because it read the page before it had come: Playwright's "networkidle" answers at once after the first load. It now follows the requests themselves. The first runs of the others stopped on selectors and words of the checks.
- Faults of the app that the checks found, corrected before the merge: with text at 200%, amounts passed the edge of "Análise" and broke in two lines in "Futuro"; the amount over the last column of a chart of 24 passed its card; a tab pressed with the keyboard lost the focus; a request for the page's own address stayed open; the focus was lost when a change of many left the list with nothing. The first and the last were already there before this phase.

## Deviations

- **In "Agrupado", incomes are offered by "De quem", then "Descrição", then "Categoria"**, and not in the order of the segments in the prompt: so his example (a payer, then "Agrupado", then a description) needs no press more. With nothing left to group by, the segment "Agrupado" is not offered.
- **The words of the search stand above the field**, not inside it: at 390 px they were cut.
- **What was left in each month** is said only with no filter: of a search it would be one figure less another that has nothing to do with it.
- **The twelve months stay** when going from "Mês a mês" back to "Lista": the chip and the figure above do not change with the view. Their chip is written as any range, "01/11/2025 a 31/10/2026", or "2026" when they are a calendar year.
- **"Sem pagador" is the last row** of "De quem", as in "De quem veio", whatever its amount.
- **What ends in an ellipsis**, as before: a long payer or description in the table of a computer, and the words of a select longer than it.
- **Lost by the new order**: the tile "Ainda por vir neste período" for more than a month. "Mês" says it of its month; "Mês a mês" draws the months ahead one by one.
- "Previsão" does not speak of the instalments, so it has no link to "Futuro".

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, green on #546, #547 and the code of #548 before each merge, made by the script that refuses otherwise.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data.
- Two quick presses on the arrow of the month: the second one, before the month has changed on the screen, leads to the same month as the first, as with any link. It was left so.
- A real phone, Safari, Firefox, a screen reader, the real model.
- The ten rounds were run on the final build only; #546 and #547 were merged after one to four rounds of what each had changed.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 27,500 (27,300 after Phase 16).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 33 (15 SQL, 18 TypeScript).
- Files in `supabase/migrations`: 19, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- A tab that is a page keeps the focus of the keyboard when it is pressed, as the tabs of before did.
- The tab and the segment in use are not fetched ahead: the browser kept that request open.
- Amounts of seven figures no longer pass the edge of "Análise" with large text; in the build of before they did.
- The focus goes to the heading of the list when a change of many leaves it with nothing; in the build of before it was lost.

## Questions for the coordinator

None.

## Follow-ups for the owner

The acceptance script:

1. Open Finanças: "Mês" shows how the month is going. Press a category: "Lançamentos" opens with it.
2. In "Lançamentos", search a shop: the total is at the top. "Mês a mês" shows the months in columns, "Agrupado" what the total is made of.
3. "Filtrar", "Receitas" and one payer; in "Agrupado", press one description; then "Mês a mês": a month with nothing has its mark and is named under the chart.
4. Back in "Lista": "Selecionar", "Escolher os N", "Editar os N", as before.
5. "Futuro": the months ahead, the purchases in instalments, what comes every month. "Análise": a year against another.
6. "Lançar" from any tab: the new transaction appears in "Lançamentos".
