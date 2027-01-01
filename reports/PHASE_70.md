# Phase 70 report

- Phase: 70 — a cleaner Resumo
- Version: 4.29.0 (média)
- Date: 2026-12-31
- Pull requests: one, with this file in it
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

| Measure, on the same invented data, the month under way | 4.28.0 | 4.29.0 |
| --- | --- | --- |
| Amounts in sight on a phone, 390 px | 29 | 11 |
| Words in sight there | 276 | 65 |
| Its height | 2,727 px | 1,193 px |
| Amounts and words on a computer, 1440 px | 41; 350 | 11; 71 |
| A month where the map does not fit, as a list, 390 px: amounts, words, height | 23; 211; 2,308 px | 18; 106; 1,451 px |
| Requests to the database: the month under way, one that is over, one to come | 21, 24, 19 | 21, 22, 19 |
| The whole answer, production build and local database, median of 20 (9th decile) | 74 ms (82) | 66 ms (74) |

| Task | Status | Evidence |
| --- | --- | --- |
| 1. One answer | done | `src/app/financas/account.tsx`; `verdictHero`, `inAndOut`, with their tests; the month in the panel, `period-picker.tsx` |
| 2. What goes to the sheet | done | `account.tsx`, `account-sheet.tsx`, `CompleteRow` |
| 3. "Pede atenção" in one line | done | `attention.tsx`; `short` in `src/lib/attention.ts` |
| 4. The map, and the list | done | `src/lib/where-map.ts` with its test; `where.tsx`, `where-look.tsx`, `where-kept.ts` |
| 5. "Mês a mês" | done | `months-bars.tsx` |
| 6. On a computer | done | `page.tsx`: two columns of one width; the bar of the app as it was |
| Records | done | `CHANGELOG.md`, `DECISIONS.md`, `CLAUDE.md` (79 lines), `docs/REDESIGN.md` section 38 |

## Everything that Resumo showed is still reached

| Before | Now | Presses |
| --- | --- | --- |
| What is left or lacks, what comes in, what goes out | the panel | 0 |
| "Mês justo" and the like | the head of the sheet of the account | 1 |
| What is left with what is certain alone; what a usual income is, and would leave | the sheet | 1 |
| The statements of the month ("Faturas do mês") and what was paid with no card | the sheet, on a computer too | 1 |
| "Compras do mês": spent | the head of "Para onde foi" | 0 |
| Received, and the difference | the sheet | 1 |
| Spent against the month before; against a year before | the label; the label again | 0; 1 |
| Received against other months | no more. "Análise" has the received of each month beside the same month of another year, and not beside the month before: nothing was built | — |
| Who paid, and the way to their transactions | the sheet, "Já entrou" | 2; 3 |
| "Pede atenção", each thing; its link; "Lançar" | the first in sight, the others in the line | 0 or 1; 1 or 2 |
| The five largest categories, and the way to their transactions | the map | 0; 1 |
| The other categories | "Outras", and "Ver as N categorias" on a phone | 1 or 2 |
| The share, the limit and what is usual, in figures; "Tetos" | the list | 1; 2 |
| What leaves in each of the months around | its bar | 1 |
| The parts of a month around, and the line of a usual income | the sheet of that month; or the chart of "Compromissos" | 3; 1 |
| Until when the records are complete, and its change | the sheet; also "Ferramentas", and over the panel when a past month is not whole | 1 |
| The choice of month; "Compromissos" | the panel; under the bars | 1 |

## Checks: production build, local database, `demo.sql`

| What was done | Times | Result |
| --- | --- | --- |
| Every figure of the page and of the sheet against the same functions called by hand as the member: a month negative, with money left, just so, under way, lacking, to come, far ahead, with a statement missing, with nothing; as Helena and as Otávio | 1 each | pass |
| Unit tests of the map: one of 80%, six alike, a name of 30 letters, amounts of one and of seven figures, three, none; 320, 390, 1440 px and text at 200% | | pass |
| The real text of the map measured at 172 widths, from 320 to 600 and from 1024 to 1440 px: no name or amount cut | 2 | pass |
| The choice of map or list kept after a reload, both ways, with no jump (layout shift under 0.01) | 10 | pass |
| Broken on purpose: the choice is not saved; it goes back, says so, and is not there after a reload | 1 | as it should |
| Presses: the line opens, "Lançar", each block leads where its line does, "Outras", the label goes round, a bar says its month and opens it, the month, its arrows, the sheet by keyboard | 3 | pass |
| Each of eight reads failing alone: said in its place, the rest stands | 3 | pass |
| 320, 390, 768, 1280, 1440 px, 390 with text at 200%, four months: nothing beyond the page, no error in the console | 3 | pass, after one fault put right |
| WebKit, 390 px: the map whole, the line, the sheet, the list kept after a reload | 1 | pass |
| Hoje, Compromissos, Lançamentos, its months, Análise and Nós opened, 390 and 1440 | 1 | pass |
| Contrast, by calculation: ink on every tint 11.5:1 or more, the marks 4.57:1 or more | 1 | pass |
| Lint, types, `npm test` (711), pgTAP (2,162), build | | pass |

Put right while checking: the map never fitted a phone, as the letters were counted too wide, and they are now those measured in the font; with text at 200% "dezembro" and "Restaurantes" were broken in two.

## Deviations

- At 320 px, and in the months whose fourth or fifth category has a long name or a small share, a phone shows the list: of the four months looked at in the demonstration, two have the map at 390 px. On a computer three have it, and the other has two categories.
- Where "costume" or "teto" has no room, its icon stands alone; a screen reader has the words.
- A category changes its tint only in a month where a larger neighbour has the same.
- The brief says that the month goes on being said while the page is scrolled, where it is today. On a phone it was not said there in 4.28.0 either, and nothing was added; on a computer the bar says it.
- The two columns of a computer have one width, as in the drawing.
- The sentence on the months to come, under the old chart, is gone, and so is the table of that chart.

## Not verified

- A real iPhone.
- Production, beyond the state of the deployment. The times above are of this machine.
- The owner's own categories: how often the map fits depends on their names and shares.

Hosted database: nothing applied and nothing read. No dependency, no migration, no setting changed. Not asked for: nothing.

Time: about 40 minutes, from 20:42 by the clock of the machine, building and checking.

## Questions for the coordinator

- Is the received of a month against the month before missed? It would be one line in "Análise".
- Is a list on a phone in some months well, or should the map put a long name in two lines?

## For the owner, on his iPhone

1. Open Finanças: the amount, the two bars and the map should be in sight almost without scrolling.
2. Press the large amount, then "Já entrou", and come back by dragging the sheet.
3. Press "Pede atenção", and one of its lines.
4. Press the label under "Para onde foi", and change between map and list; close the app, open it, and see that the choice stays.
5. Press a bar, then its amount, and come back with the arrow.
