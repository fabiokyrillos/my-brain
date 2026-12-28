# Phase 58 report

## Header

- Phase: 58 — "Hoje" (loop 3)
- Version: 4.14.0 (média)
- Date: 2026-12-28
- Pull requests: one, with this file in it: "Phase 58: "Hoje", what is yours first (4.14.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The order of a phone, two columns, three columns | done | `src/app/today-grid.tsx`, `src/app/page.tsx`, the variant `trio:` in `globals.css` |
| The line of money, with the words of "Resumo", and the eye | done | `src/app/money.ts`, `src/app/money-card.tsx`, `moneyLine` in `src/lib/account.ts` |
| "Para você", and what is with the other in one line | done | `src/lib/today.ts`, `PersonFold` in `src/components/fold.tsx` |
| One tone for what is late, in Hoje, Casa, Lembretes and Pendências | done | `src/lib/late.ts`, `Lateness` in `src/components/block.tsx` |
| The clock that puts off, in the four pages | done | `src/lib/put-off.ts`, `src/app/put-off.ts`, `src/components/put-off.tsx` |
| The trip that is near | done | `src/app/trip-card.tsx`, `nearestTrip` in `src/lib/today.ts` |
| "Mural", "Próximos dias", "Vencimentos", "Registros" | done | `src/app/board.tsx`, `src/app/page.tsx`, `src/app/lar/expiries.tsx`, `src/app/registros/latest.tsx` |
| "Desfazer" after the save of a note, a reminder and a chore, changed or new | done | `before` in `src/app/lembretes/fields.tsx`, `src/app/lar/chore-fields.tsx` and `src/app/board.tsx`; `new-reminder.tsx`, `new-chore.tsx` |
| To record | done | `DECISIONS.md`, eight lines; `docs/REDESIGN.md`, items 54 to 60, and section 24; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | done | clean; 537 unit tests (523 before) |
| pgTAP | done | 1,886 tests in 35 files, on an empty local database; no SQL changed |

## Checks of this phase

Production build against the local database, invented rows, two invented members, a fixed "today" (2026-12-28, a Monday, where no other day is said). 4.13.0 ran beside it, on the same database. Each check ran ten times or more; the things broken on purpose, in the checks' own copy, were in ten sets, and the last column says whether the check noticed.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Every thing that "Hoje" of 4.13.0 shows, and its place now, for each member: a full day; a free one; only the other's things; nobody's turn known; late by 1, 7, 8, 15 and 16 days | 10/10 each; **nothing without a place** | noticed |
| A private reminder of one is never read by the other | 10/10 each | not broken: it is a rule of the database |
| The order of "Para você", its count, and the line of the other with its count and its list | 10/10 each | noticed |
| One tone in Hoje, Casa, Lembretes and Pendências, for each number of days late and for an hour of today that has passed | 10/10 each | noticed |
| The label, the amount, the tag and "N pedem atenção", as strings beside "Resumo" and Finanças: "folgado", "justo", "negativo", no verdict, a missing statement | 10/10 each | noticed |
| No transaction, and who is not a member: no card, and for the second no read either; each of the three reads refused | 10/10 each | noticed |
| Hidden: the amount is nowhere in the document nor in what the page receives, after a reload, a tick and coming back; another device still shows it | 10/10 each | noticed |
| To put off, by each choice, a reminder and a chore: on a Sunday, a Monday, a 31st, a 1st of January, and at 23:55 of a 31st | 10/10 each | noticed |
| Today, a day that passed and one more than a year ahead are refused, by the form and by the server; a reminder that repeats has no clock, and the server refuses it too | 10/10 each | noticed |
| A chore put off and then done counts its next day from the day it was done; one column is written; pressed twice, it is put off once; offline, it says so and the line stays | 10/10 each | noticed |
| "Desfazer" puts the very value back; after somebody else's change it says "Mudou depois disso. Não desfiz." | 10/10 each | noticed |
| The message of a reminder: claimed again when its new hour comes, and not after the undo | 10/10 each | noticed |
| The keyboard and the names: circle, title and clock are three controls; the order is the one that is seen; where the focus goes after each leaves the list | 10/10 each | noticed |
| "Desfazer" after the save of a note, a reminder and a chore, changed and new | 10/10 each | noticed |
| The first screen at 390 × 844, with five lines and a trip: the money and four lines whole, "Mural" before the end of the screen; the whole page 2.10 screens with the data of `fase-57`; 1440 × 900 with nothing to scroll | 10/10 | noticed |
| 320, 390, 430, 768, 1024, 1180 by touch, 1280, 1440 and 1920 px; the conversation docked; 200% of text; a title of 120 letters; twenty-six things; reduced motion; contrast on `sun` | 10/10 each | noticed |
| Casa, Lembretes and Pendências beside 4.13.0, line by line: only the tone, its words, the clock and "Desfazer" differ | 10/10 each | noticed |
| The time to the first part, in the stream of the server's answer, 60 rounds turned about: 37 ms in 4.13.0; without the money 37 ms, and with it 40 to 42 ms | see below | noticed |
| Reads of the database: 11 in 4.13.0, 18 now; three are the money, read after the page's own | counted | noticed |

