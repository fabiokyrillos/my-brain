# Phase 57 report

## Header

- Phase: 57 — "Compromissos" on a computer (loop 3)
- Version: 4.13.0 (média)
- Date: 2026-12-28
- Pull requests: one, with this file in it: "Phase 57: "Compromissos" on a computer (4.13.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The months ahead: one card, two views, the chosen month at the right | done | `compromissos/page.tsx`, `beside` of `column-chart.tsx` and of `months-around.tsx` |
| "Compras parceladas" as a table; every head sorts | done | `compromissos/plans-table.tsx`; the orders in `src/lib/commitments.ts`, with its test |
| "Todo mês" as a table; it opens by the day; "1 mudou de preço" is a button | done | `compromissos/costs.tsx`; the same file of orders |
| A recurring cost beside the table, from 1280 px; nothing of `EditPane` written twice | done | `usePaneList` in `pane-list.tsx`, which the table of "Lançamentos" uses too |
| The pressed line stays where it was in the window | done | `in-place.ts` |
| Correction 1: the subcategory cut in "Lançamentos" beside the panel | done | `src/app/financas/table.tsx` |
| Correction 2: the page moves 12 px when "Filtrar" opens | done | `globals.css`, for all that stands under its control and dims nothing |
| Correction 3: the amounts of a scale slide | done | they are `data-scale` now, in every chart |
| Correction 4: "Desfazer" after a save in the two dialogs, phone and computer | done | `withUndo` in `edit-dialog.tsx`, used by the dialog and by the panel |
| To record | done | `DECISIONS.md`, seven lines; `docs/REDESIGN.md`, section 11, items 49 to 53, and section 23; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | done | clean; 523 unit tests (518 before) |
| pgTAP | done | 1,886 tests in 35 files, on an empty local database; no SQL changed |

## Checks of this phase

Production build against the local database, invented rows, two invented members, a fixed "today" (2026-12-27), 1440 × 900 where no other size is said. 4.12.0 ran beside it, on the same database. The things broken on purpose, in the checks' own copy, were in twelve sets; the last column says whether the check noticed.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Every amount, word and row of 4.12.0, as strings, with every fold and table open, in nine states: a usual month; no purchase; none open; no recurrence; all paused; one with no value, one variable, one with no day, some that miss a month; a price that went down; a plan older than the records; nothing ahead | 10/10 each | noticed |
| Each of the ten heads, both ways, against an order made by the check, with equal values and lacking ones; the head says its order; the same after a reload, and after leaving and coming back; the other table stays | 20/20 each | noticed |
| "1 mudou de preço" puts it first, a second press puts the days back; the three names of before still work; an order that is none is the first | 10/10 | noticed |
| The two views, by mouse and by keyboard: the month chosen stays, both ways; the chart is 150 px high; the table has twelve months and the whole width, and Escape closes it | 10/10 each | noticed |
| Each of the three reads refused by itself: only its part says so, and "Tentar de novo" brings it | 10/10 each | noticed |
| What the three actions receive from the panel, and from the dialog of a narrower window, byte for byte what the dialog of 4.12.0 sends: nine changes, "Pausar", "Reativar", "Apagar", a new one | 100/100 each | noticed |
| The same recurrence saved three times, with every select changed once, or with none, and after a refusal: the fields say what is saved, only what was changed changes, closing asks nothing | 30/30 each | noticed |
| "Desfazer" of a recurrence puts every value back, from the panel, from the dialog and on a phone | 10/10 each | noticed |
| "Desfazer" of a transaction from its dialog, on a phone and on a computer: a plain one, by card with its bank, an income with who paid, with a subcategory, an instalment | 10/10 for each of the five | noticed |
| "Pausar" and "Reativar": said, undone, and the panel stays on that line | 10/10 each | noticed |
| "Apagar": the focus goes to the line that took its place | 10/10 | noticed |
| "Nova recorrência" at 1440, 1100 and 390 px: its place, saved, said, undone; the panel goes on with the one that was made | 10/10 each | noticed |
| Something changed and not saved, twelve ways out: it asks; staying keeps what was typed; discarding saves nothing; with nothing changed it does not ask | 10/10 for each way and each answer | noticed |
| The pressed line, before and after the panel comes and goes, at the top, the middle and the end, in four widths: 1 px at most, at once and half a second later | 10/10 each | noticed |
| The arrows, Home, End, Enter, Escape; the list is one stop of Tab | 10/10 each | noticed |
| 1024, 1279, 1280, 1366, 1440 and 1920 px, alone, with the panel and with the conversation: nothing sideways, no amount and no head cut, lines of 36 px, the page never under 640 px; from 1440 px a name of 24 letters is whole | 36/36 each | noticed |
| 1440 × 900: eleven lines of each table whole with no scroll; the page is 1.20 screens (1.25 asked) | 1/1 | noticed |
| Names, no id twice, one `aria-sort` for each table, contrast of 4.5 to 1, 200% of text, reduced motion | each | noticed |
| The four corrections: no subcategory cut in six months at 1440 px; "Filtrar" moves nothing at three widths, and a phone still holds its page; no amount of a scale moves in four pages | each | noticed |
| **390 px and a touch screen of 1180 px, beside 4.12.0, point by point**: the page, with those that are over, in another order, with everything open, the dialog of a recurrence, that of a new one | 30/30 pictures equal | noticed |
| Reads of the database: 16, as in 4.12.0, in three addresses; a view, a head and "Ver encerradas" ask nothing | 3/3; 1/1 | noticed |
| The panel in "Lançamentos": the checks of phase 56, whole | all passed, ten rounds | in phase 56 |

