# Phase 54 report

## Header

- Phase: 54 — "Análise": the year in one place (loop 3)
- Version: 4.10.0 (média)
- Date: 2026-12-27
- Pull requests: one, with this file in it: "Phase 54: "Análise", the year in one place (4.10.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 53

- Phase 53 was merged as one pull request; `main` was at `fb14110a` (4.9.0) when this phase began.
- Its two questions were answered by the brief: the length of the page of "Lançamentos" stays, and the digit of the bell is put right here.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration, as given, and its tests | done | `supabase/migrations/20261227160620_phase54_year_analysis.sql`; `supabase/tests/year_analysis_test.sql`, 65 tests |
| "Análise": the seven blocks, on a phone and on a computer | done | `src/app/financas/analise/` (`page.tsx`, `hero.tsx`, `others.tsx`, `actions.ts`, `loading.tsx`); `src/lib/year-analysis.ts` with its test; the line of `src/components/column-chart.tsx`; `SegmentPanels` in `tabs.tsx`; `Thirds` in `columns.tsx` |
| Segments in the address, that wait for nothing | done | checked below |
| Each block fails alone | done | checked below |
| "Retrospectiva": no segments, the card "O ano em números" | done | `src/app/nos/year.tsx`; `year-figures.tsx` is gone |
| The old address and the chip of the conversation | done | `movedTo` in `src/lib/money-views.ts`; `src/lib/conversation.ts`; the tool and its figures are as they were |
| The quiet line of a row by amount in one line | done | `DayRow` in `src/app/financas/transactions.tsx` |
| The digit of the bell whole with text at 200% | done | `src/components/badge.tsx` |
| To record | done | `DECISIONS.md`, six lines; `docs/REDESIGN.md`, section 11, items 38 to 40, and section 20; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | done | clean; 501 unit tests (495 before) |
| pgTAP | done | 1,857 tests in 35 files, on an empty local database |

## Every figure of the two pages of 4.9.0, and where it is now

The two pages of 4.9.0 were read beside the new one, amount by amount, for ten pairs of years: one under way, one over, one with nothing, two with only March, October, November and December in common, in a row and not, one with less received than spent, two that end the same. **702 figures of 702 are on the new page.** None is without a place.

| Where it was | Where it is |
| --- | --- |
| Análise › the figure of the compared months ("Sobrou" or "Faltou em 2026, de janeiro a novembro") | the last row of the table of "Mês a mês", kind "Sobra"; the hero has that of the whole year |
| Análise › Mês a mês (the chart, its table, the month that is chosen) | Mês a mês, by kind |
| Análise › Onde mudou | Para onde foi › Contra the other year |
| Análise › Previsão | Se seguir no costume |
| Em números › Os meses (the chart, what came in, what went out, what was left) | Mês a mês; the hero |
| Em números › the month of the most and the month of the least | Os extremos |
| Em números › Para onde foi | Para onde foi › No ano, with "Ver as outras categorias" |
| Em números › Onde vocês mais compraram | O que vocês compraram › Mais vezes |
| Em números › As maiores compras | O que vocês compraram › Maiores compras |
| Em números › De quem veio | De quem veio |
| Em números › As viagens | As viagens |

- One figure changed its words: a year with nothing had "R$ 0,00" of each month in the old table, and the new one says "sem lançamentos".
- Every way out of the two pages is on the new one: 93 of 93 addresses, or for a month "Abrir novembro de 2026", which opens that month in "Resumo".

## Checks of this phase