Of the 139 kinds of line that these checks have, the ten sets made 99 fail. The other 40 are guards of the check itself, stood after a line that had already stopped its part, or were not broken: that the other's private reminder is never read, that nothing is written offline, that a second press writes once, and that another device still shows the amount.

What they showed, and was put right:

- **The first part was slower than in 4.13.0**: 47 ms beside 38. Three things made it so. The money, the heaviest read of the page, went together with the page's own reads: it goes after them now. Each line carried the form of its dialog: it is made when the dialog opens, and the document went from 202 to 165 KB. And `localParts` made a new formatter of dates on each call, about 8 ms of a page: one is kept for each time zone, in every page. What is left with the money is the work of asking for it.
- **The page of a phone was too long** (2.54 screens): lines, gaps and notes are closer.
- **The name of the thing was cut** in the sheet "Adiar", and the clock stood lower than the pencil in "Lembretes".
- **The check of what lies over another saw only whole blocks**, and noticed no fault. It compares now every word of a line with the others and with the icons, and ran ten times again: nothing in the app.
- **Faults of the checks, and not of the app**: several notes made at once were behind "Ver os N recados"; two reminders claimed at the same moment by parallel checks hold each other, as the function skips a row in use, and that check runs alone now; and a reminder of 00:01 is rightly late of its hour.

### The checks of the phases before

Phases 39 to 57, on the build of this version. What did not pass at once:

- **A real fault, put right**: with the text at 200% at 320 px, "Casa" and "Pendências" went sideways, because the words of being late never wrapped. They stay together, and wrap only when they are longer than the line. The checks of this phase have that size now too, ten of ten.
- **Checks that described the old "Hoje", and were put right**: "Para hoje"; "Nova nota" and its pill on a phone, where it is "Recado" beside the title; the notes after the third, which are behind "Ver os N recados".
- **Faults of the run**: old versions that were not built, a folder that lacked, rows left by another check, two days at once. Run again by themselves, all passed.
- **As in the versions before**: phase 45, 319/320, a text that only a screen reader has; phase 55, a total written by hand; phase 41, 36/37 and 48/54 twice.

## Where each thing is now

| 4.13.0 | 4.14.0 |
| --- | --- |
| "11 coisas para hoje e 2 datas nesta semana." | only for a screen reader; the count of the person stands beside "Para você" |
| "Para hoje", with both people's things | "Para você"; the chores of the other's turn in "Com Otávio · 5 tarefas da casa", which opens in place |
| "Casa · atrasada há 2 dias", in red with a triangle | "Casa · há 2 dias", in the tone of how late it is |
| "vez de …" | the line of that person; in "Próximos dias", "com você" for the one who looks |
| "Ver lembretes" | "Lembretes", beside "Próximos dias"; when nothing comes in seven days, the area in the rail or in "Conta e mais" |
| "E mais 4 nestes 7 dias." | "Ver mais 4", which opens them |
| "Nada nos próximos 7 dias." | nothing: a part that is empty is not there |
| The calendar date of what expires | the row says when, in days; the date is in "Casa", "Datas", and in the record |
| Every open note | the three latest, and "Ver os 5 recados" |
| The tiles of "Registros" | gone; the kind is in the words |
| "Retomar a conversa" | stays: see Deviations |