A check that counts the rows of 4.12.0 is a guard of the check itself, and was not broken. For the place of a new recurrence it was the whole part that failed, not that line of it.

What they showed, or had wrong, and was put right:

- **The page itself: nothing new was found by these checks once the code was done.** What they found on the way was in the checks: a wait that ended too soon, a name typed twice that the server rightly refuses, rows left by a build broken on purpose.
- **The comparison of pictures allows 2 levels in 255.** 4.12.0 beside itself differs by that much now and then, in the strip of the top behind the veil of a sheet.

### The checks of the phases before

Phases 39 to 55, on the build of this version. What did not pass at once:

- **Checks that described the old page of a computer, and were put right**: they looked for its two charts by their names, for the form of a recurrence in a dialog at 1280 px, where it is the panel now, and counted a notice that is in the document twice and on the screen once. The chart of the months on a computer is now covered by the checks of this phase; those of phases 42 and 47 go on with the phone.
- **Checks that read `data-line`** for the amounts of a scale, now `data-scale` (correction 3).
- **Faults of the run**: the day passed to 28 December in the middle of it, and the app and the database were on two different days; the first pages of a server just started took too long. Run again on one day, all passed.
- **Two false alarms, looked at one by one**: phase 45, 319/320, measured a text that only a screen reader has, and nothing leaves the page; phase 55 has a total written by hand that comes from other rows: the page of the same file is the same text, word for word, in 4.12.0 and here.
- **As in the versions before**: phase 41, 36/37 on what a first screen shows ("Compromissos" on a phone, half a point), and 48/54 twice on the bar of "Lançamentos" of a phone, which phase 53 changed on purpose.

## Where each figure and word is now

| 4.12.0 | 4.13.0, on a computer |
| --- | --- |
| "O que sai da conta nos próximos meses", "Parcelas nos próximos meses" | the two views of "Próximos 12 meses" |
| "Ao todo R$ … até janeiro de 2028" | beside and under the name "Compras parceladas" |
| "Termina antes", "Maior parcela", "Mais a pagar" | the heads "Última", "Parcela" and "Falta" |
| "faltam 3 (R$ 780,00)" | the amount in "Falta"; "faltam 3" in its `title` and for a screen reader |
| "Encerrado" | "encerrada", in "Falta" |
| "Ver as 11 compras", "Ver as 16 recorrências" | gone: every line is in view |
| the way of paying | the `title` of the name, and the panel |
| "subiu de R$ 39,90 para R$ 55,90 em novembro" | "↑ era 39,90" after the name; whole for a screen reader, in the `title` and in the panel |
| "pago em dezembro" | "pago", in the column "Dezembro" |
| "valor fixo", "em média" | nothing, and "média" before the amount; both for a screen reader |

