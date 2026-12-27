# Phase 53 report

## Header

- Phase: 53 — "Lançamentos" on a phone (loop 3)
- Version: 4.9.0 (média)
- Date: 2026-12-27
- Pull requests: one, with this file in it: "Phase 53: "Lançamentos" on a phone (4.9.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 52

- Phase 52 was merged as one pull request, #599, commit `97a3f999` of `main`.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration, as given, and its tests | done | `supabase/migrations/20261227131205_phase53_finance_days.sql`, byte for byte; `supabase/tests/finance_days_test.sql`, 56 tests |
| The top of the screen, seven points | done | `src/app/financas/lancamentos/page.tsx`, `order-field.tsx`, `chosen.tsx`; `src/components/live-form.tsx`, `period-picker.tsx`, `figure.tsx`, `tabs.tsx`, `fold.tsx` |
| The list by day, and flat by amount | done | `src/app/financas/transactions.tsx`, `lancamentos/list.tsx`; `src/lib/list-days.ts` with its test; `dayTotals` in `src/lib/finance.ts`; `alike` of `Row` |
| While it scrolls: the bar and the heading of the day | done | the place `bar` of `src/components/acts.tsx`; `top-bar.tsx`; `lancamentos/passing.tsx`; `passedWords` in `src/lib/money-views.ts` |
| Waiting | done | `ListTopShape` and `DaysShape` in `src/components/shapes.tsx`; `lancamentos/loading.tsx` |
| Empty and failed, as they were | done | checked below |
| To record | done | `DECISIONS.md`, five lines; `docs/REDESIGN.md`, section 5.3 corrected, section 11, items 35 to 37, and section 19; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | done | clean; 495 unit tests, five more |
| pgTAP | done | 1,792 tests in 34 files, on an empty local database |

## What a phone shows, before and after

390 × 844, the household of the pictures with some rows of the check, no filter:

| Month | Whole rows on the first screen | The first row begins at | Height of the page, in screens |
| --- | --- | --- | --- |
| December (the current one, with something to come) | 2 → 6 | 666 → 442 px | 3.6 → 3.7 |
| November | 4 → 7 | 574 → 390 px | 3.4 → 3.5 |
| October | 5 → 7 | 574 → 390 px | 3.4 → 3.6 |
| September | 5 → 7 | 574 → 390 px | 3.3 → 3.4 |
| August | 5 → 7 | 574 → 390 px | 3.3 → 3.6 |
| July | 5 → 7 | 574 → 390 px | 3.2 → 3.5 |
| May | 4 → 6 | 574 → 390 px | 3.4 → 3.7 |
| April | 5 → 7 | 574 → 390 px | 3.4 → 3.7 |
| March | 5 → 6 | 574 → 390 px | 2.9 → 3.2 |
| February | 4 → 7 | 574 → 390 px | 3.1 → 3.3 |

A row counts as whole when it ends above the bar of the areas; the pill "Lançar" lies over the end of one of them, as before.

- **The brief says none before; with these rows it was two in the current month and four or five in the others.**
- **The page is not shorter: it is 0.1 to 0.3 screens longer.** The top lost 184 to 224 px and the headings of the days took them back, at 36 px for each of the eight to ten days of a page.
- **The rows are not lower on the whole**: they went from 52 px (69 with a second line of small type, 123 with a long name) to 56 or 57, all of them. So the changelog does not say, as the draft of the brief did, that the lines are lower; it says that the date left them and that a long name keeps to one line.

Taps to what moved, from the page as it opens:

| | 4.8.1 | 4.9.0 |
| --- | --- | --- |
| Another order | 2: the field, the choice | 2: the filters, the choice; the sheet stays open, and closing it is a third |
| Back to "Mais recentes" | 2 | 1: the "×" of its chip |
| "Registros completos" | 1 | 2: the period, the badge |
| The search, with the list scrolled | scroll back, 1 | 1 |
| The filters, with the list scrolled | scroll back, 1 | 1 |

## Checks of this phase