## What the pictures showed

`fase-58` has 825 states at the two sizes, 44 of them new, and `fase-57` had 781; none is missing, none scrolls sideways, and no page had an error. 705 are the same as before in everything that is counted. Point by point, what differs outside "Hoje" is:

- **Meant**: "Tarefas", "Lembretes" and "Pendências" (the clock, the tone and its words), the sheet "Adiar", "Novidades", the version in the rail and in "Conta e mais", and the conversation of a computer, which has "Hoje" behind it.
- **What changes by itself**: the moment drawn in "Para lembrar" and in the jar, the hour in "Novo registro", the secret of the calendar, the map's drawing, and a picture taken in the middle of a movement.

Four states were not taken at first, at the two sizes. Three of "Lançamentos" need another day of the month, and were taken with the 27th as today, as in the phases before; the money still waiting needed another way of being taken. One of "Compromissos" was taken before its list was read again; taken twice more, it is as it was.

## Deviations

- **"Retomar a conversa" stays.** The button of the conversation opens the one under way, one with an answer not seen, or one used in the last 30 minutes, and else a new one; the row leads back to an older one and offers an example. The brief asks to keep it in that case.
- **The ground of the notes is the token `note`**, which they had: there is no `sun-soft`.
- **The clock is on what is of today or before**, in the four pages, and never on a reminder that repeats. In "Pendências" it stands beside "Editar", in the place of what "Adiar" did there, which was to open the dialog.
- **"Lembretes" says "há N dias"** beside the day, so that the tone is never said by the colour alone; "Casa" keeps "atrasada há 2 dias".
- **Without a verdict for want of a usual income**, the tag is "Renda ainda sem previsão"; "Resumo" says it in a longer sentence.
- **At 1024 px the trip has a row of its own**, and the page is 1.15 to 1.26 screens.
- **When the trips cannot be read**, one quiet line says so, in the place of the card.
- **The page asks for five light reads more** besides the money: the members and who always does each chore (for the dialog that a title opens now), the trips, and whether there is any transaction at all, so that the card never appears late nor leaves an empty place.
- **The order for the keyboard on a computer rests on `reading-flow`**, which Chrome and Edge have. Safari and Firefox go in the order of a phone, which is complete, but is not the one that is seen.
- **`src/lib/time.ts` was touched** only to keep a formatter; its answers are the same.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge. pgTAP is not in CI.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone or iPad, and a real screen reader: what one is told was read from the page.
- Safari and Firefox.
- A message sent by WhatsApp: what was checked is that the database gives the reminder again, or does not.
- The page with the owner's own rows.

## Hosted database

Nothing applied, and nothing read.

## Weight

| | 4.13.0 | 4.14.0 |
| --- | --- | --- |
| Lines under `src/` (`.ts`, `.tsx`, `.css`) | 47,134 | 48,027 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 84 (35 SQL, 49 TypeScript) | 87 (35 SQL, 52 TypeScript) |
| Unit tests | 523 | 537 |
| Migrations | 42 | 42 |
| CI jobs | 1 | 1 |
| "Hoje": JavaScript | 308.0 KB | 316.6 KB |
| "Hoje": the document | 129 KB | 165 KB |
| "Hoje": reads of the database | 11 | 18 |

## Anything built that the prompt did not ask for

The formatter of dates that is kept, for the time of the first part.

## Questions for the coordinator

1. "Hoje" of a computer in Safari or Firefox has the keyboard in the order of a phone. Is that enough, or should the document be written in the order of a computer there?

## Follow-ups for the owner

In "Hoje", on the phone:

1. Press the clock of a line and choose "Amanhã". Then press "Desfazer".
2. Press "Com …" under the list to see what is with the other person.
3. Press the eye of the money: the amount goes from this device only. Press it again to see it.
4. Press the title of a reminder: it opens there, to be changed.
