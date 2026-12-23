# Phase 10 report

## Header

- Phase: 10 — finishing touches on Casa, the conversation, the jar and the month
- Date: 2026-12-23 (UTC)
- Pull requests: #516 Casa and the conversation; #517 the jar; #518 the month's comparison and the small fix; #519 the conversation's panel stays closed (a fault found by the table); and the one that adds this file
- Commit on `main` after the merge of #519: `ea03a300`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. Casa: the count of stopped chores is the last row of "Agora" | done | `src/app/lar/`; also with "Nada para agora.", at 320 and 1280 px |
| 2. The conversation: bubbles, the bold figure, the chip to the month, times, the bubble that waits, head, titles, field, hint | done | `src/components/messages.tsx`, `talk-panel.tsx`, `src/lib/talk.ts` with its tests |
| 3. The jar keeps its secret | done | `src/app/nos/jar.tsx`, `partsOf` in `src/lib/moments.ts` with its tests |
| 4. A month beside the month before and the same month a year before | done | `comparisons` and `comparedWords` in `src/lib/finance.ts` with their tests; `src/app/financas/page.tsx` |
| 5. Waiting photos cleaned once a day | done | `isFirstOfMorning` in `src/lib/time.ts` with its test; the route run at 07:58, 08:02 and 08:05 |
| `CLAUDE.md` under 80 lines, `DECISIONS.md` | done | 79 lines; one line per decision |
| Lint, types, `npm test`, build, pgTAP | done | clean; 117 pass; 306 pass on a database made from nothing |

## The fault to guard against

Production build, local Supabase, invented rows, each save and page delayed by 40 to 240 ms, a stand-in for the model. Computer width of 1440 px unless said. "Closed" and "open" are the state of the conversation. Unless a note says otherwise, every row was run on the code of #519, without a reload.

| What was done | Closed | Open |
| --- | --- | --- |
| Casa: chores that change the count in "Agora" | 10/10 | 10/10 |
| An answer after 1 s, in the place of its waiting bubble; bold figure; the chip opens the month, with the same figure | 10/10 | 10/10 |
| The same after 5 s | 10/10 | 10/10 |
| The same after 25 s | 10/10 | 10/10 |
| The same on a phone (390 px), after 1 s and after 5 s | 10/10 each | the sheet covers the page |
| A title of sixty characters, the same in the head and in the list | 10/10 | 10/10 |
| A new conversation | 10/10 | 10/10 |
| A paper ticked leaves the months, "Para lembrar" and "Rever o ano", is in the jar, and the drawing counts it | 10/10 | 10/10 |
| "Desfazer" on the page | 10/10, see note 1 | 10/10 |
| "Tirar do potinho", and its "Desfazer" | 10/10 | 10/10 |
| A moment saved in a month keeps the invitation away, also after it goes into the jar | 10/10 | 10/10 |
| Finanças: a transaction saved in the month changes the figure and its two lines | 10/10 | 10/10 |
| Finanças: one saved in the month before changes the first line only | 10/10 | 10/10 |

The table of the phases before (ten saves, an undo, five saves by the conversation while on another page, five while the page is changing) was run again on every page, closed and open: all pass. Closed: Hoje, Finanças and Casa on #519; Nós, Lembretes and Pendências on #518. Open: Nós, Lembretes and Pendências on #519; Hoje, Casa and Finanças on #518.

**Three runs failed on the way.**

1. "Desfazer", closed: 9/10 once. The undo was saved at once, but the page showed it some 8 s later. Repeated with every request timed: the local server had stopped answering anything, even `/login`, while ten test windows of another script got their answers and opened ten months in the same instant. With one and with two answers at a time, 120 undos of 120 showed in at most 0.5 s and the server never stopped; with ten, 60 of 60 in at most 1.4 s. The row was then run by itself: 10/10. It is put down to the load of the test, not to the app.
2. The count of Casa, open: 9/10 once, while the closed run changed the same chores. Run one at a time: 60/60.
3. The panel, closed as an answer renewed the page, came back by itself: 3 times in 12. This one was a fault of the app, there since phase 8A, and #519 corrects it: 0 in 40.

## Deviations

- **#519 was not in the prompt.** It is one line, and the table could not be called clean without it.
- **On a whole month the totals take the full width of Finanças**, above the categories, so that the two figures fit side by side with their lines. Other periods keep their two columns.
- **A line without a comparison still names the other month**, or the two lines would say the same thing.
- **A year is written when it is not the month's own**: January is compared with December of the year before.
- **On its last day a month still counts as under way**, and a shorter month is compared with all of its days.
- **"Sem registros" is judged for each figure**: a month with spending and nothing received says it under "Recebido" only.
- **A photo that waited for more than 24 hours is no longer read**, though its file may stay until the next morning. Without this, cleaning once a day would have let old photos go on a new visit.

## Verified, and where

- On the agent's machine, on the production build:
  - the table above;
  - the comparison against figures made separately in SQL; a month under way, day for day, with a temporary build whose records were complete until December (not committed); a month with none before it, a future month, a whole year;
  - Finanças, the conversation and the jar at 320, 390 and 1280 px and with text at 200%; the conversation and the jar by keyboard; the waiting dots still under reduced motion;
  - the cleaning of photos with a moved clock: only at 08:02, and only the photo of 30 hours.
- In CI: lint, type check, unit tests and build, green on the four.
- On production, signed out, after #519: `/login` and the manifest 200; `/`, `/financas` and `/nos` 307 to `/login`.

## Not verified

- Anything signed in on production: nobody signed in.
- The real model: whether it marks one figure between `**`, as the prompt asks. When it does not, the answer is plain text.
- A real phone and a real screen reader.
- The cleaning of photos by n8n's real schedule. It counts on a run between 08:00 and 08:04; a day without one is cleaned the next day.

## Hosted database

Nothing applied. The phase has no SQL.

## Weight

- Lines of code under `src/` (TypeScript and CSS, without the generated types): about 22,600.
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 21 (9 SQL, 12 TypeScript).
- Files in `supabase/migrations`: 13, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- The correction of #519.

## Questions for the coordinator

- An answer of the conversation that was not seen takes the line at the foot of the page, and with it the "Desfazer" of what was just done. It is so by design since phase 8A, and the thing can still be put back where it is. Should "Desfazer" stay until the next action?

## Follow-ups for the owner

- The records are complete until June 2026, so every later month says "sem comparação · registros incompletos". The comparison appears by itself for the months that `RECORDS_COMPLETE_UNTIL`, in `src/lib/finance.ts`, comes to include, once their statements are imported.