Production build against the local database, invented rows, two invented members, a fixed "today" (2026-12-27), 390 × 844 where no other size is said. 4.8.1 was run beside it. "Broken on purpose": the result with the thing broken in the checks' own copy, in three sets.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Four whole rows at least on the first screen, in ten months; the rows are those of 4.8.1 | 10/10 each | 0/10; not broken |
| The total of every heading is that of `finance_days`, by the check's own call: twelve periods, filters and searches | 107/107 | 0/107 |
| The same with what is to come opened | 101/101 | 0/101 |
| A day cut between two pages, with and without filters and a search: the same whole total on both | 284/284 headings; 10/10 | 0/284; 0/10 |
| A day with both kinds: what was received with "+" and in its colour | 7/7 | 0/7 |
| "Hoje", "Ontem", another day of the year, a day of another year with the year | 8/8, 10/10, 10/10, 10/10 | 2/8, 2/10, 2/10, 0/10 |
| Every row 56 px or more, no chevron, no date | 12/12 each | 1/12, 0/12, 0/12 |
| Each of the four orders, chosen in the sheet, from another one and with filters: in the address | 10/10 each | "Menor valor" 0/10; the others not broken |
| Its chip, only when it is not the first; its "×" gives back the first and leaves the filters; the sheet says so | 40/40; 30/30 each | 0/40; 0/30 each |
| By amount: no heading, the date first in each quiet line, in that order | 20/20 each | 0/20, 0/20, 7/20 |
| The filters and each of their fields reached with Tab, a choice applied, Escape gives the focus back to the button | 10/10 each | each field 8/10, with the order out of reach; the focus 0/8 |
| The button says how many filters are on, without the order | 10/10 | 8/10: wrong in the two that had another order |
| The badge of the records in the sheet of the period, and no more on the page; on "Resumo" where it was | 10/10 each | 0/10, 0/10; not broken |
| From there: saved, both sheets close, "Desfazer" puts it back | 10/10 each | the closing and the undo 0/10 |
| "Ver o lançamento por vir" and its plural: one row in the look of a forecast, opened by the keyboard, by day too | 10/10 | the look 0/10 |
| The bar: "Lançamentos · dezembro", the search and the filters with their count, 44 px each | 10/10 each | the name 0/10, the buttons 0/10 |
| The search from the bar: the focus in the field, in view, and what is typed is searched | 10/10 each | 0/10 each |
| The filters from the bar: the same sheet, and the focus comes back to a button of the filters | 10/10 each | 0/10 |
| The heading of the day right under the bar while its rows pass, every 37 px of the way, and the next in its place | 10/10 each | 0/10; 8/10 |
| Nothing below moves; nothing else stays at the top | 10/10 each | 0/10; 0/10 |
| `finance_days` refused: the names of the days with no total, and all the rest | 10/10 each | 0/10 each |
| One call of it for each page of the list; none by amount, while choosing and in the other two views | 10/10; 6/6 | 0/10; 4/6 |
| A long description: one line with "…" at 320 to 430 px; whole and wrapped with text at 200% | 5/5; 5/5 | 0/5; 0/5 |
| A screen reader has it whole in both | 10/10 | 0/10 |
| A screen reader is told "Hoje, 27 de dezembro, gasto R$ …" as a heading, of both kinds when there are both; and each figure with its whole label of before | 10/10, 5/5, 10/10 | 0/10, 0/5, 0/10 |
| Of a row: its name, its amount, its category and way of paying | 10/10 | 0/10 |
| Several chosen from start to end: from the "⋯", the list of before, changed, undone, left | 10/10 each | not broken |
| The skeleton: one heading and six rows, as high as those that come | 10/10 | 0/10 |
| Empty periods and searches: the words of before | 10/10 | 2/10 |
| 320 to 1,024 px with the frame of a phone, text at 100% and 200%, the three views: nothing sideways, and 44 px for a finger | 40/40 each | 3/4 at 320 px with text at 200%; 0/4 at each of the seven sizes with text at 100% |
| Text 4.5:1 and icons 3:1, at the top and scrolled | 10/10 | 3/10 |
| A computer: 13 states at 1,024 to 1,920 px, two with the conversation open, pixel by pixel but for the number of the version | 13/13 | 6/13 |

The SQL function was broken in 23 ways, one at a time, against its tests: each was noticed, by 1 to 42 of the 56 tests.

What they showed, or had wrong:

- **A fault of this phase, found by the comparison and put right**: an empty period had, on a computer, one more gap where the figures would be.
- At 200% of text the digit of a round count was cut at its foot. It is whole in the two new marks. **The one of the bell has the same fault, since before this phase**, and was left: it is on every screen.
- **A second fault of this phase, found by the checks of phase 39 and put right**: with text at 200% the badge of the records went out of the sheet of the period, and at 320 px left 40 px to choose in, of the 100 asked for. It now says "Até nov. 2026" there, on a line of its own; its name for a screen reader is whole.

### The checks of the phases before

Run whole, in 76 groups, before the last corrections. 72 passed at once; the other four:

- Phase 39, the sheets at five sizes: the fault of the badge, above. After it was put right, 44/44 each.
- Phase 40, an answer that fails, on one note of the board: 49/50. Run again, 50/50. The cause was not looked for.
- Phase 41 needs 3.22.0 beside it, which had not been built, so the group did not start. Built and run: what a first screen shows, 36/37, as "Compromissos" has half a point less than 3.22.0, as before; and the bar of a phone, 48/54 on "one control at the right at most" and on "it has the name of the screen". Those six are "Lançamentos", where this phase asks for two buttons and for "Lançamentos · dezembro".
- Phase 49, amounts of nine figures at 320 px with text at 200%: 2/4, as in the versions before.

After the last correction were run again: the comparison of a computer, the records, the taps, the sizes and the contrast of this phase, the sheets of phase 39 and those of phase 41. The rest of the long run was not repeated.

## What the pictures showed

740 pictures at the two sizes, in `fase-53`, in the folder of the audit, outside the repository; compared with `fase-52`, of the same day of the invented household.

- **A computer**: with the number of the version masked, no picture of "Lançamentos" differs. The 98 files that do, in other screens, were listed by name, and twelve of them were looked at: the hour of the run (02:30 against 12:30, so that a reminder of 07:30 is late now), a paper drawn, a secret link made at random, the news of the version, and edges of drawings. The check of the same minute, above, has none of these.
- **A phone**: "Lançamentos" in all its states, "Lançado", which lands on it, and, elsewhere, only what is said above.
- No page goes sideways, and no page has an error outside the failures made on purpose.
- The tools were changed in their own folder: the state `lancamentos-registros-completos` goes through the sheet of the period on a phone, and `lancamentos-pagina-2` waits longer, as it had been taken before the second page came. Both were taken again. The state `por-vir-aberto` was not taken, as in `fase-52`: the one row to come of that household has the singular words, which the tool does not look for; the checks above cover it.

## Deviations

- **A day says each kind only when it has something of it.** A day of incomes only says "+R$ …" and no "R$ 0,00". A day whose amounts are all zero says "R$ 0,00".
- **The two buttons of the bar take the place of its "⋯"** while the page is scrolled: 44 px each is what the bar has room for beside the name. "Selecionar" and "Importar fatura" are in the "⋯" at the top of the page.
- **The bar, and the tabs that go up with the page, are of the three views**, not only of "Lista": the search and the filters are on all three.
- **The order is not counted on the button of the filters, and "Limpar filtros" leaves it**, as it is no filter. It is shown in "Lista" only; the other views keep it in the address. While several are chosen, its field stays over the list, which is the one of before.
- **What is to come opens by day too**, with the totals of those days, in the same one read. Its rows still say "por vir".
- **A period all to come says "Gasto já lançado"**: "Gasto" alone would say that it was spent.
- **The segment of the views is 36 px high, and its track 44**, so that a finger has its 44 px.
- **The words inside the empty search are 14 px**, and what is typed 16: at 16 they were cut at 390 px. On a narrower phone they end in "…".
- **The chips of the filters stand under the period**, where they are today, and not between it and the search.
- **A computer with a narrow page** (the conversation open beside it) keeps the rows and the field "Ordem" that it had.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, and a real screen reader: what one is told was read from the accessibility tree of Chrome.
- Safari and Firefox. The heading that stays, the bar and the area at the top of an installed app are drawn by Safari there.
- How long `finance_days` takes on the hosted project.

## Hosted database

Nothing applied, and nothing read, by this phase. The brief says that the owner had `20261227131205_phase53_finance_days` applied on 2026-12-27; it was not checked here. Until it is there, the headings have no totals and the rest works.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 43,916 (43,528 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 79 (34 SQL, 45 TypeScript); 77 before.
- Files in `supabase/migrations`: 40 (39 before).
- CI jobs: 1.
- "Lançamentos" on a phone, as the browser gets it: 484 KB (477 before), 306 KB of it JavaScript (307 before); on a computer 526 KB (509 before). The page has each row in the forms of a phone and of a computer, and the server does not know which will be seen.
- Reads of the database for that page: 25 (24 before), the new one being `finance_days`. **A computer makes it too**, though it shows nothing of it, for the same reason. The other two views make none.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. The page of a month is 0.1 to 0.3 screens longer than before, because of the headings of the days. Is that right for how often the list is read to its end, or should a day of one row be drawn lower?
2. The digit in the bell is cut with text at 200%. Should a coming phase put it right, with the pictures of every screen changing by it?

## Follow-ups for the owner

On the phone, in Finanças, "Lançamentos":

1. Scroll the list: the day stays under the bar, and the magnifier there takes you to the search.
2. Press the filters: "Ordenar" is the first thing in the sheet. Choose "Maior valor", and take it away with the "×" of its chip.
3. "Registros completos até …" is now in the sheet that opens when you press the month.
