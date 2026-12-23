# Phase 17 report

## Header

- Phase: 17 — Finanças reorganised in four tabs
- Version: 3.0.0 (grande)
- Date: 2026-12-23 (UTC)
- Pull requests: #546 the four tabs, "Lançamentos" with the list, the fonts and the version; #547 "Mês a mês", "Agrupado" and the end of "Explorar"; and the one that brought this file, with the links from outside and the corrections of size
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
@LOST@

## The fault to guard against

Production build made with the network closed, against the local Supabase: two invented members and a third account that is not one, invented transactions, Chromium. Ten rounds; amounts, shops and months differ in each. The sums are worked out by the check from what it inserted, not by the code of the app; "as before" is the build of `main` before this phase (`79d415e5`) on the same data.

| What was done | Result |
| --- | --- |
@FAULT@

@RUNS@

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
- In CI: lint, type check, unit tests and build, green on #546 and #547 before each merge, made by the script that refuses otherwise.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data.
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
- Amounts of seven figures no longer pass the edge of "Análise" and "Futuro" with large text; before this phase they did.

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