Production build against the local database, invented rows, two invented members, a fixed "today" (2026-12-27), 390 × 844 where no other size is said. 4.9.0 was run beside it. "Broken on purpose": the result with the thing broken in the checks' own copy, in two sets.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| The hero: its word, its figure with no sign, what came in and went out, equal to the check's own call of `year_analysis`, in nine pairs of years with something | 9/9 each | 0/9 each |
| Its sentence, in the three words: "a mais", "a menos", "Igual" | 7/7 | 1/7 |
| Nothing compared: no sentence, and why | 2/2 | not broken |
| Each cell of the table of the three kinds; the month that is chosen, both years | 360/360 each | 69/360 each |
| What is usual, or nothing of it; the difference, or why there is none | 360/360 each | 0/360; 117/360 |
| The last row of the table, of the months compared | 21/21 | 1/21 |
| "Contra": every category of the function in its order, its figures, its months | 7/7, 68/68, 7/7 | 0/7, 0/68, 0/7 |
| The rows of `year_review`: categories, places, purchases, who paid, trips | 9/9 each | categories not broken; 0/9, 0/9, 1/9, 5/9 |
| What a category is of the whole, in words | 34/34 | 0/34 |
| The chart: a point only where the other year has something, the line broken where it has not, the usual dashed | 15/15 each | 6/15, 12/15, 0/15 |
| It opens on the last month that is over, and leads to that month | 5/5 each | 0/5 each |
| The plot stays where it is for all twelve months, at 390 px, and at 320 px with text at 100% and 200% | 5/5, 6/6 | with no room kept: moves in 6/6 at 320 px; at 390 px it makes no difference |
| A month to come has no column and says why; the one under way is striped; no usual: no line and no word | 2/2, 2/2, 1/1 | 0/1 for the stripes |
| Why some months are left out: today's words, by the keyboard | 3/3 | 0/3 |
| Segments by the keyboard: at once, nothing asked of the server, in the address, "Voltar" undoes it | 4/4 each | the first two 0/4; the others not broken |
| Kept when it is read again, when a year is changed, and after leaving and coming back | 2/2 each | 0/2 each |
| Each row arrives where it arrived, with the same figure there | 8/8 each | 0/4, 2/4 |
| The old address, with and without a year, and with one that is none | 7/7 | 2/7 |
| The card of "Retrospectiva", none for a year with nothing; its moments as they were | 4/4 each | 0/4; not broken |
| The answer of the conversation leads to "Análise" and names it | 2/2 | 0/2 |
| `year_analysis` and `year_review` called once a page | 10/10 each | 0/10; not broken |
| "Retrospectiva" asks nothing of the year in money, and no more than before | 1/1 each | not broken |
| Each read refused, on a phone and on a computer: says so once, shows nothing of it, the rest stays, and it comes when tried again | 18/18, 16/16, 12/12, 64/64, 12/12 | 16/18, 13/16; the others not broken |
| The other categories: with their figures, one read, and they go again; none where there are no more; refused, says so | 2/2 each, 1/1, 1/1 | 0/2 for the figures |
| On the first screen at 390 × 844: the hero whole, and the chart begun | 3/3 each | not broken |
| 1,024, 1,280 and 1,440 px: the hero and the forecast at the left, three columns or two, the years in the bar | all | 0/3, 0/2, 0/3 |
| The order of the blocks on a phone, and the keyboard in that order | 2/2 each | 0/2; seen failing 0/2 before it was put right |
| 320 and 390 px, text at 100% and 200%: nothing sideways, nothing cut, no amount in two lines, 44 px for a finger | 20/20 each | 17/20, 5/20; the others not broken |
| Without colour: a whole line with points, a dashed one, columns, stripes | 1/1 | 0/1 |
| A screen reader: the hero as its label and figure, one `h1`, the two years by name, a month in words | 3/3, 3/3, 6/6, 108/108 | the names 3/6; the month 0/108 |
| The quiet line of a row by amount: one line, whole for a screen reader, wrapped at 200% | 3/3, 5/5, 2/2 | 0/3 |
| The digit of the bell whole and in its middle | 5/5 | 1/5 |

The SQL function was broken in 36 ways, one at a time, against its tests: each was noticed. The first time one was not, the month of the other year that is not over yet, and a test was added for it.

What they showed, or had wrong, and was put right:

- **The keyboard went down the page in another order than the eye** on a phone, as the last two blocks stand in the first column of a computer. They are now written in both places and seen in one.
- With text at 200% at 320 px, an amount of the forecast went out of its card by 2 px, and the hero's figure was cut in two.
- When `year_review` failed, nothing said that who paid, the trips and the extremes were missing.
- A check of the chart did not see that its points were gone; the check was put right, and seen to fail.

### The checks of the phases before

Run whole, phases 39 to 53, on the build of this version. What did not pass at once:

- **Four checks described the old pages, and were put right**: phase 45 and phase 41 expected "Retrospectiva" at the address of "Em números", which leads to "Análise" now; phase 40 knew "Análise" by the heading "Previsão", which is "Se seguir no costume"; phase 42 looked for the chart beside the words of the chosen month. Each was run again and passed, but for what is said of phase 41 below. The check of phase 43 for the green of a year's income now reads "De quem veio".
- **Faults of the run, not of the app**: a port in use (phase 46), pages that did not load in 9 seconds (phase 39, and phase 53 on the server of 4.9.0), a build of 3.22.0 made without a setting that the checks need (phase 41), another check's rows and day (phase 53), a build that was missing (phase 52, whose 23 runs had stopped before testing anything; run again whole, four of its parts beside 4.8.0, which they compare with). One press of phase 40 came too early. All were run again, each from its own rows, and passed, phase 41 but for the next line.
- **As in the versions before**: phase 41, 36/37 on what a first screen shows ("Compromissos", half a point), and 48/54 twice on the bar of "Lançamentos", which phase 53 changed on purpose; phase 49, amounts of nine figures at 320 px with text at 200%, 2/4.
- **The cause of that last one was found**: the text sizes `fit-body/4.6`, `fit-body/5.2` and `fit-nav/3.9` are not in the style sheet, as Tailwind takes only quarters there, so that text does not stop growing. They came in 3.18.0 or after, are in `src/components/amount-row.tsx`, `live-form.tsx` and `nav.tsx`, and were left (question 1).

