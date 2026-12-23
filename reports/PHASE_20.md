# Phase 20 report

## Header

- Phase: 20 — Subcategories, and tabs that remember their filters
- Version: 3.3.0 (média)
- Date: 2026-12-23 (UTC)
- Pull requests: #555 the subcategory of a transaction, "Subcategorias", the SQL file and the version; #556 many at once, the filter, "Agrupado", the trip and the conversation; the third one, with this file, the tabs that remember and "Limpar filtros"
- Commit on `main` after the merge of #556: `2a00b905`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The SQL of the appendix, as given | done | `supabase/migrations/20261223213639_phase20_subcategories.sql`, `supabase/tests/subcategories_test.sql` |
| 1. The field: form, dialog, repetition, instalments, copy | done | `src/components/chooser.tsx`, `src/app/financas/subcategory-field.tsx`, `src/lib/subcategories.ts` with its test |
| 1. Many at once, with the checking step and "Desfazer" | done | `src/app/financas/edit-many.tsx`, `many-actions.ts`, `src/lib/bulk.ts` with its test |
| 1. "Subcategorias" in "Conta e mais" | done | `src/app/mais/subcategorias/` |
| 1. The rows, the filter, its chip, "Agrupado", "Mês a mês" | done | `src/lib/money-views.ts` with its test, `src/app/financas/lancamentos/` |
| 1. A trip: "Com o quê" | done | `src/lib/trip-costs.ts`, `src/app/nos/costs.tsx` |
| 1. The conversation: filter and group | done | `src/lib/ai/tools.ts`, one line in `src/lib/ai/prompt.ts` |
| 2. Each tab opens as it was left | done | `src/lib/tab-memory.ts` with its test, `MoneyTabs` in `src/app/views.tsx` |
| 2. "Limpar filtros" | done | `src/app/financas/lancamentos/chosen.tsx` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the three |
| Lint, types, `npm test`, build, pgTAP | done | clean; 243 unit tests; 694 pgTAP tests in 17 files |

## The fault to guard against

Production build of the code of the third pull request, against the local Supabase: two invented members and a third account that is not one, invented transactions, Chromium. Ten rounds, each with categories of its own. Sums are worked out by the check from the raw rows, with nothing of the app's code.

| What was done | Result |
| --- | --- |
| New expense: the pills of the category by name, one chosen, saved, said by the row; a category with none: "Criar subcategoria"; one made from the field is in the pills at the next opening; in other capitals it is the existing one | 10/10 |
| The category changed, in the form and in the dialog: the choices follow, the old one is gone; saved with another category: none | 10/10 |
| A repetition of six months and a purchase in six instalments: six rows have it; "Desfazer" removes the repetition; "Duplicar" brings it | 10/10 |
| Launched while the subcategory could not be set (made to fail): launched, and said | 10/10 |
| Many: 37 of one category: the counts of the check, exactly the 37 changed and no other row of the database, "Desfazer" puts each back; emptied, it takes it away; one made in the sheet | 10/10 |
| Many: two categories: not offered, until "Categoria" is ticked and chosen, then of the new one; both saved together, and undone together | 10/10 |
| Many: the category alone: the card says how many subcategories leave, and they do | 10/10 |
| "Lançamentos": the select, its chip and figure, "Sem subcategoria"; "Agrupado" by subcategory first, each row and the sum equal, none last; from it to a description, to "Selecionar"; "Mês a mês" of one | 10/10 |
| A trip with purchases by its dates, by hand and in instalments: "Com o quê", each row and the sum equal; the subcategory of each purchase; none classified: no block | 10/10 |
| "Subcategorias": how many have each, renamed, a name that exists refused, deleted in two presses with its transactions kept, one added, one started; the other member sees it all at the next load | 10/10 |
| The conversation, the model scripted and the tools real: by subcategory, of one in any capitals, of what has none; a name that is not there brings the names and no figure; the link has the same filter | 10/10 |
| The statement import and its undo, as before; no imported row has a subcategory, not even when the same purchase of before has one | 10/10 |
| The copy and the repetition (Phase 14), the selection (Phase 15, 33 rows of checks), the figures and series of the three views, as before | 10/10 |
| Nothing remembered: "Lançamentos" takes the month of "Mês" | 10/10 |
| "Lançamentos" left with a category, a subcategory, a search, "Agrupado" and a year; to "Futuro" and back by the tab: all as left; the same by description | 10/10 |
| The order of "Futuro", the year of "Análise", the month of "Mês"; after a reload too | 10/10 |
| A row of "Mês" replaces what "Lançamentos" remembered; an address of before and one by hand open what they say | 10/10 |
| "Limpar filtros": all of them and the search go, the period stays; with only a search; on a slow connection, a letter just typed does not win over it | 10/10 |
| The selection is not there on the way back, the filters are | 10/10 |
| Another browser session starts clean; the other member's device is not touched; leaving the account forgets it | 10/10 |
| "Lançar agora" of a recurring cost: the field is there; "Lançamentos" opens on what was launched, not as remembered | 10/10 |
| Leaving, at 390 and 1280 px, the dialog and the sheet of many, with only the subcategory changed and with only a text: outside, Esc, "x" and "Cancelar" ask; "Descartar" saves nothing; untouched or put back, they close at once | 10/10 |
| The account that is not a member: no subcategory seen, nothing saved | 10/10 |
| With the keyboard alone: the field, "Subcategorias", the filter, its chip, a row of "Agrupado", "Limpar filtros", the tabs, and many at once with a new one written | 10/10 |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%, a subcategory of 40 characters (words, and one word) and amounts of seven figures: the field, the row, the chips with "Limpar filtros", "Com o quê", "Subcategorias" | nothing cut, over another, out of its card, no amount in two lines; measured once for each size, as it does not vary |

