# Phase 69 report

- Phase: 69 — a cleaner Hoje
- Version: 4.28.0 (média)
- Date: 2026-12-31
- Pull requests: one, with this file in it
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

| Measure, on the same invented day, Helena | 4.27.0 | 4.28.0 |
| --- | --- | --- |
| Words on the page of a phone, 390 px | 241 | 77 |
| Its height | 1,766 px | 881 px |
| Words on a computer, 1440 px | 244 | 79 |
| Requests to the database for the whole page | 23 | 19 |
| The whole answer, production build and local database, median of 20 (9th decile) | 56 ms (70) | 57 ms (64) |

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The head | done | `src/components/night.tsx`, used by "Entrar" too, whose pictures are the same to the pixel; `sunOf` in `src/lib/today.ts` |
| 2. One list, and seven days | done | `inDays` with its test; `src/app/(hoje)/days.tsx`, `thing-row.tsx`; `NameToPutOff` |
| 3. The two tiles and the paper | done | `money-card.tsx`, `trip-card.tsx`, `board.tsx` |
| 4. What leaves Hoje | done | five files deleted; the dot of "Conta", "Nova", "Retomar: …" in the panel |
| 5. On a computer | done | `layout-parts.tsx`; the bar of 56 px stays over the night |
| Records | done | `CHANGELOG.md`, `DECISIONS.md`, `CLAUDE.md` (79 lines), `docs/REDESIGN.md` section 37 |

## Everything that Hoje showed is still reached

| Before | Now | Presses |
| --- | --- | --- |
| Reminders, chores and dates of today, "Para você" | the list, on today | 0 |
| Demands late or of today | the same list | 0 |
| "Ver as N abertas", and "N demandas abertas" when none was due | a phone: "Conta", "Trabalho"; a computer: the rail | 2; 1 |
| "Próximos dias": reminders, chores and dates | the day in the strip | 1 |
| What of them falls on the 8th day (today and seven more) | "Lembretes" by "Conta", or "Casa" | 2; 1 |
| "Vencimentos", up to the seventh day | the list, on its day; an expired one on today | 0 or 1 |
| "Vencimentos" further off, inside their warning | "Casa", "Datas" | 2 |
| The clock to put off | a phone: the name; a computer: on the line, under the mouse or the focus | 1 |
| Edit a reminder or a chore | the name, "Editar"; one that repeats opens its edit at once | 2; 1 |
| Kind, company, whose turn, how many years a date makes | the icon says the kind; the rest is where the thing is | 1 or 2 |
| What is with the other | "Otávio tem 2" | 1 |
| Money: words, amount, eye, the way to "Resumo" | the tile | 0 |
| "N a ver" | the tile, when the state is good; else "Resumo" | 0; 1 |
| The trip that is near, with its photo | the tile, with no photo; the photo is in the trip | 0; 1 |
| The board, whole | the latest note; the others by pressing the paper; the ticked ones there | 0; 1; 2 |
| The two latest records | "Registros", by "Conta" or the rail; or the search of it | 2; 1 |
| "Retomar a conversa" | the round button; when that opens a new one, "Retomar: …" in it | 1; 2 |
| The line of the news | a dot on "Conta", and "Novidades" there, with "Nova" | 2 |

## Checks: production build, local database, `demo.sql`

| What was done | Times | Result |
| --- | --- | --- |
| Unit tests of the days (late, today with an hour and without, the 7th and the 8th, the other's chore, a demand with no day, what expires today) and of the sun | | pass |
| Tick a reminder, a chore and a demand, and "Desfazer": once in the database, the row, the dots and the sun follow | 10 each | pass |
| Put off, edit and their undo; "Voltar" leaves the sheet; a chore ticked ahead; the board: new, cut, whole, tick, put back, ticked ones | 3 | pass |
| All done: the sun laughs, "Ver o que foi feito", one put back | 3 | pass |
| Broken on purpose: the undo of a reminder writes nothing, chores done are not read, the sun counts dates | 1 | the checks fail, as they should |
| 320, 390, 768, 1280, 1440 px, 390 with text at 200%: nothing passes the edge, the amount is whole | 3 | pass, after two faults put right |
| Days pressed: no request. Another day while the page is open: read again | 3; 1 | pass |
| Each of the eight reads failing alone: said in its place, the rest stands | 3 | pass |
| The answer held 0, 300, 800 and 2,500 ms: the head stays where it was | 3; 2,500 once | pass |
| As Helena and as Otávio: nothing private of the other | 3 | pass |
| The colour over the page, by its `meta`: night at the top, paper once scrolled | 2 | pass |
| The tile of the money: "Mês negativo" with an amount over a million at 390 and 320 px, whole; a good month, "3 a ver", which leads to "Pede atenção" | 1 | pass |
| WebKit, 390 px: tick, undo, the sheet. "Entrar", Casa, Lembretes, Trabalho, Pendências, Conta, Finanças, Nós, Novidades opened, 390 and 1440 | 1 | pass |
| Lint, types, `npm test` (702), pgTAP (2,162), build | | pass |

Put right while checking: at 320 px the tiles stood side by side; with text at 200% the seven days ran over one another, and now the strip scrolls; a part that could not be read had a large red box in the list, and is now a line. pgTAP failed once, run over the data of the demonstration; on a clean database it passes.

## Deviations

- Every late thing has the dot of late, from the first day; in the drawing it was from the eighth.
- What expired stays last of its day however late: it is no task.
- When the state of the month is not good, "N a ver" is not said: one thing at most.
- "Tudo feito por hoje" may stand under a date or something expired, which have nothing to tick.
- Once one is put back from "Ver o que foi feito" that list closes, as not all is done.
- The sun comes with the page, not in the frame shown while it loads, as its height is not known yet. When reminders, chores or work cannot be read there is no sun.
- The opened board has a button "Fechar o mural".
- With no note, "Concluídos (N)" stands beside "Deixar um recado": the ticked ones would have no other way in.

## Not verified

- A real iPhone, and the app opened from the Home Screen: the bar of the hour was looked at only by the value of its `meta`, not by what iOS draws.
- Production, beyond the state of the deployment. The times above are of this machine.
- A month of real use: the owner's days may hold more than those of the demonstration.

Hosted database: nothing applied and nothing read. No dependency, no migration, no setting changed. Not asked for: nothing.

Time: about an hour, from 18:54 by the clock of the machine: some 35 minutes to build, some 25 to check.

## Questions for the coordinator

- A shared reminder ticked by the other makes the sun of both go up, as a reminder does not keep who ticked it. To count only one's own needs a column: is it worth it?

## For the owner, on his iPhone

1. Open the app from the Home Screen: the night goes up behind the hour. Scroll: the hour and the battery must stay readable.
2. Tick something and look at the sun; tick all, and then "Ver o que foi feito".
3. Press a name to put it off, and drag the sheet away.
4. Press another day, and come back to today.
5. Open the board by its paper, and close it.
