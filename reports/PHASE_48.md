# Phase 48 report

## Header

- Phase: 48 — "Pede atenção" (the third of loop 3)
- Version: 4.6.0 (média)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 48: what asks for attention, in one place (4.6.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 47

- Phase 47 was merged as one pull request, #594, commit `7c861b0f` of `main`. Its two questions are answered and recorded, in `DECISIONS.md` and in section 11 of `docs/REDESIGN.md`: the table of the months has no row of total, and the times of `month_series` and `finance_attention` on the hosted project, as the coordinator measured them.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration, byte for byte | done | `20261226165144_phase48_finance_attention.sql`: taken by a script from the brief, and equal to it in the commit |
| `supabase/tests/finance_attention_test.sql` | done | 60 tests, with a "today" of their own: each kind present and absent, its months, its edges to the cent and to the day, the order, `count`, a stranger and `anon` refused |
| The card "Pede atenção" on "Resumo" | done | `src/app/financas/attention.tsx`, in a `Suspense` of its own |
| The sentences, in `src/lib`, with tests | done | `src/lib/attention.ts` over `missingWords` and `priceWords`; 7 tests in `attention.test.ts` |
| The warning under the hero is a row | done | it comes back as it was when the card cannot be read |
| "Lançar" on what was not launched | done | the form takes the cost from the address (`custo`): name, category and way of paying, and no amount |
| More than five rows | done | the first five, then "Ver mais N", in place |
| The assistant says the same | done | `attention` in what `account_month` gives, read in the same call; one line in `prompt.ts` |
| The coordinator's decisions recorded | done | `DECISIONS.md`; `docs/REDESIGN.md`, items 18 and 19 of section 11, and a new section 16 |
| Lint, types, `npm test`, build, pgTAP | done | clean; 476 unit tests; pgTAP 1,643 tests on an empty local database |

## Checks of this phase

Production build against the local database, invented rows, two invented members. "Own read": the check asks `finance_attention` by itself and writes from the brief what the page must say. "Broken on purpose": the result with the thing broken in the checks' own copy.

Twelve states: nothing; only things to put in order; a statement missing; two banks, one with one of two; a limit passed, in this month and in the next; one passed by a cent; a cost not launched; one that went up; a card with no statement for months; five rows; all kinds; amounts of nine figures. Each in the current month, a past one and one to come, on a phone and on a computer.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Every sentence, amount and second line equal to the own read, in its order | 28/28 | 4/6 |
| No card and no word of it with nothing, or with things to put in order alone | 46/46 | 12/14 |
| The badge equal to the rows without those to put in order | 28/28 | 4/6 |
| The first five rows, and one control that opens the others in place | 28/28 | 4/6 |
| Each row has the address of the place where it is solved | 28/28 | 4/6 |
| Each row reached by Tab, with its ring, and opened by Enter: it arrives where it says | 16/16 | 6/16 |
| "Todo mês" in view on arrival, also when what stands over it comes later | 6/6; 5/5 | 0/4; 0/5 |
| "Lançar" opens the form with name, category, way of paying and no amount | 10/10 | 0/10 |
| Saved, its row is gone and the badge follows; "Desfazer" brings it back | 10/10 each | not reached |
| The card's read refused: one line, "Tentar de novo" brings the card | 10/10 each | not broken |
| The same: a missing statement is still told, as in 4.5.0 | 10/10 | 6/10 |
| The same: the rest of the page, word for word | 10/10 | not broken |
| The account refused and not the card: the card stands | 8/8 | not broken |
| Calls to the database: one of `finance_attention` a page | 10/10 | 0/10 |
| While it waits, no place is kept for it; when it comes, the page moves once | 10/10 each | 5/10; not broken |
| A screen reader has the heading, "6 itens" and each row as a link by its sentence (read from the page) | 28/28 | 0/6 |
| The assistant given the same sentences, in the same order; none when nothing asks | 36/36 | 6/9 |
| Right under the hero on a phone; at the top of the right column, level with the hero, on a computer | 14/14 each | not broken |
| Nothing cut, over another or too small to press: 320 and 390 px at 100% and 200%, 1024 px, 1440 px at 200% | 14/14 each | not broken |
| Text at 4.5:1 or more (the lowest: 7.15) | 134/134 | not broken |
| Icons at 3:1 or more (the lowest: 6.68) | 164/164 | 30/46 |
| A month with nothing to say beside 4.5.0, five months, two sizes, pixel by pixel | 10/10 | not broken |
| With the card, the hero and every other card word for word as in 4.5.0 | 10/10 | not broken |
| "Lançamentos", "Análise", "Compromissos", "Casa", "Conta e mais" beside 4.5.0, pixel by pixel | 10/10 | not broken |

"Pixel by pixel" is but for the number of the version, and for at most 4 levels of 255 on a few edges: 4.5.0 differs from itself by as much from one drawing to the next.

### The checks of the phases before

Run whole on this version (flows and their undo, keyboard, sizes, contrast, reduced motion, and what phases 38 to 47 checked). Five kinds of check did not pass at first:

- Four looked for what this phase moved: the warning of a missing statement right under the hero (0/4), and "Compras do mês" beginning on the first screen of a phone (in four runs: 5/6, 4/6, 13/15 and 10/15). They were changed to look for the row in "Pede atenção", and for that card, or "Compras do mês" when there is none; run again, all pass. **It is a real change, not only one of the checks: with the card there, "Compras do mês" often begins under the first screen of a phone.**
- One is older than this phase: "Compromissos" on a phone has 85.4% of its first screen with content, where 3.22.0 had 85.9% (36/37 screens). It was so before 4.6.0, and is left as it is.

The control was made only for the checks of this phase.

### Calls, movement, height

- **Calls to the database** of "Resumo": one more than 4.5.0, on the same rows: 21 and 23 where it had 20 and 22 (a past month, and the current one of a household with everything).
- **Movement when the card comes**, held back for 4 s on purpose: once. The layout shift is 0.10 with one row and 0.17 with six on a phone, 0.02 and 0.08 on a computer. It is the price of keeping no place, as the brief asks.
- **Height of "Resumo"** at 390 px, before and after: a statement missing 1,901 and 1,971; a limit passed 1,935 and 2,101; a cost not launched 1,883 and 2,119; a price up 1,913 and 2,079; a card with no statement 1,913 and 2,103; five rows 2,159 and 2,647; all kinds, with five of the seven rows in view, 2,155 and 2,765. At 1440 px it stays within one screen, but for five rows (967) and all kinds (1,047).
- **First screen of a phone**, before and after: the hero and the beginning of "Compras do mês"; the hero and the beginning of "Pede atenção", with "Compras do mês" under it. With a missing statement alone, both are there. On a computer: every card was on it; with five rows or more "De quem veio" is now under the fold.
- With nothing to say, all of it is as in 4.5.0.

## What the pictures showed

742 pictures were taken and compared with those of phase 47: none missing, none new, no error of a page, nothing sideways.

- "Resumo" differs where it should: the card, and what it pushes down.
- "Novidades" has the new version. The number of the version is on every page of a computer, so 726 of its 742 pictures differ, most of them by that alone.
- What else differs is drawn by chance or by the hour: the moment of "Para lembrar", the paper out of the jar, times, ids, the secret address of the calendar.
- "Registros completos", opened from "Resumo" on a phone, has a right picture, but the count of its words found none. Why is not known. The sheet was then opened 48 times, half of them before the card had come: it opened and stayed 48/48.

Looked at one by one: "Resumo" with one row, with a missing statement, waiting and failed, on a phone and on a computer; the card failed alone; "Lançar" filled in. The rest was compared by the script, not by eye.

## Deviations

- **The icons are in the colour of a warning, not the red of the drawing.** `docs/REDESIGN.md` gives red and the octagon to what failed or is late, and the brief asks for the triangle of a warning.
- **A missing statement is one row, however many banks lack one**: it is one sentence of `missingWords`, and the badge counts rows. How many statements a bank has ("1 de 2") comes from `account_month`, which the page reads anyway; without it the banks are still named.
- **The function does not give the category nor the way of paying of a cost**, so "Lançar" names the cost in the address (`custo`) and the form reads them when it opens. No call was added to "Resumo".
- **"Compromissos" opened at "Todo mês" keeps it in view while what stands over it comes**, until the person does something: the browser looks for that place only once, before it is there.
- **`attention` is empty for the assistant when nothing asks**, and is left out when it could not be read, so that it never says "nothing" for a read that failed.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- The real model was not called: the assistant was given the sentences through a scripted one, so how it words its answer is not known.
- That the function on the hosted project is the same as the migration: nothing was read from it.
- A real iPhone, and a real screen reader (what it has was read from the page).
- Safari and Firefox.

## Hosted database

Nothing applied, and nothing read. The migration of this phase was already there, applied before it.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 43,089 (42,761 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 75 (31 SQL, 44 TypeScript), two more.
- Files in `supabase/migrations`: 37, one more.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. A cost that was launched for a later day of the month still "ainda não foi lançado" once its usual day has passed, because `finance_attention` counts what is launched up to today. Is that what is wanted?
2. The sentence of a cost is "… ainda não foi lançado", as in the brief, also for a feminine name ("Escola ainda não foi lançado"). Should it be one that fits both, as "falta lançar Escola em dezembro"?

## Follow-ups for the owner

On the phone, in Finanças:

1. "Resumo": if something asks for attention, the card is right under the panel. Is each sentence true, and does its row lead to where you would solve it?
2. If a bill of every month was not launched, press "Lançar" in its row, fill in the amount and save: the row must go away.
3. Go back to a month that lacks a statement: the first row must say which bank.
4. Go to a month with nothing pending: there must be no card.
5. Ask in the conversation "tem algo pendente em Finanças?": it must say the same sentences.
