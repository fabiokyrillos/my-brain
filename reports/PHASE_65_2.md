# Phase 65.2 report

- Phase: 65.2 — the photo grows at the press
- Version: 4.21.2 (pequena)
- Date: 2026-12-30
- Pull requests: one, with this file in it: "Phase 65.2: the photo grows at the press (4.21.2)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

**What was wrong was more than the 400 ms**: with the answer held back, the *list* stayed on the screen until it came, not an empty head. The router's key for `loading.tsx` passes over what follows the "?", so a trip was no new page to it. `src/app/nos/layout.tsx` (new, 13 lines) gives each trip, city, place and tip a key, and the page that waits is there at the press. The photo grows into its head, and the page that comes takes the motion over where it is. `LATE` is gone.

## Checks: three times each, WebKit 27.2 and Chrome, 390 × 844, by touch, production build, invented rows

| What was done | Result |
| --- | --- |
| Trip, city, place and tip, the answer held back by 0, 300, 800 and 2,500 ms | one motion, never back, no frame without the photo, the head keeps its box, the words fade in once |
| From the press to the first movement | Chrome: middle 55 ms, at most 60. **WebKit: middle 115 to 127 ms, at most 160 (once 202, a tip with no photo): over the 100 asked** |
| Large photo late or failing; no photo in the end; thing not found | the small one stays; the stand-in; it fades away |
| Back during the wait and after, another area, pressed twice, reduced motion, no picture pressed | it stops and nothing stays; nothing moves with reduced motion |
| The group of 65.1 | passes, but for one line in WebKit (below). Two others (a tab of a trip, a link back) failed there two times in three with both engines at once, and passed six of six with WebKit alone |
| `MOVES` off (once) | nothing moves; back from a place was not run, by a fault of the check, since put right |
| Lint, types, `npm test` | clean; 633 of 633 |

A strip of frames (a trip, WebKit, 800 ms) is in `fase-65-2`, for the owner.

## Deviations and what is left

- **The first press may still find the list**: a link pressed before the router has prepared it (a fraction of a second after the page opens, longer on a slow network) shows no page that waits until that comes. I found no simple way round it.
- **In WebKit, with an answer in no time at all (0 ms, as only on this machine), the page is drawn in the middle of the motion**, which then has two or three steps instead of some ten. From 300 ms on it is over, or nearly, when the page comes.
- **In Chrome a page that answers at once is shown some 340 ms after the press, and not 85**: React holds back what follows a page that waits. Slower answers lose nothing.
- The page that waits is now shown for each of the four also with no picture pressed.
- For WebKit the checks allow 200 ms, not 100, and one of 65.1 asks less of its first frame (30%, not 45%).
- **Not verified**: a real iPhone, production, a real network. Hosted database: nothing applied, nothing read.
- Weight: 65 lines more under `src/`; no dependency, migration or job.

## For the owner, on the iPhone

Press a trip with a photo in "Viagens", on the phone network: the photo starts to grow at the press, and the words come later. Then go back in the middle of it.
