# Phase 71 report

- Phase: 71 — cleaner Compromissos, Tarefas and Lembretes
- Version: 4.30.0 (média)
- Date: 2026-12-31
- Pull requests: one, with this file in it
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

| On a phone, 390 px, the same invented data | 4.29.0: amounts, words, height | 4.30.0 |
| --- | --- | --- |
| Compromissos, "Parcelas" | 45; 447; 2,498 px (one page with both) | 5; 61; 844 px, which is one screen |
| Compromissos, "Todo mês" | the same page | 12; 91; 1,144 px |
| Tarefas | 0; 117; 1,412 px | 0; 57; one screen |
| Lembretes | 0; 68; one screen | 0; 53; one screen |

Requests to the database, before and after: Compromissos 14 and 14, Tarefas 12 and 12, Lembretes 6 and 6, Hoje 19 and 19, Resumo 21 and 21.

| Ten invented months: how many have the map | 320 px | 360 px | 390 px | 430 px |
| --- | --- | --- | --- | --- |
| Short names, 4.29.0 → 4.30.0 | 3 → 8 | 3 → 9 | 4 → 10 | 4 → 10 |
| Longer names | 2 → 9 | 3 → 9 | 4 → 10 | 4 → 10 |

The widths between 320 and 430 px: the server does not know the width, so the page carries each arrangement of the six blocks with the least width that it needs, and the CSS (`@container`) shows the first that fits. The list comes only when none does. One largest category of 59% over others that are alike and have long names still gives the list up to 390 px.

| Part | Status | Evidence |
| --- | --- | --- |
| A. The map fits more often | done | `src/lib/where-map.ts` with its test; `where-look.tsx` |
| B. Compromissos on a phone | done | `months-panel.tsx`, `in-two.tsx`, `plan-list.tsx`, `cost-list.tsx`; `src/components/ring.tsx` |
| C. Tarefas | done | `chores.tsx`, `chore-lists.tsx`; `quiet-line.tsx`, `people.tsx`; `choreDays` in `src/lib/chores.ts`, with its test |
| D. Lembretes | done | `reminder-lists.tsx`; `short` in `src/lib/reminder-days.ts`, with its test |
| Records | done | `CHANGELOG.md`, `DECISIONS.md`, `CLAUDE.md` (79 lines), `docs/REDESIGN.md` section 39 |

The colours of the two: the first member has `sun` (yellow), the second `place-2` (lilac), by the order of the members. The letter in ink on them has 11.0:1 and 11.7:1; the parts of the bar have an edge of 4.1:1 or more.

## Everything that these pages showed is still reached, on a phone

| Before | Now | Presses |
| --- | --- | --- |
| What leaves in the next month; in each of the twelve | the panel; its bar | 0; 1 |
| The parts of a month ("Ainda vence", "Previsto"), the usual income | "Resumo" of that month, by the amount, and its sheet | 2 or 3 |
| The months as a table; the chart of the instalments alone, and its amount of each month | the computer only, as the brief asks | — |
| What is left of all purchases, and until when | the head of "Parcelas" | 0 |
| A purchase: paid of how many, a month, the last month | its ring and its line | 0 |
| A purchase: how many are left, the amount left, its instalments, "Excluir" | its sheet | 1 |
| The three orders; the ended ones | the small button; "Ver as encerradas" | 1 |
| Every month: the average, how many are paid, what was already paid | "Todo mês" | 1 |
| A cost: day, amount, paid or not, price that changed | its line; paid is a tick; a price that fell is in its dialog | 1; 2 |
| A cost: category, method, fixed or not | its dialog | 2 |
| All of them; the paused; a new one | "Ver as 12"; "Ver a pausada"; the "⋯" of the top | 2; 2; 2 |
| Chores of today and late, one's own and the other's | the list of today, with the letter | 0 |
| The next seven days | the strip | 1 |
| "costuma ser você", "vez de …"; to put off; to edit; "Registrar como feita" | the sheet of the name; its "Editar" | 1; 2 |
| Stopped for more than 15 days; every chore; the inactive | the quiet lines; "Ver inativas" | 1; 1; 2 |
| "Feitas", who did each, "Desfazer" | the line "Feitas" | 1 |
| The division, 30 days; 12 months; by chore | the line; its sheet | 0; 2; 1 |
| A reminder: when | its line, in short; the whole moment in its sheet | 0; 1 |
| That it repeats and how often; that it is of the two | the one icon; the sheet says both | 0; 1 |
| To put a reminder off, or edit it | its name | 1; 2 |
| How many are in each group | no more, as the brief asks | — |

