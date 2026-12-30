# Phase 65.1 report

WebKit was installed (27.2, by Playwright, outside the repository), and every check ran in it and in Chrome. It is the engine of the iPhone, not an iPhone.

- Phase: 65.1 — the motions of a page without the picture of the page
- Version: 4.21.1 (pequena)
- Date: 2026-12-30
- Pull requests: one, with this file in it: "Phase 65.1: the motions of a page, without a picture of the page (4.21.1)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation
- Time: about an hour and a half, most of it checking

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| `<ViewTransition>` and every `view-transition` out | done | none left under `src/`; 76 lines less in `globals.css`; `pass` and `go` are gone |
| The motions, of the new page only | done | `src/components/moves.ts`, `moves-frame.tsx`; `src/lib/moves.ts` and its tests as they were |
| Seen as the iPhone does | done | strips of frames of WebKit in `fase-65-1`, for the owner |
| `DECISIONS.md`, `docs/REDESIGN.md` (31), `CLAUDE.md` (79 lines), changelog | done | in the pull request |
| Lint, types, `npm test` | clean; 632 of 632 pass | on the agent's machine |

## Checks: three times each, in Chrome and in WebKit, on a production build with invented rows

| What was done | Result |
| --- | --- |
| Into a trip, a city, a place, a tip, with and without a photo; a record; an area; a tab; a link back; a month; a filter | one motion each, the last two none; only `opacity`, `transform`, `clip-path`, no fill, nothing left |
| Back and forward, by the browser and by the app | nothing moves, and the pressed line is where it was |
| During a motion: a press on the page, on the bar, twice, a sheet | obeyed; the pill, the top, the way back and the line at the foot keep their boxes in every frame |
| Reduced motion, offline, 700 ms of network, a photo that fails | nothing; as before; one motion, when the content comes; its stand-in |
| 200 moves in a row | `startViewTransition` never called, no animation left, one `<main>`, as many elements as before (WebKit and Chrome) |
| `MOVES` off (once) | no motion anywhere |
| Two faults put in on purpose (once): no lock on the way back, a fill left on | both noticed, in both engines |
| Heads with a photo at the six sizes; each page of a shared part once at two sizes | nothing goes sideways, no error |
| Press to page, on a phone, middle of 25, beside 4.20.0 | "Finanças" 342 ms, against 340; **a trip 85 ms, against 76 to 79** |

The trip takes the same 85 ms with `MOVES` off, so the difference is not of the motions. The likely cause is the album of 4.21.0, which the page of 4.20.0 has not; that was not measured apart.

## Deviations

- **"pequena", not "baixa"**: `VERSIONING.md` and its test know grande, média and pequena.
- **The name of the page and its tabs stay still too**, with the bars, the pill and the line at the foot (`data-still`): they are sticky, or hold what is. A photo that grows from low on the page passes under the tabs of a trip.
- **Each motion waits two frames at its beginning**: WebKit counts the first drawing of the page as part of the motion, and its beginning was not seen.
- **In Chrome, the small picture of a photo may be missing in the first frame**, and only there: its ground stands in its place.
- A check was put right, not the app: on the slow network it asked for a picture in the very first frame too, which is wholly transparent there.

## Not verified

- **A real iPhone**, and the app as a Home Screen app; the memory that the old way took, which was read by the coordinator and not measured.
- How often a head comes within 400 ms of the press on the real network.
- Production: nothing was opened, called or saved. Hosted database: nothing applied, nothing read.

## Weight

Lines under `src/`: 56,603 → 56,562. Dependencies, tests, migrations and CI jobs as in 4.21.0. Nothing was built that the prompt did not ask for.

## Questions for the coordinator

- **Is 400 ms enough?** With a slower answer the photo fades and does not grow, as asked. On a phone network that may be most of the time. The number is `LATE`, in `src/components/moves.ts`.

## For the owner: what to look at on the iPhone

1. "Viagens", press a trip with a photo: the photo grows to the top, or fades in when the network is slow.
2. From "Finanças" to "Casa", by the bar: the content fades in, and the bar stays still.
3. Go back with the finger from the edge: only the iPhone's own motion.
