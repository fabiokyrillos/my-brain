# Phase 44 report

## Header

- Phase: 44 — Finanças in three tabs, and "Sobra na conta" first
- Version: 4.2.0 (média)
- Date: 2026-12-26
- Pull requests: one, with this file in it: "Phase 44: Finanças opens with what is left (4.2.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 43

- Phase 43 was merged as one pull request, #590, commit `975e9a63` of `main`, and production was built from it in one deployment (its state was read on Vercel; the app in production was not opened).

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Three tabs: "Resumo", "Lançamentos", "Análise" | done | `TABS` in `src/lib/money-views.ts`, `MoneyTabs` |
| "Compromissos", a page of its own with the way back to the month of "Resumo" | done | `/financas/compromissos`, `COMMITMENTS`, `ToSummary` |
| `/financas/futuro` leads there with its parameters | done | `movedTo`, tested; the table below |
| No place is named "Mês" or "Futuro" any more | done | the app, `src/lib`, the chip "Ver Compromissos em Finanças"; the prompt: below |
| What a tab remembers follows | done | `src/lib/tab-memory.ts` needed no change, its tests did; "Compromissos" is not a tab and is not remembered as one |
| "Lançamentos" opens on the month of "Resumo"; "Ver os N lançamentos" leaves | done | checked; every total still leads to its transactions |
| The hero, of `account_month` alone | done | `accountHero` and `accountLink` in `src/lib/account.ts`, with tests |
| The sheet "Ver a conta de …", with "Diferença" at its end | done | `account.tsx`, `account-sheet.tsx` |
| A missing statement: said under the hero, and "parcial" in it | done | the same |
| The account that cannot be read fails alone; an account that is of no member has no hero | done | checked, both |
| "Compras do mês" | done | `page.tsx` |
| "Para onde foi", with the button "Tetos" | done | `where.tsx`; `whereItWent` in `src/lib/limits.ts`, with tests |
| "De quem veio" in one row that opens in place | done | `RowFold`; `payersWords` in `src/lib/finance.ts`, with a test |
| The card "Compromissos" | done | `page.tsx` |
| On a computer: two columns, the table, "Faturas do mês" | done | `Columns` with `side`; `InvoicesBlock` |
| Not built: a verdict, "Já saiu / Ainda vence", "Pede atenção", "O que sai da conta" over the months, "Costume", "Buscar ou fazer…" | done | none of them is there |
| Lint, types, `npm test`, build, pgTAP | done | clean; 444 unit tests; pgTAP 1,471 tests on an empty local database |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

The one line of `src/lib/ai/prompt.ts` that changed is line 62, on limits: `in Finanças, Mês, "Definir"` is now `in Finanças, Resumo, "Tetos"`. The control's name changed with the page, so the prompt has to name it as it is. No tool, rule or figure of the assistant changed.

## Where each thing is reached

Presses from the first tab of Finanças, on a phone; "in view" is with no press.

| What | Before | Now |
| --- | --- | --- |
| What is left in the account | in view, near the end of the block "Sai da conta" | in view, first thing of the page |
| What leaves the account, part by part | in view, after the totals | 1 press: "Ver a conta de …" |
| "Diferença" | in view, among the totals | 1 press, at the end of the same sheet |
| A category with its limit | in view, in "Tetos do mês" | in view when among the first five, else 1 press |
| Define, change or remove a limit | 1 press: "Definir" | 1 press: "Tetos" |
| Who paid | in view | 1 press: "Recebido" |
| The transactions of the month | 1 press: the button at the end, or the tab | 1 press: the tab |
| Instalments, what comes every month, the months ahead | 1 press: the tab "Futuro" | 1 press: the card "Compromissos"; 2 from another tab |

## The first screen, and the height of the page

A phone of 390 x 844; its bar begins at 787 px. Heights in screens.

| Month | The panel ends at | "Compras do mês" begins at | Page before | Page now |
| --- | --- | --- | --- | --- |
| Over | 427 px | 451 px | 3.41 | 1.91 |
| Current | 463 px | 487 px | 3.32 | 1.89 |
| To come | 557 px | 581 px | 2.39 | 1.92 |
| With statements missing | 435 px | 599 px | 3.44 | 2.09 |
| With `left` under zero | 423 px | 447 px | 3.34 | 1.85 |
| Empty | 475 px | 499 px (its empty state) | 1.55 | 1.71 |

At 320 px the panel ends at 566 px at most, and "Compras do mês" begins at 607 px at most. The empty month is a little longer, as it has the panel and the card "Compromissos" too.

## The fault to guard against