## Checks: production build, local database, `demo.sql` and invented rows

| What was done | Times | Result |
| --- | --- | --- |
| Figures of Compromissos against the same functions called by hand: a purchase with one month to go, one over, one ending in two years; a cost with a fixed amount, by average, with a price that rose, not launched, with no day, paused; as Helena and as Otávio | 3 | pass |
| A chore ticked from the list and "Desfazer": one completion each, the day, the dots and the division follow | 10 | pass |
| A reminder put off from its name and back, with its hour | 10 | pass |
| A chore ticked before its day, put off, registered for the other, each undone | 3 | pass |
| `#todo-mes`, `parte=todo-mes`, the address of before, and so those that "Pede atenção" and the assistant give, open "Todo mês"; the arrow comes back to it, and then to "Resumo" | 3 | pass |
| The sheets of the division and of every chore stay open when the period or the inactive ones change the address; Escape leaves the sheet and not the page | 3 | pass |
| The other sees nothing private in Lembretes, both ways | 3 | pass |
| Each of six reads failing alone | 2 | pass |
| 320, 390, 768, 1280, 1440 px, 390 with text at 200%: nothing beyond the page, no error in the console | 3 | pass |
| The answer of the server held back 0, 300, 800 and 2,500 ms: no layout shift | 1 | pass |
| Broken on purpose: an undo that does nothing, a wrong sum, `#todo-mes` not read | 1 | each was caught |
| Fifteen pages that were not to change, 390 and 1440 px, point by point against 4.29.0 | 1 | the same, but for the version, the letters of Hoje in their colours, and the map |
| Keyboard on Tarefas; WebKit on the three pages | 1 | pass |
| Lint, types, `npm test` (722), pgTAP (2,162), build | | pass |

Put right while checking: the ring of a purchase stood outside the margin; the first run of the checks said "passed" with nothing checked, as it could not sign in, and now says so.

## Deviations

- "Faltam R$ …" is added up in cents by `stillOwed`, with a test, from the purchases under it. The sum on a computer, unchanged, is of everything already launched from the next month on, and is larger when something that is no instalment is launched ahead.
- On a computer, a chore and a reminder are edited in a dialog, and no longer beside the list; and the clock is still on a line under the mouse or the focus, as the line is that of Hoje.
- With text at 200%, a long name is cut in its second line, as in Hoje; its sheet has it whole.
- The year of a last instalment is "até nov 28", as in the drawing.

## Not verified

- A real iPhone.
- Production, beyond the state of the deployment.
- The owner's own categories: how often the map fits depends on their names and shares.

Hosted database: nothing applied and nothing read. No dependency, no migration, no setting changed. Not asked for: nothing.

Time: about 45 minutes, from 22:23 by the clock of the machine, building and checking.

## Questions for the coordinator

- Should the computer say "Faltam" by the same sum as the phone?
- Does "até nov 28" read as a day? "até nov 2028" has room.

## For the owner, on his iPhone

1. Open Finanças, "Compromissos": press a bar, then the amount, and come back with the arrow.
2. Press a purchase with its ring; then "Todo mês", and see whether what asks for something is first.
3. Open Casa: press another day, tick a chore and undo it; press the name of one to put it off.
4. Press the yellow and lilac line, and change to 12 months.
5. Open Lembretes and press a name.
6. In "Resumo", see whether the map is there in more months.
