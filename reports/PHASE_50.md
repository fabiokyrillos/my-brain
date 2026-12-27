# Phase 50 report

## Header

- Phase: 50 — what the coordinator saw in the pictures (loop 3)
- Version: 4.7.1 (pequena)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 50: what the coordinator saw in the pictures (4.7.1)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 49

- Phase 49 was merged as one pull request, #596, commit `1966f981` of `main`. Its two questions are answered by this phase: changes 2 and 3 below.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The hero says "falta" once | done | `verdictHero` and `accountHero` in `src/lib/account.ts`; `asOne` of `Figure`, for a screen reader. `verdictGiven` and `accountGiven`, which the assistant is given, are untouched |
| 2. The bar of a category with no limit has what is still to come | done | `sharePieces` in `src/lib/chart.ts`, `coming` in `src/lib/limits.ts` |
| 3. No usual in a month before the first of `usual_months` | done | `usualThen` in `src/lib/limits.ts` |
| 4. "Do teto" in two lines at most | done | `limitWords` gives its parts; `src/app/financas/where.tsx` |
| 5. Two cards from the same line, each as high as what it holds | done | `src/app/financas/page.tsx` |
| 6. One "sem comparação" in the head of "Compras do mês" | done | `sharedWhy` in `src/lib/finance.ts` |
| To record | done | `DECISIONS.md`, eight lines; `docs/REDESIGN.md`, section 11, items 22 to 28, and what they change in sections 12, 14 and 17; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | done | clean; 485 unit tests, five more |
| pgTAP | done | 1,693 tests on an empty local database, as in phase 49: no SQL changed |

## Checks of this phase

Production build against the local database, invented rows, two invented members. The checks ask the functions of the database by themselves and compare with what the page shows. "Broken on purpose": the result with the thing broken in the checks' own copy.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Hero, something missing, a month over and the current one: the amount of the database without its sign | 48/48 | 0/48 |
| Hero, something left: the amount of the database | 16/16 | 16/16: not what was broken |
| No sign of less anywhere in the hero | 64/64 | 16/64 |
| A screen reader has the label and the figure in one heading, said once (read from the page) | 64/64 | 0/64 |
| The label, the legend "Falta" and the tag "Mês negativo" as they were | 64/64, 48/48, 48/48 | not broken |
| "Pelo que já é certo" with its word and no sign | 32/32 | not broken |
| Bars of the current month: what was spent at the ratio of `spent` | 76/76 | not broken |
| Then what is to come, which ends at the ratio of `spent` and `to_come` | 66/66 | 0/66 |
| No bar ends before its tick while its word says "Já passou" | 56/56 | 38/56 |
| No such piece in another month, and none when nothing is to come | 10/10 each | not broken |
| A month before the first usual month: no tick, word, key or column | 20/20 | 0/20 |
| The first usual month: the key, the ticks and the column | 10/10 | not broken |
| "Do teto" in two lines at most, at 1280, 1440 and 1920 px | 288/288 | 171/288 |
| Nothing of it out of its column | 288/288 | not broken; it found a fault, below |
| Every word of 4.7.0 on the row, and none new | 288/288 | 181/288 |
| "contando …" under the name, never in the column | 288/288 | 181/288 |
| At 1024 px a list with bars, as in 4.7.0 | 10/10 | not broken |
| The two cards from the same line, at 1440, 1600 and 1920 px | 30/30 | not broken |
| No empty space above 24 px in "O que sai da conta" | 30/30 | 9/30 |
| The same in "Para onde foi" | 30/30 | not broken |
| "Compras do mês", neither compared and one reason: one chip, in the head, with the reasons of 4.7.0 when pressed by the keyboard | 10/10 each | 0/10 each |
| One with none; reasons that differ; both compared in part; both compared: as in 4.7.0 | 10/10 each | not broken |
| 320 and 390 px, text at 100% and 200%, and 1024 to 1440 px: nothing cut, over another or too small | 4/4 each | not broken |
| Words at 4.5:1 or more (the lowest: 6.24); the piece to come at 3:1 or more (5.85), and told by its stripes too | 10/10; 5/5 | not broken |
| What the assistant is given is that of 4.7.0, letter for letter | 10/10 | 9/10 |
| `category_usual` refused: nothing said of what is usual; on a phone the group of 4.7.0 pixel by pixel, on a computer its words | 20/20; 10/10; 10/10 | not broken |
| A month with nothing of these, and eight other pages, beside 4.7.0 | 24/24 | not broken |

What the checks found, or had wrong:

- **A fault of this phase, put right**: at 1440 px "Sobraram R$ 23.000,00" passed the edge of its column by a hair (281/288). The size of the text now follows the widest letters of the font, measured, and the column has 36% of the table.
- **The check of the empty space proved nothing at first**: it passed with the card stretched on purpose, because it counted the words of a closed fold. It now counts only what is seen, and a row that is pressed by its whole box, as a button. From the letters of "Compromissos" to the edge of the card there are 26 px, the room of any last row.
- All of it was run again on the last commit of the code. Two comparisons with 4.7.0 missed once and not again with nothing changed: "Nós" on a computer, by 57 pixels of at most 14 levels in 255 (15/16, then 16/16 three times), and the words of "Resumo" of a past month on a computer (3/4 in one of four runs). That page was then read 60 times in the two versions, always with the same words; why it missed was not seen.
- The check of the assistant is weak: only one of its ten cases has money missing in the month that is asked for.
- Amounts of nine figures pass the edge of the group on a phone with text at 200%, as they did in 4.6.0 and 4.7.0.

### The checks of the phases before

Run whole on this version: flows and their undo, keyboard, sizes, contrast, reduced motion, and what phases 39 to 49 checked. What did not pass at first:

- One wanted the sign of less in the hero (phase 44, 20/24). Changed with this phase; it passes.
- One counted "Tentar de novo" too soon: it waited for the word "teto", which "Pede atenção" also says since phase 48. It now waits for the sentence itself: 10/10.
- Two failed once and passed by themselves with nothing changed: the focus after the conversation is closed on another page (9/10, then 20/20), and a month chosen in its sheet (0/1, then it passed). The first did the same in phase 49.
- Two of eight runs of one part (phase 40) ended in a time limit: one while the check signed in; what the other waited for was not seen. The other six ended.
- Three parts of phase 49 compare with 4.6.0, which was not built: with 4.7.0 in its place they fail on what phases 49 and 50 changed. The refused read was checked anew, above.
- The content of the first screen of a phone beside 3.22.0 (phase 41) was not measured: that version was not built.

**Calls to the database** of "Resumo": 22 and 24, as in 4.7.0. **Movement** once the panel is there: 0.

## What the pictures showed

742 pictures were taken and compared with those of phase 49: none missing, none new, none not taken, no error of a page, nothing sideways.

- "Resumo" differs where it should: the figure of the hero, the chip of "Compras do mês", the table and the height of the card on a computer, and old months with no "costume". On a phone, what is under "Compras do mês" goes up by 36 px.
- "Novidades" has the new version, and the rail of a computer its number: 622 of the 800 files that differ, of 1,484, differ in nothing else.
- The rest was not made by this phase: the moment of "Para lembrar", the paper out of the jar, times, ids, the secret address of the calendar, two launches of the same day in the other order, and pictures taken a moment earlier or later in a fold or a page that opens.
- One was taken too soon: "Lançamentos" on a phone after "Salvar" still showed the form, saving, as the picture waits 1.2 s after the press. Taken again by itself, outside the set, it is that of phase 49.

Looked at one by one: "Resumo" at both sizes, whole, and the pictures that differ with no plain reason, beside those of phase 49; the 18 base screens at both sizes, on one sheet; and, outside the set, "Resumo" with other rows at 390 and 1440 px. The rest was compared by the script, not by eye.

## Deviations

- **The table of "Para onde foi" moves**: the column "Do teto" went from 33% to 36% of the table where it stands beside the chart, and begins nearer the share, so that "Passou R$ 1.164,05" fits in one line. The other columns move about 12 px to the left at 1440 px, in every month.
- **A long amount in "Do teto" is drawn smaller**, so that it stays in one line: from 11.4 px at 1440 px with amounts of thousands and the triangle; 8.6 px with nine figures.
- **"contando …" may take two lines** under the name, where the table is narrow (1440 px). The row then has three lines, not five.
- **The scale of the bars also counts what is to come**, of categories with no limit in the current month: else a bar could pass its end.
- **The changelog** says "cada categoria sem teto", as the bars with a limit already had that piece, and has a line on old months.
- **Two figures compared in part, with the same reason, keep a chip each**: the brief asks for one only when neither is compared.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, and a real screen reader (what it has was read from the page).
- Safari and Firefox.
- The real model was not called: what it would be given was compared.

## Hosted database

Nothing applied, and nothing read.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 43,330 (43,241 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 76 (32 SQL, 44 TypeScript), unchanged.
- Files in `supabase/migrations`: 38, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. The hatched piece of a category with no limit has no amount in words, as "contando R$ …" says for one with a limit. Is the drawing enough?
2. A category with no limit that has only something still to come this month, and nothing spent yet, is not in the list, as in 4.7.0. Should it be?

## Follow-ups for the owner

On the phone, in Finanças, "Resumo":

1. In a month that lacks money, the big figure has no minus sign. Is it still clear at a glance?
2. In "Para onde foi", this month: the striped end of a bar is what is already launched for the days to come.
3. Go back to a month of last year: nothing must be said there of "costume".
4. On a computer, look at the column "Do teto": short, and easy to run down.