What the size checks still name, and was left as it is: the lines of tabs scroll sideways by design; the box where an amount is typed scrolls a value of seven figures at 320 px, and at 390 px with text at 200%, as before; the closed select of "Filtrar" ends one long word with dots, as every select does, and its chip says it whole.

Faults of the app that the checks found, corrected before each merge: what a trip cost broke in two lines with seven figures at 320 px; a name in two lines touched the bar under it; and, on a slow connection, a search not sent yet would have brought the filters back after "Limpar filtros".

Checks that failed for a reason of their own, corrected and run again whole: the harnesses of phases 14 and 15 looked for addresses, a block and a box ("Categoria", which "Subcategoria" now also contains) as they were then. With the keyboard, "Mudar" ignored a press made within 13 ms of being drawn, while its spinner still turned: so since Phase 15, and too short for a person.

## Deviations

- **The "Limpar" inside "Filtrar" is gone**: "Limpar filtros" by the chips did the same, and is in sight with the panel closed.
- **"Limpar filtros" keeps the view**, as well as the period.
- **With nothing remembered, "Lançamentos" takes the month of "Mês" from any tab**, not only when pressed from "Mês".
- **The page of a long list is not remembered**, as the selection is not.
- **Leaving the account clears what was remembered**, as another person may enter on the same browser.
- **The totals tool of the conversation takes a subcategory only with its category**, as two categories may have one of the same name.
- **An accent is ignored by the field, not by the database**: "Pedagio" finds "Pedágio" and is not offered as new.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, green on #555 and #556 before each merge, made by a script that refuses otherwise.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data.
- That the functions of the hosted project are the ones of the file: the brief says so, and the hosted project was not read.
- The conversation with the real model: which filter it chooses was scripted.
- A real phone, Safari, Firefox, a screen reader. A phone that closes the app by itself to free memory may start it clean.

## Hosted database

Nothing applied by this phase's work. The migration `20261223213639` was applied by the owner before it began.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 29,800 (28,900 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 42 (17 SQL, 25 TypeScript).
- Files in `supabase/migrations`: 21, one more.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

None.

## Follow-ups for the owner

The acceptance script:

1. "Lançar" an expense of "Viagens": choose a subcategory, or write a new one and press "Criar".
2. In "Lançamentos", filter "Viagens" and open "Agrupado": it is by subcategory. Press "Sem subcategoria", then group by description, press one, go to "Lista", "Selecionar", "Escolher os N", "Editar": tick "Subcategoria" and choose.
3. Open a trip, "Custos": "Com o quê".
4. "Conta e mais", "Subcategorias": rename one.
5. With filters on in "Lançamentos", go to "Futuro" and come back: the same filters. "Limpar filtros" takes them away.
