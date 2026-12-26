# Phase 47 report

## Header

- Phase: 47 — the months around (the second of loop 3)
- Version: 4.5.0 (média)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 47: the months around (4.5.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 46

- Phase 46 was merged as one pull request, #593, commit `3a80dce0` of `main`. Its two questions are answered here: the sentence of a month to come, and no verdict for a month from which nothing leaves.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration, byte for byte | done | `20261226145708_phase47_month_series.sql`: taken by a script from the brief, equal |
| `supabase/tests/month_verdict_test.sql` | done | 112 tests (85 before). Two older ones changed with the rule: a past month with nothing is `nothing_out`, and "a past month needs none" now has an expense |
| "O que sai da conta" on "Resumo" | done | `months-around.tsx`, read by `readSeries`; its own `Part` and skeleton |
| The chart: pieces, the usual line, the mark, the read-out | done | `ColumnChart` (`stack`, `level`, `here`); `stackOf`, `levelEnd`, `isNamed` in `src/lib/chart.ts`, tested |
| The words of the chart | done | `monthOut`, `usualLevel`, `comingWords` in `src/lib/account.ts`, tested |
| Order on a phone; side by side on a computer | done | side by side from 48rem of room, else one over the other |
| "Compromissos": one forecast | done | the same chart, twelve months; the instalments are the head of "Compras parceladas" |
| "Com a renda já lançada" | done | `wouldLeave` in `src/lib/account.ts`, for the page and the assistant, tested |
| The check that failed once | done | it failed again, its cause was found, and it was the check: see below |
| Lint, types, `npm test`, build, pgTAP | done | clean; 469 unit tests; pgTAP 1,583 tests on an empty local database |

## Checks of this phase

Production build against the local database, invented rows, two invented members. "Own read": the check asks `month_series` by itself and writes from the brief what the page must say. "Broken on purpose": the result with the thing broken in the checks' own copy.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Ten months on "Resumo" (the turn of the year, the first month of the household, months to come) and the twelve of "Compromissos", phone and computer: the pieces of each column and their order | 280/280 | not broken |
| Each piece begins and ends at its amount on the scale, within 1 px | 280/280 | 4/280 |
| Twelve states of the current month, the same | 192/192 | not broken |
| The usual line at its height, dashed, green and named; none with no, one or two settled months; there with three | 24/24 | 0/30 |
| The read-out by touch, drag, hover and arrow keys, Home and End: month, figure, parts above zero, "Previsto", "Abrir" | 275/275 each | parts 0/30; "Abrir" 20/30 |
| What a screen reader is told of each month | 275/275 | not broken |
| The plot stands still whatever month is chosen | 10/10 | not broken |
| "Abrir …" by press and by keyboard arrives at that month, from both pages | 20/20 | 0/16 |
| The table: each figure as a string, no sum of the months | 30/30 | not broken |
| "Compromissos": twelve months equal to the series | 10/10 | not broken |
| The chart of the instalments, its figures and its table, beside 4.4.0 | 10/10 | 0/10 |
| Calls to the database: "Resumo" 20 (19 before), "Compromissos" 14 (13), one of them `month_series` | 20/20 | 10/20 |
| The card refused by the server: it says so alone, the rest is word for word as it was, "Tentar de novo" brings it | 20/20 each | 10/20 |
| Each column can be chosen, and nothing is cut or over another: 320 and 390 px, text at 100% and 200%; 1024, 1280 and 1440 px; amounts of seven digits | 52/52 at each size | not broken |
| The shown month keeps its name and its mark at every size | 40/40 | 27/40 |
| 390 x 844: the hero whole, "Compras do mês" beginning where it did in 4.4.0 | 10/10 | not broken |
| Text at 4.5:1 or more (the lowest: 6.45); marks at 3:1 or more (the lowest: 5.60) | 728/728; 296/296 | not broken |
| With no colour, the three pieces are told apart by fill and edge | 8/8 | 4/8 |
| The sentence of a month to come, with ten amounts of income launched, one cent over and under the usual one: page and assistant | 10/10 each | 4/10 each |
| 4.4.0 and this version side by side, twenty months, two sizes: hero, "Compras do mês", "Para onde foi", "De quem veio", "Faturas do mês"; ten months of the charts of "Lançamentos" and "Análise" | 40/40 each | not broken |
| The standing flows (launch, edit, delete, tick and undo, import and undo, change several and undo), keyboard, sizes, dialogs, reduced motion, and the checks of phases 39 to 46 | all passed, but for the line under this table | broken in their own phases |

One old check does not pass, as in 4.3.0 and 4.4.0: against 3.22.0, the first screen of "Compromissos" on a phone has half a point less content (85.9% and 85.4%).

### The check that failed once

It failed again, 15/18, in the second of the first three runs alone: not only in the long run. **The check was wrong, not the app.** After "Tentar de novo" it waited 1.5 s and then asked that the notice be the same for 1.2 s more. The app puts one new notice in the place of the old one when the second refusal arrives (that of the limits keeps the one it has). Measured over 54 presses, that is 0.06 to 1.15 s after the press, never with two notices at once. When it is later than 1.5 s, on a busy machine, it falls where the check asks for stillness: this is the cause as far as it can be shown, since the failed runs themselves were not timed. With the refusal held for 2 s on purpose, the old check gives 2/18 and the corrected one, which waits for the answer and not for the clock, 18/18.

The corrected check: **20 of 20 runs alone and 5 of 5 inside the long run**, 18/18 in each.

### Height and taps

- "Resumo" at 390 px is 2,223 px high (1,735 before). The way to "Compromissos" is still one tap, 1,397 px down the page (1,515 before); on a computer it is also in the rail, as before.
- "Compromissos" at 390 px is 2,808 px high (2,302 before).

Found by the checks and the pictures, and corrected: at 320 px the shown month lost its name, and its mark with it; "Abrir janeiro" took a line of its own on a phone; the ground of the usual line hid how far a column passes it; a legend said "Já lançado, por vir" of a chart that is not of what is launched.

Checks corrected: three of phases 40, 42 and 44 looked for the first chart that "Compromissos" had, or counted text that is kept invisible.

## What the pictures showed

742 states on a phone and on a computer, compared with phase 46: none missing, none new, none not taken, no page error outside the failures made on purpose, nothing sideways. 677 are the same in words, headings and what can be pressed. The other 65 are "Resumo" and "Compromissos" in their states, the pages seen behind the conversation, "Novidades" with the new entry, and what changes by itself (the draw of "Para lembrar" and of the jar, new ids, and one page of an address that does not exist, which phase 46 had caught while it loaded). Pixel by pixel, what else differs is the number of the version and times of day.

One picture had to be taken again: "Editar registro" on a computer came with its dialog closed. Nothing of that page changed in this phase, and the same press, 48 times on 4.4.0 and 48 on this version, opened it every time; it was the tool that pressed too early.

"Resumo" and "Compromissos" were looked at in both sizes, with their waiting, their failure and with nothing launched.

## Deviations

- **The way to "Compromissos" stays at the foot of the card also when the chart fails**: on a phone it is the only one.
- **The table has no total row.** Adding the months up would be arithmetic of the page, and no function gives that figure.
- **The chart has no legend**, as in the drawing. The chosen month names its pieces beside their swatches.
- **The shown month has two marks when it is also the chosen one**: the bar of the primitive, over its name, and the new one, under it.
- **With no usual income, a month to come that has income launched says "Com a renda já lançada…"**, where 4.4.0 said nothing. It is the rule of the brief read literally: `income_to_come` equals `income_later` and is not `income_usual`. With nothing launched it still says nothing.
- **A foreseen refund** makes the column shorter, not a piece of it: the pieces never pass the whole. The table shows it.
- **"Para onde foi" is a narrower table when it stands beside the chart**: the same four columns and words, with less room between them.
- **The skeleton of "Compromissos" and the failure of the instalments' chart are parts of their own**; before, that failure took the whole page.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- The real model was not called: the assistant was given the sentence through a scripted one.
- That the functions on the hosted project are the same as the migration: nothing was read from it.
- A real iPhone, and a real screen reader (what it has was read from the page).
- Safari and Firefox.

## Hosted database

Nothing applied, and nothing read. The migration of this phase was already there, applied before it.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 42,761 (42,355 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 73 (30 SQL, 43 TypeScript), unchanged.
- Files in `supabase/migrations`: 36, one more.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. The table of the chart has no row with the sum of the months. If one is wanted, should `month_series` give it?
2. `month_series` was asked at most eight and twelve months at a time here, on the invented household. Its time on the hosted project was not measured; the card has its own wait, so a slow answer holds nothing else.

## Follow-ups for the owner

On the phone, in Finanças:

1. "Resumo", under "Compras do mês": the chart "O que sai da conta". Slide a finger over it: does the page stay still, and do the figure and its parts follow?
2. Is it clear which part already left, which still falls due and which is only foreseen?
3. The green dashed line, "entra no costume": is it near what comes in on a usual month?
4. Choose January and press "Abrir janeiro".
5. The last line of the card leads to "Compromissos", whose first chart must say the same of January.

On the computer: the chart and "Para onde foi" side by side.
