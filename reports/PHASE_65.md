# Phase 65 report

## Header

- Phase: 65 — the album of a trip, the card, and how one page becomes another
- Version: 4.21.0 (média)
- Date: 2026-12-30
- Pull requests: one, with this file in it: "Phase 65: the album of a trip, the card is asked, and how one page becomes another (4.21.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation
- Time: some 25 minutes to build, and 75 to check, photograph and write

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration of the appendix, and its pgTAP tests | done: byte for byte, applied to the local database only | `supabase/tests/trip_photos_test.sql`, 34 tests |
| 1. The card is not suggested | done | `src/lib/launch.ts`, `src/app/financas/novo/new-form.tsx` |
| 2. The album of a trip | done | `src/app/nos/album.tsx`, `album-actions.ts`, `src/lib/trip-album.ts`, `src/lib/album.ts`; the copy to the cover and the deletion of a trip in `src/lib/covers.ts` |
| 3. How one page becomes another | done, and in this version | `src/components/moves.ts` (the constant is `MOVES`), `moves-frame.tsx`, `src/lib/moves.ts`, `globals.css` |
| To record | done | `DECISIONS.md`, six lines; `docs/REDESIGN.md`, items 100 to 102, and section 31; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | clean; 632 of 632 pass | on the agent's machine, and in CI |
| pgTAP | 39 files, 2,009 tests pass | local stack, empty database |

## Checks of this phase

Production build against the local database, invented rows, by the eight rules. 4.20.0 ran beside it where the two are compared.

| What was done | Result |
| --- | --- |
| **What is sent and what is written by a launch, beside 4.20.0**: each way of paying, each card and none, instalments, repeated, incomes, two copies, a recurring cost, an address with a bank | equal, field by field and row by row, 10/10; with no card chosen, no bank |
| **Custom**: four names whose last use says a card | the card is never named nor chosen, and is written empty, 10/10; the fault put in was noticed |
| **Launched twice, the answer lost, offline** | one, one and none, 10/10 |
| **Photos**: 1, 6, 7, 29 and then 3, 30; ten with one that cannot be read, that the server refuses, or whose answer is lost; the row or a file refused; offline; both members at once with 27 there | never a row without its files nor a file without its row, never over 30, and what stays out is counted, 10/10; the fault was noticed |
| **"Usar como capa"**: the photo deleted after, the cover changed after, "Desfazer", twice, pressed twice | 10/10, with the files of the city's cover untouched; the fault was noticed |
| **A trip deleted**, also with a file that no row names | nothing of it is left, and the other trip is whole, 10/10; the fault was noticed |
| The export with an album; who is no member; caption, the "⋯", the question before deleting | 3/3, the last three 10/10 |
| A trip to come, under way and done, with 0, 1, 7 and 30, and its page of photos, at the six sizes | 3/3; nothing goes sideways |
| **Motions**: a photo that grows (trip, city, place, tip), none to grow, area, tab, link back, month, save, Ctrl, reduced motion, pressed twice, a menu, a sheet, the conversation, the line at the foot; on a phone and on a computer | 3/3: one motion each, 240 or 120 ms, never a blank head, one height, no name left |
| **Back and forward**, by the browser and by the app | nothing moves, and the line pressed is where it was (2 px at most), 3/3 |
| `MOVES` off | no motion is asked for anywhere |
| Reads of the database | a trip 20 → 21 done or under way, 16 → 17 to come; no other page of 25 has more |
| From the press to the page, on a phone, middle of ten | a trip 82 → 105 ms; "Finanças" 340 → 356 ms |

What the checks showed, and was put right before the merge:

- **A press during a motion was lost.** The browser gives it to the page as a whole while a page moves. The motion now ends, and what is under the finger is pressed.
- **With no connection, sending photos left the trip for the error page of the browser**, as the page was read again at once. It is read when the connection is back. The photos of a tip and of a visit had the same fault, by the same code.

Of the phases before, once each: the groups of a launch and its editing (39, 48, 56, 64 and the common flows), of the photos and the undo (61, 62, 64) and of the bars (41). They pass, but for what this phase changed (the list of parts of a trip has "Fotos", the bar of one to come has "Adicionar fotos", custom has no bank), and for what fails in 4.20.0 too, or is named in the report of phase 64. Of 41, "make" was not run in 4.20.0: its launch and reminder look for the forms of before phases 63 and 64. Each page of a shared part was opened once at the two sizes: 28 pages. The states were photographed (14 of each size, and a photo growing, in `fase-65`) and looked at.

## Deviations

- **No flag was turned on.** The brief says `experimental.viewTransition`; the guide installed with Next.js 16.3.8 says that view transitions need no configuration, and they work without it. So nothing else changed by a flag.
- **The room left is one sentence under "Fotos"** ("Cabem mais 16."), also when there is plenty of it.
- **"Mais detalhes" of a new transaction says "Subcategoria e repetir"** also with a card, as the card is no longer in it.
- **The large photo is cut square while it grows**, and has its round corners when it stops, on a computer.
- **A page takes about one frame more to come** (the last line of the table): the browser first takes its picture of the page that leaves. The brief leaves the motions out for "a slower first part of a page". This was read as a delay that a person can notice, and they stayed in. It is the one point where the coordinator may read otherwise.
- **The lock on the way back could not be shown to be needed**: with it taken out nothing moved either, as React asks for no motion in a move through the history. It stays, as the brief asks for two.

## For the owner: what to look at on the iPhone

1. Open a trip from "Viagens": its photo should grow to the top, with no blank and no jump.
2. Go back with the finger from the edge: only the iPhone's own motion should be seen, and the list should be where it was.
3. In a trip already done, "Adicionar" with ten photos at once, and "Tirar foto".
4. Open a photo, "Usar como capa", then "Desfazer" at the foot.
5. Press two things of the bar at the foot, one right after the other: the second should win.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, types, unit tests and build, on the pull request, before its merge. pgTAP is not in CI.
- On production: nothing was opened, called or saved.

## Not verified

- **A real iPhone, and Safari**: the five lines above. only Chrome was seen.
- That the table of the hosted project is the one of the appendix: it was not read.
- With the constant off, the pages were not compared picture by picture with 4.20.0: only that no motion is asked for.

## Hosted database

Nothing applied, and nothing read. The owner had the one migration applied before the phase.

## Weight

| | 4.20.0 | 4.21.0 |
| --- | --- | --- |
| Lines under `src/` (`.ts`, `.tsx`, `.css`) | 55,776 | 56,603 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 101 (38 SQL, 63 TypeScript) | 104 (39 SQL, 65 TypeScript) |
| Unit tests | 624 | 632 |
| Migrations | 45 | 46 |
| CI jobs | 1 | 1 |

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

None.

## Follow-ups for the owner

- Look at the five lines above. If a motion is not good on the iPhone, `MOVES` in `src/components/moves.ts` turns all of them off.
