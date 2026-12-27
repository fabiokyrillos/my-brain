# Phase 51 report

## Header

- Phase: 51 — the current month against the same days (loop 3)
- Version: 4.8.0 (média)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 51: the current month against the same days (4.8.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 50

- Phase 50 was merged as one pull request, #597, commit `d5ad0d94` of `main`. Its two questions are answered by this phase: "contando R$ …" is written also for a category with no limit, and one that has only something still to come is in the list.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration in the repository | done | `supabase/migrations/20261227005039_phase51_month_to_date.sql`, the appendix byte for byte; applied to the local database only |
| Its tests | done | `supabase/tests/month_to_date_test.sql`, 43 tests |
| "Compras do mês" of the current month compared by `month_to_date` | done | `readMonthToDate`, `sameDays` and `againstDays` in `src/lib/finance.ts`; `src/app/financas/page.tsx` |
| "Para onde foi": "contando R$ …" with no limit, and the categories with only something to come | done | `countingWords` and `whereItWent` in `src/lib/limits.ts`; `src/app/financas/where.tsx` |
| "Do teto" down to 11 px, then a second line | done | `src/app/financas/where.tsx` |
| To record | done | `DECISIONS.md`, six lines; `docs/REDESIGN.md`, section 11, items 29 to 31, section 17, item 5, and section 18; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | done | clean; 489 unit tests, four more |
| pgTAP | done | 1,736 tests on an empty local database: the 1,693 of phase 50 and the 43 new |

## Checks of this phase

Production build against the local database, invented rows, two invented members. The checks call `month_to_date` by themselves and compare with what the page shows. "Broken on purpose": the result with the thing broken in the checks' own copy.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Each comparison with its percentage, its day and the amount of the other days, worked out from the check's own read | 52/52 | 0/52 |
| Spent more, a warning; less, good; received the other way round | 22/22 each | 0/22 each |
| More and less told by the arrow and the word, without colour | 44/44 each | 0/44 each |
| "Os totais contam só até hoje." stays, and "A comparação é com os mesmos dias." is under it exactly when a comparison is made | 26/26 | 0/26 |
| Equal: "igual a …", in plain ink, the arrow level | 20/20 | the arrow: 0/16 |
| The other days at zero: a chip on that figure, and it says why | 20/20 | not broken |
| One known and one not: one line and one chip on each figure, none in the head; the reason | 20/20; 20/20 | 10/20; 0/20 |
| Neither: one chip, in the head, with its reason; the card is that of 4.7.1, word for word | 20/20; 20/20 | 10/20; 0/20 |
| `month_to_date` refused: the card of 4.7.1, word for word and pixel by pixel | 10/10 each | 0/10 each |
| Its sums a cent apart from those shown (forced): nothing compared, the amounts those of `finance_totals` | 20/20 | 0/20 |
| On 31 December, against 30 November; on 31 March, against 28 and 29 February; on 1 January; on 29 February | 40/40 each day | 0/40 each day |
| A month over, and one to come: that of 4.7.1, word for word; pixel by pixel | 20/20; 15/15 | not broken |
| A category with only something to come: in the list, after those with something spent, the most first | 28/28 | 0/28 |
| Its amount is zero with no share, its words, its piece | 84/84; 84/84; 54/54 | 0/84: not there |
| With no limit and something spent: "contando R$ …" under the name exactly when something is to come | 84/84 | 0/84 |
| With a limit: the words of 4.7.1 | 112/112 | not broken |
| `category_usual`, or the limits, refused: the group of 4.7.1, word for word | 10/10 each | not broken |
| No text of the table under 11 px, at 1280, 1440 and 1920 px, and in the list of 1024 px | 100/100, 100/100, 100/100, 10/10 | 69/70, 59/70, 70/70, 10/10 |
| "Do teto": a second line only at 11 px, never a third, nothing out of its column | 420/420 | not broken |
| 320 and 390 px with text at 100% and 200%, and 1024 to 1440 px: both cards whole, no chip cut or over another, ten states | 10/10 each | "Compras do mês": 0/10, and 5/10 at 320 px with text at 100% |
| At 390 × 844 "Compras do mês" begins where it did: 793 px, and 852 px with the chip of phase 50 | 10/10 | 0/10 |
| Calls of `month_to_date`: one a page in the current month; none in another | 5/5; 5/5 | 5/5; 0/5 |
| Every word of the card and "contando …" at 4.5:1 or more (the lowest: 6.52) | 10/10 | 0/10 |
| The 43 tests of the function, with it broken in 16 ways | 43/43 | 15 of 16 noticed; the other changes no answer, below |

What they showed, or had wrong:

- **When the two sums differ from those shown: never seen.** In no check, in no day, did `month_to_date` and `finance_totals` give different sums for the current month. It was only seen by forcing it, a cent apart.
- **The smallest text of the table**: 11 px at 1280 and at 1440 px, 12 px at 1920 px and in the list of 1024 px. In 4.7.1 it went down to 8.6 px. At 1440 px four cells of those checked take two lines, with amounts of nine figures.
- **What the comparison costs in height on a phone**: "Compras do mês" begins where it did, and is 120 px higher with both figures compared twice (195 to 315 px), 146 px in the other case measured (193 to 339 px). "Para onde foi" begins that much lower: at 1,720 px, not 1,600, and at 1,823, not 1,677.
- **One control proved nothing at first**: the one of the SQL function said that every break was noticed, but none of the tests had run, as the extension they need was not there. It now stops unless the right function passes all 43, and was run again: the result above is of that run. The one break not noticed looks at the last day counted, not at the last day of the month, against "records complete until"; as that is always the last day of a month (a rule of its table), the two give the same answer for any row.
- One part of the checks stopped at first for a row of its own with an amount of zero, which the database refuses. Put right in the check.
- Amounts of nine figures pass the edge of the group at 320 px with text at 200%, as in 4.7.1.

### The checks of the phases before

Run whole on this version: flows and their undo, keyboard, sizes, contrast, reduced motion, and what phases 39 to 50 checked. What did not pass at first:

- One wanted each row of the table that passes what is usual under 50 px high (phase 49, 21/24). Changed with this phase, as the row of a category that also has something to come is higher: it now measures the words "Já passou R$ …", which stay in one line (24/24), and the height only where nothing is to come (21/21).
- Amounts of nine figures at 320 px with text at 200%: 2/4, as in 4.7.1.
- **The focus after the conversation is closed on another page is lost now and then**: 9/10 in the long run; in the five runs after it 10/10, one that ended in a time limit, 9/10, 10/10 and 7/10. It is no chance of the check, as phases 49 and 50 took it to be, and it is not of this phase: measured in turns, 4.7.1 lost it in 4 of 40 and 4.8.0 in 1 of 40, and it did not come back within two seconds. Not touched here.
- Two parts ended in a time limit and passed when run again: phase 39 (then twice whole) and one of the runs above. What they waited for was not seen.
- Not run: the parts of phases 49 and 50 that compare with 4.6.0 and 4.7.0, as those versions were not built, and the first screen of a phone beside 3.22.0 (phase 41), for the same reason.

**Calls to the database** of "Resumo": 23 in the current month, one more; in another month as in 4.7.1.

## What the pictures showed

742 pictures were taken and compared with those of phase 50, of the same day: none missing, none new, none not taken, no error of a page, nothing sideways.

- "Resumo" differs where it should: the comparisons of "Compras do mês" in the place of the chip "sem comparação", and "contando R$ …" of a category with no limit, once "Ver as 11 categorias" is pressed on a phone. The page is 146 px higher on a phone and 126 on a computer; what stands above the card did not move.
- "Novidades" has the new version, and the rail of a computer its number: 642 of the 792 files that differ, of 1,484, differ in nothing else.
- The rest was not made by this phase: the moment of "Para lembrar", the paper out of the jar, times, ids, the secret address of the calendar, and a page caught a moment earlier or later.
- "Lançamentos" on a phone after "Salvar", which in phase 50 was taken too soon, now shows the list. The picture of its second page was itself taken too soon, and was taken again, on the same day.
- With the invented household "Recebido" says "igual a novembro" with R$ 20.445,00 against R$ 20.388,58: under half a percent is "igual", the rule that months already over have.

Looked at one by one: "Resumo" at both sizes, whole, beside that of phase 50, and with all its categories; the pictures that differ with no plain reason; 17 base screens at both sizes, on one sheet; and, outside the set, the states of the checks above at 320, 390 and 1440 px. The rest was compared by the script, not by eye.

## Deviations

- **The amount of the other days stays after the words**, "12% a menos que até 26 de novembro · R$ …", as in a month that is over.
- **"que" is only after "a mais" and "a menos"**: "igual a novembro até 26 de novembro" and "mais de 10 vezes até 26 de novembro" have none.
- **On the last day of a month "A comparação é com os mesmos dias." is there alone**: "Os totais contam só até hoje." is not said on that day, as in 4.7.1.
- **The comparison is in two pieces that may take two lines**, the way and the day, where the card is narrow.
- **"Nenhuma despesa neste mês" is not said when something is to come**: the list then has a row.
- **The scale of the bars counts the new rows too**, else a bar could pass its end.
- **One unit test of phase 50 was changed**: it said that a category with only something to come is not listed.

## Verified, and where

- On the agent's machine: everything above, in Chrome. The days other than today were made by moving the clock of the server and of the local database.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, and a real screen reader.
- Safari and Firefox.
- That the function on the hosted project is the one of this file: nothing was read from it.

## Hosted database

Nothing applied, and nothing read. The migration was already there, applied by the coordinator as `20261227005039_phase51_month_to_date`.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 43,437 (43,330 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 77 (33 SQL, 44 TypeScript), one more.
- Files in `supabase/migrations`: 39, one more.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. A category with only something to come shows "R$ 0,00" beside "contando R$ … que ainda vencem este mês". Is "contando" the right word there, when the figure beside it counts nothing of that?
2. On a phone "Compras do mês" is 120 to 146 px higher in the current month. Is it worth it as it is, or should only the comparison with the month before stay in view?
3. On a computer, the focus of the keyboard is sometimes lost when the conversation, opened on one page, is closed with Ctrl + J on another (above; at least since 4.7.1). Should a coming phase put it right?

## Follow-ups for the owner

On the phone, in Finanças, "Resumo", this month:

1. "Compras do mês" now says how the month goes against the same days of the last one and of last year. Is it clear that the days are the same?
2. In "Para onde foi", what is already launched for the days to come is written under the name.
3. Go back one month: nothing there changed.