Production build against the local database, two invented members. What is expected was worked out by the check, with its own reads.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Twelve months, both sizes, against 4.1.1: every amount of the page of before is still said, and what the limits say | 24/24 each | not broken |
| No amount is new, but the total of the statements ("Faturas do mês") and what came in, said again in the sentence of the hero | 24/24 | not broken |
| The hero's figure is `left`, or `total` of a month to come, as `account_month` returned it | 24/24 | 4/24 |
| Its name by the sign of `left`: "Sobra na conta em …", "Falta na conta em …" | 20/20 | 16/20 |
| Its sentence has `income_total` and `out_total`; "parcial" only when a statement is missing | 20/20; 24/24 | not broken |
| The warning with "Importar fatura" is right under it | 4/4 | 0/4 |
| The sheet: its title, the total, every statement and payment; 92% of a phone; in the middle of a computer | 24/24; 12/12; 12/12 | not broken |
| "Diferença" is what was received less what was bought, only in the sheet, with its sentence | 18/18; 24/24 | not broken |
| "Faturas do mês": each statement, the total, and what still falls due in the colour of a forecast | 10/10 each; with none, 2/2 | not broken |
| The hero is whole on the first screen, and "Compras do mês" begins on it, at 390 and 320 px | 6/6 each | not broken |
| `/financas/futuro` with ten sets of parameters, both sizes: leads to "Compromissos" with all of them | 20/20 | 2/20 |
| "Compromissos" shows what "Futuro" showed in 4.1.1, word by word, and leads where it did | 20/20 | not broken |
| The way back to "Resumo" keeps the month | 20/20; 10/10 | 14/20; 5/10 |
| The chips of an answer: to a month, to "Compromissos", to a list | 8/8 | not broken |
| Tabs: "Lançamentos" on the month of "Resumo"; each as it was left; the card leads with the month | 10/10 each | the card: 0/10 |
| Ten limits defined, changed and removed from the sheet, with the line of the page and the database after each | 10/10 each | not broken |
| The account, or the limits, refused by the database: said once, and the rest of the page is there | 4/4 each | 2/4 each |
| The keyboard alone: the way to the account with its ring, the sheet, Escape and the focus back, "Recebido" open and closed | 10/10 each | not broken |
| "Recebido" stays where it was when it opens | 10/10 | 9/10 |
| Seven months, one with amounts of seven figures, at 320, 390, 768, 1024 and 1280 px, and at 320 and 390 px with text at 200%: nothing off the page, out of its ground or over another, on the page and in the sheet | 7/7 each | not broken |
| An account that is of no member: no hero, no limits, the amounts of before | 2/2 each | not broken |
| No link of ten pages leads to the old address, and none names "Futuro" or "Mês" as a place | 10/10 each | not broken |
| The standing flows, keyboard, sizes, contrast and reduced motion, and the checks of phases 39 to 43 | all passed; three things are said below | broken in their own phases |

Three things of the runs:

- **A fault of this phase, found and corrected:** on a computer, with the right column kept in view, opening "Recebido" could move the pressed line 140 px up. `RowFold` now keeps it where it was.
- The check of the phone's first screen (phase 41) asks that no base screen has less content than before. "Compromissos" has 85.4% where the tab "Futuro" had 85.9%: the pill "Lançar" is counted over a row there, and was over a gap before. It was left so.
- One check of phase 39 (a form left without saving, "Nova" in "Compromissos") waited too long once in the whole battery, and passed when that part ran again.

The checks that named "Mês", "Futuro", "Definir tetos" or "Tetos do mês" were changed to the new names; that of the bars now expects a category without a limit against the largest, as this phase asks.

## What the pictures showed

742 pictures (371 states at the two sizes, two of them new: the sheet of the account, and "Recebido" open), against those of phase 43 of the same day: none missing, none "NOT TAKEN", no page error outside the pictures of failure, nothing sideways. 568 are the same in words, headings, things to press and taps. The others are: "Resumo"; "Compromissos" (its address, its name, no tabs); one tab fewer on every page of Finanças; "Novidades"; and, as in every phase, what is drawn by chance or has an id in its address.

Compared pixel by pixel too, outside Finanças: the version at the foot of the rail, "Novidades", what is drawn by chance, the hours of the conversations, the secret link of the calendar, some pixels of a map tile.

"Resumo" was looked at in every state and at both sizes. Three things were corrected: "Outras 3 categorias" said "0%" when those were only limits with no spending; "menos de 1%" broke in two lines in the table; the page of a computer waited in one column. One picture (the costs of a trip, on a computer) had come without its style sheet, as the local server stalled; made again, it is the same as before.

## Deviations

- **The table of a computer has every category, with no fold.** The brief speaks of five rows for the phone; a table with a line that opens the others is a list again. Beside an open conversation, where the table has no room, the list of the phone stands in its place.
- **The words "Nenhum teto definido. …" are in the sheet "Tetos"**, and no longer on the page, unless the month has nothing at all.
- **The undo of the limits**: the brief asks for "the same undo" as before. Saving limits had none, only "Tetos salvos.", and that is what it still has.
- **A limit that cannot be read** no longer takes a block with it: the categories stay, without limits, and the page says "Não consegui ler os tetos agora."
- **"Diferença" of a month to come or empty** is not said, as before.
- **An account that is of no member** keeps "Diferença" among the totals, as it has no sheet.
- The chip "sem comparação" got 4 px of its own, as with large text its edge met the figure over it.

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, and a real screen reader.
- An answer of the real model after the change of the one line of the prompt.
- The order in which a screen reader reads the two columns of a computer, in browsers other than Chrome.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 41,627 (41,225 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 71 (29 SQL, 42 TypeScript), unchanged.
- Files in `supabase/migrations`: 34, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. A limit that was passed in a category beyond the fifth is behind "Ver as N categorias" on a phone. Should a passed limit always be in view?
2. The first sentence of the hero in the current month mixes what came in until today with all that goes out in the month, as the brief asks. "Falta na conta" may then be read in a month whose income is still to come. Is that what is wanted before the income arrives?
3. What the drawings have and the database does not give: what already left beside what still falls due; the account over the months; a usual month; what asks for attention. Which function comes first?

## Follow-ups for the owner

What to look at on the phone:

1. Finanças: the first thing is what is left in the account this month. "Ver a conta de …" opens all of it.
2. A month with a statement that was not imported: "parcial" beside the name, and the warning right under it.
3. "Para onde foi": categories and limits in one list; "Tetos" changes them.
4. "Recebido", near the end: it opens who paid.
5. "Compromissos", the last card: what was "Futuro", and the way back.

On the computer: the same page in two columns, with "Faturas do mês" at the right.
