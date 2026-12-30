# Phase 65.3 report

- Phase: 65.3 — a photo grows out of its square, and goes back into it
- Version: 4.21.3 (pequena)
- Date: 2026-12-30
- Pull requests: one, with this file in it: "Phase 65.3: a photo grows out of its square, and goes back into it (4.21.3)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

In `PhotoViewer`, for all who open it. The button of each photo says which one it has (`data-shows`), and the viewer finds the rest. The photo grows inside of what the fingers move, so neither waits for the other. How a picture is cut to its square is one tested function of `src/lib/photo-moves.ts`, which `moves.ts` uses too.

## Checks: three times each, WebKit 27.2 and Chrome, 390 × 844, by touch, production build, invented rows

| What was done | Result |
| --- | --- |
| Album of a trip and all of it, a tip, a visit, a record, the covers of a trip and a city, the head of a tip: opened, closed by the button, Escape, the back of the browser and the drag | all pass in WebKit with one page at a time. With four at once, in both engines, five lines of the round missed one time each (one of them the time below): the test browser drops frames |
| Closed on another photo: beside it, out of the window, under "+7"; its square 60% and 40% in sight, and behind the bar | into its own square, or a fade; the page never moves |
| Tall, wide, square; the large copy after 0, 800 and 2,500 ms, and failing | a picture in every frame, no jump |
| "Fechar", a drag, a double tap while it grows; pressed twice; made larger; turned; ten in a row | taken from where it is; no animation, square or element left |
| Used as the cover, deleted, a caption not saved; reduced motion; a file still loading; the keyboard | the fade of before; asked first; the focus is back |
| From the press to the first movement | Chrome 52 ms in the middle, WebKit 21. Over the limit: 3 of 120 presses in Chrome (110, 143 and 149 ms, four pages at once), none in WebKit |
| 1440 × 900 (once) | all pass |
| `MOVES` off (once) | nothing grows and no square is emptied; one of the 56 runs in WebKit recorded no frames, and was not repeated |
| The viewer of 61, the album and the cover of 65, the group of 65.2 | pass, but for "twice" of 65.2 (below). One check of 61 was adapted: the photo at the head of a tip is whole on the page already, so it is that one that grows, and not its thumbnail |
| Lint, types, `npm test` | clean; 635 of 635 |

The strip of frames is in `fase-65-3`, for the owner.

## Deviations

- **A square behind the bars of the page counts as out of sight**, as one out of the window does.
- While the photo goes back (240 ms) a press on the page is not heard, as in the fade of before (160 ms).
- The copy that grows is waited for, 300 ms at the most, and then it is the fade of before: the square is never empty with no photo over it.
- **Seen, not of this phase, not changed**: on a trip pressed twice quickly, the second press sometimes falls on "Checklist" of the page that has just come. The same in 4.21.2: about 1 of 12, in both engines.
- The fingers of the checks are events made in the page, the same in both engines, and not those of a real screen.
- **Not verified**: a real iPhone, production. Hosted database: nothing applied, nothing read.
- Weight: 184 lines more under `src/`; no dependency, migration or job.

## For the owner, on the iPhone

In the album of a trip, press a photo, pass to the next one, and drag it down: it goes into the square of the one you were seeing. Then press one and drag it before it has finished growing.
