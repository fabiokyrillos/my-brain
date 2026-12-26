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
@@CHECKS@@

The states of the current month: income still expected; all of it came; nothing more to leave; one cent missing; more leaves than comes in; income launched for later, and lacking; no usual month; nothing left; a tenth left, and a cent more; nothing at all; amounts of seven digits.

@@FOUND@@

## What the pictures showed

@@PICTURES@@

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

@@WEIGHT@@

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