## The other dialogs that edit

The brief asks for this list. Only that of a transaction and that of a recurrence have "Desfazer" after a save. None of the others was changed:

- **With an undo of its own, from before**: "Registros completos".
- **With none**: a note of the board; the limits; a chore (in "Casa" and in "Pendências"); an item of the shopping list; an important date; a reminder (in "Lembretes" and "Adiar", in "Pendências"); a subcategory; an item of a checklist; a city and a tip; a place and a visit; a region of "Onde já estivemos"; a trip, a stop and a booking; a moment; a record and its expiry; the name of a conversation.

## What the pictures showed

781 states at the two sizes (773 in `fase-56`; the eight more are new). No state was missing, no page went sideways, and no page had an error but where the read is refused on purpose. The day had changed since `fase-56`, so the comparison was made with pictures of 4.12.0 taken on the same day.

- **On a phone, no picture of "Compromissos" changed**, but for "Desfazer" beside "Salvo." and "Recorrência pausada.". In "Lançamentos" only "Salvo." did.
- **On a computer** every state of "Compromissos" did, as asked, and the table of "Lançamentos" has "Categoria" further to the right (see Deviations).
- Elsewhere, what differs is the text of "Novidades" and what changes with each run: hours, a drawn moment, a secret link, the order of rows made in the same day.
- Three states of "Lançamentos" need a day with something still to come in December: they were taken with the day of `fase-56`.
- In the tools, kept out of the repository: new states of this page, and two old ones ("Ver as 11 compras", "Ver as 16 recorrências") that on a computer are now the page itself, under the same names.

## Deviations

- **"Categoria", in "Lançamentos", stands further to the right with the panel closed too.** The correction of the subcategory gives each column the width of its words, and the rest to the description, at every width.
- **"Dos meses que vêm, só o que já se sabe." is whole** beside the name of the card; the drawing has it shorter. The brief says that no word is lost. The button says "Ver em tabela", the words of the app; the drawing has "Ver tabela".
- **A missing month keeps all its words** ("ainda não · faltou em 2 de 12 meses"). In a household with one, the column takes room from the names, and one of 24 letters may be cut at 1440 px; it is whole in its `title`.
- **A paused line says "pausada"** after its name, in quiet type, so that the colour alone does not say it.
- **Making a recurrence can be undone too**, which deletes it. The brief asks for the undo of a save.
- **Where the page is too short for the pressed line to stay where it was**, at the end of the list, the page is made longer until the person scrolls.
- **With text at 200%** the tables do not fit beside the rail: the page is that of a phone, as "Lançamentos" is.
- **"Desfazer" sends what the form had when it opened.** If the other person changed the same thing in between, that is put back too.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge. pgTAP is not in CI.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone or iPad, and a real screen reader: what one is told was read from the page.
- Safari and Firefox.
- The page with the owner's own rows: longer names, or more categories, may be cut where the invented ones are not.

## Hosted database

Nothing applied, and nothing read.

## Weight

| | 4.12.0 | 4.13.0 |
| --- | --- | --- |
| Lines under `src/` | 46,159 | 48,115 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 83 (35 SQL, 48 TypeScript) | 84 (35 SQL, 49 TypeScript) |
| Unit tests | 518 | 523 |
| Migrations | 42 | 42 |
| CI jobs | 1 | 1 |
| "Compromissos": JavaScript | 358.3 KB | 368.0 KB |
| "Compromissos": reads of the database | 16 | 16 |
| "Resumo": JavaScript | 362.5 KB | 379.5 KB |

## Anything built that the prompt did not ask for

The undo of a recurrence that was just made, and the shape of the two tables while the page is on its way.

## Questions for the coordinator

1. Which of the dialogs with no "Desfazer", listed above, should have one? What the two have is one line in each: what the form had before.

## Follow-ups for the owner

On the computer, in Finanças, "Compromissos":

1. Press "Só parcelas" and "Tudo o que sai": the month that you chose stays.
2. Press the title of a column to sort by it, and again for the other way.
3. Press a line of "Todo mês": it opens at the right. Save something, and press "Desfazer".
4. On the phone, change a transaction, save, and press "Desfazer" over the page.