"Lançamentos" on a computer, 13 states at 1,024 to 1,920 px, is that of 4.9.0 pixel by pixel but for the number of the version.

## The page, before and after

390 × 844, in px:

| Years | 4.9.0: "Análise" + "Em números" | 4.10.0 |
| --- | --- | --- |
| 2026 and 2025 | 1,910 + 2,575 = 4,485 | 3,302 |
| 2025 and 2024 | 1,910 + 2,397 = 4,307 | 3,178 |
| 2024 and 2023 | 2,049 + 1,951 = 4,000 | 2,696 |

"Análise" alone is longer than it was, by 0.8 to 1.6 screens.

## What the pictures showed

740 pictures at the two sizes, in `fase-54`, in the folder of the audit, outside the repository; compared with `fase-53`, of the same day of the invented household.

- The same states, none missing. 681 are the same in everything that the tool measures. Those that differ are "Análise", "Retrospectiva", "Novidades", "Lançamentos" by amount (3,142 → 2,934 px on a phone), rows with an id or a paper drawn at random, two of a phone that differ by the hour of the run, and one whose words the tool read before its dialog had come: its picture is right.
- No page goes sideways, and no page has an error outside the failures made on purpose.
- The six states of "Em números" were taken by their old address, and are "Análise" now.
- Looked at: "Análise" at both sizes, empty, waiting and failed; "Retrospectiva"; the note of "Hoje".
- `por-vir-aberto` was not taken, as in `fase-53`: the tool looks for the words of several rows, and that household has one.
- The tool was changed in its own folder, with the names of the states kept: three buttons of "Análise" have new words or are now found by their whole name.

## Deviations

- **The difference of one month is made by code** (`moreOrLess`, in cents, with its test), as neither function gives it. Every other amount is one that the database returned.
- **A year with nothing** says "Nenhum lançamento em 2021." in the place of the hero. The chart stays when the other year has something, and so does the forecast; the blocks of `year_review` are not there.
- **"Ver as outras categorias" has no count**: how many there are is not known before they are read.
- **The first segment of each block is not written in the address**; the second is.
- **The words of today were kept where the drawing has others**: "Abrir novembro de 2026", the names of the rows of the forecast, "3 viagens · R$ …".
- **When `finance_settings` cannot be read**, one sentence at the top says so, nothing is compared and there is no forecast, as today.
- **"Os extremos" and the forecast are in the page twice**, one of the two hidden by the size of the window. Each is read once.
- **The quiet line is cut only in a row that begins with its date**, the one that the brief names; the list by day is as it was.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, and a real screen reader: what one is told was read from the accessibility tree of Chrome.
- Safari and Firefox.
- How long `year_analysis` takes on the hosted project.

## Hosted database

Nothing applied, and nothing read, by this phase. The brief says that the migration is already there; it was not checked here. Without it, "Análise" says "Não consegui comparar os anos agora." and the rest of the page works.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 44,400 (43,916 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 81 (35 SQL, 46 TypeScript); 79 before.
- Files in `supabase/migrations`: 41 (40 before).
- CI jobs: 1.
- "Análise" on a phone, as the browser gets it: 469 KB (453 before), 310 KB of it JavaScript (306 before); on a computer 513 KB (495 before). "Em números", which is no more, was 465 KB more.
- Reads of the database: "Análise" 15, where the two pages before made 12 and 13. "Retrospectiva" 11, as before.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. Should a coming phase put right the three text sizes that do nothing (`fit-body/4.6`, `fit-body/5.2`, `fit-nav/3.9`)? With text at 200% on a narrow phone, amounts of nine figures go past the edge because of the first. It is one line in each of three files, but the third is on every screen.
2. "Os extremos" and the forecast are in the page twice, one of the two hidden, so that the keyboard goes down a phone as the eye does. Is that right, or should a computer have them at the end too?

## Follow-ups for the owner

On the phone, in Finanças, "Análise":

1. Look at the first figure: it is of the whole year until today. Under it, the comparison says which months it is of.
2. In "Mês a mês", press "Sobra", and then a month: the line is the year before, the dashed one is what is usual.
3. In "Para onde foi", press "Contra 2025".
4. In Nós, "Retrospectiva", press "O ano em números": it opens "Análise".
