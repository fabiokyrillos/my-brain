# Phase 46 report

## Header

- Phase: 46 — the verdict of the month (the first of loop 3)
- Version: 4.4.0 (média)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 46: the verdict of the month (4.4.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 45

- Phase 45 was merged as one pull request, #592, commit `e3e62851` of `main`.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration, byte for byte | done | `20261226130645_phase46_month_verdict.sql`: compared by a script with the text of the brief, equal |
| `supabase/tests/month_verdict_test.sql` | done | 85 tests: rights, every key in the three states, the median, the income to come, both edges of each verdict, each reason for none, and two years month by month against `account_month` |
| Label, tag, sentence of the hero, in the three states | done | `verdictHero` in `src/lib/account.ts`, tested |
| The bar and its legend | done | `monthPieces` in `src/lib/chart.ts`, tested; `Meter` |
| "Pelo que já é certo", and the usual income in the sheet | done | `verdictHero`, `usualWords` |
| The verdict cannot be read: the hero as it was | done | checked word by word against 4.3.0 |
| The tool of the conversation and its instructions | done | `accountGiven`, `prompt.ts` (two lines) |
| Every category over its limit in view on a phone | done | `inView` in `src/lib/limits.ts`, tested |
| "Selecionar" in view at 1440 px | done | `desk-bar.tsx`: in view from 1280 px, with "Importar fatura" |
| What is only recorded | done | `DECISIONS.md`, `docs/REDESIGN.md` section 11, 13 to 17; section 14 is new |
| Lint, types, `npm test`, build, pgTAP | done | clean; 461 unit tests; pgTAP 1,556 tests on an empty local database |

## Checks of this phase

Production build against the local database, invented rows, two invented members. "Own read": the check asks `month_verdict` by itself and writes from the brief what the page must say.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Twelve states of the current month, on a phone and a computer: label, figure, sentence and tag, against the own read | 24/24 each | the figure 12/24 |
| Fifteen months of the household (over, current, to come, empty), the same | 30/30 each | not broken |
| Months to come, with a usual income, without one, and lacking | 30/30 | not broken |
| No figure in the hero that `month_verdict` did not give | 24/24 and 26/26 | not broken |
| The edges of the verdict: one cent missing, nothing left, a tenth left, a tenth and a cent, each with ten incomes | 10/10 each | not broken |
| The tag's fill, and the octagon only when negative | 22/22 | 14/22 |
| The parts of the bar, their order and their looks; each ends where its figure does; none past the track; the mark where the income ends | 24/24 each | 16/24; 18/24; 18/24 |
| The legend: parts above zero, in full | 24/24 | 8/24 |
| The legend read from the accessibility tree, the bar hidden in it | 31/31; 24/24 | not broken |
| "Pelo que já é certo" only when it is another figure | 24/24 | 12/24 |
| The last line of the sheet | 24/24 | not broken |
| The hero whole, nothing cut: 320 and 390 px, text at 100% and 200%; 1024 and 1280 px | 12/12 each | 0/12 (320 px at 200%) |
| 390 x 844: the hero whole, and "Compras do mês" begins on the first screen | 12/12 | not broken |
| Every text of the hero 4.5:1 or more (the lowest: 5.71); every mark 3:1 or more | 190/190; 90/90 | marks 96/98 |
| The tool against the own read and the page, ten months | 10/10 each figure | `out_due` 8/10; `left` 6/8 |
| The verdict refused by the server: "Resumo" word by word as 4.3.0 | 10/10 | not broken |
| 4.3.0 and 4.4.0 side by side, twenty months, two sizes: "Resumo" but its hero, and the sheet but its last line | 40/40 each | not broken |
| `account_month`, sixty months, with the new function and without it | the same text | not broken |
| "Para onde foi" on a phone: each category over its limit in view, the closed line adds up the others | 10/10 each | 1/10 |
| "Lançamentos" at 1280, 1366 and 1440 px: "Selecionar" and "Importar fatura" in view, one row of 56 px | 3/3 | 0/3 |
| The standing flows (launch, edit, delete, tick and undo, import and undo, change several and undo), keyboard, sizes, colour, dialogs, reduced motion, and the checks of phases 39 to 45 | all passed, but for the line under this table | broken in their own phases |

One old check does not pass, and gives the same in 4.3.0: against 3.22.0, the first screen of "Compromissos" on a phone has half a point less content (85.9% and 85.4%), by the pill over it. The other 36 screens have as much or more.

Another failed once and then passed: a part of a page refused twice by the server ("Tentar de novo" said once, and standing still) gave 12/18 in the long run of every check, and 18/18 in two runs of its own right after, on the same code. The cause was not found; the likely one is the load of the machine.

The states of the current month: income still expected; all of it came; nothing more to leave; one cent missing; more leaves than comes in; income launched for later, and lacking; no usual month; nothing left; a tenth left, and a cent more; nothing at all; amounts of seven digits.

Found by them and corrected: with text at 200% on 320 px the figures of the legend, the line of what is certain and one long word passed the edge; a hero with no tag had a gap under its label.

Checks corrected: the contrast one counted the colour of a border of 0 px, which hid the control broken on purpose; the comparison with 3.22.0 did not see the bar of that version; those of phase 44 looked for the words of before.

## What the pictures showed

Folder `fase-46` of the audit, compared with `fase-45`: 742 states in both, none missing, none NOT TAKEN, no page error outside the failures, nothing sideways.

- In words, headings and what can be pressed, 687 are the same. The others are the hero of "Resumo" and its sheet, "Selecionar" back in the bar of a computer, this version in "Novidades", and what changes at every run: the moments drawn in Retrospectiva and the address of a new record. "Página não encontrada" on a computer had its words read while it loaded; its picture is the same as before.
- Pixel by pixel, 1,484 files: 549 differ only by the number of the version in the rail; the rest are the screens above and hours or dates of the run.
- "Resumo" makes one read more (19, 18 before); every other page makes as many as before.
- Looked at: "Resumo" of the current month, of a past one, of one to come, empty, waiting, with a statement missing, its sheet, "Lançamentos" and "Novidades". The base screens of the other areas were compared by pixel, not looked at again one by one.

## Deviations

- **The bar is 8 px high**, as every bar of the app; the drawing shows it higher.
- **What passes the income has a white edge, or a light ground when it is hatched.** `danger` on `night` is about 2.2:1, under the 3:1 of a mark.
- **"Sobra" or "Falta" of zero is not in the legend**, as the brief asks for parts above zero: with nothing left, the legend has only what left.
- **Amounts after "falta", "faltariam" and "Falta" have no minus sign**: the word says it. The figure of the hero keeps its sign.
- **A month that is over with no statement still says** "Nenhuma fatura com vencimento neste mês foi importada…", after the new sentence: without it the figure would seem whole.
- **The tool gives no `left` of a month to come when there is no usual income**, with a note that says why: the page does not show it either.
- **Under 1280 px, and with the conversation open beside the page, "Selecionar" is still in the "⋯"**: there is no room with the short badge either.
- **The amounts of the sentence are in bold**, as in the drawing.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- **The real model was not called.** The tool was asked by a scripted model through the panel's own route, and what it gave was compared with the page. How the model words the answer to "quanto sobra em dezembro?" was not seen.
- That the function on the hosted project is the same as the migration: nothing was read from it.
- A real iPhone, and a real screen reader (what it has was read from the page's accessibility tree).
- Safari and Firefox.

## Hosted database

Nothing applied, and nothing read. The migration of this phase was already there, applied by the coordinator before it.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 42,355 (42,000 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 73 (30 SQL, 43 TypeScript), one more.
- Files in `supabase/migrations`: 35, one more.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. Of a month to come where more income is already launched than the usual one, `left` counts what is launched, though the sentence says "Com a renda de costume". Should the sentence change then?
2. A current month with nothing in it yet reads "Mês folgado", with all of the usual income left. Is a verdict wanted before anything has left?

## Follow-ups for the owner

On the phone, in Finanças:

1. "Resumo": the word at the top of the dark panel ("Mês folgado", "Mês justo" or "Mês negativo"), and whether it is what you would say of the month.
2. The bar and the lines under it: is it clear what left, what still falls due and what is left?
3. "Ver a conta de dezembro": the last line says the usual income and of which months.
4. Ask in the conversation: "quanto sobra em dezembro?". The figure must be that of the screen.
5. "Para onde foi": the categories over their limit are in view without opening the list.

On the computer: "Selecionar" beside "Importar fatura" in "Lançamentos".
