# Phase 67 report

- Phase: 67 — a scene for each area while its page is on its way
- Version: 4.24.0 (média)
- Date: 2026-12-30
- Pull requests: one, with this file in it: "Phase 67: a scene for each area while its page is on its way (4.24.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The icon answers the press, in the bar and in the rail | done | `pressed-area.ts`, `Sun` in `nav.tsx` |
| 2. A scene only where there is a wait, between the four areas | done | `src/lib/scenes.ts` with its test, `scene.ts`, `scene-place.tsx`, `src/instrumentation-client.ts` |
| 3. The opening from the Home Screen | done | `opening.tsx`, `data-launch` in `globals.css`, the yellow ground in `manifest.ts` |
| 4. The drawings in code, one constant | done | `scene-drawings.ts`, `scenes.css`; `SCENES`, apart from `MOVES` |
| 5. A second press in the same place | done | `second-press.ts` |
| Records | done | `CHANGELOG.md`, `DECISIONS.md`, `CLAUDE.md` (79 lines), `docs/REDESIGN.md` section 34 and a line in 7 |

**When a page is there, in ms from the press.** Production build on this machine, local database, the answer of the server held back; both versions mixed in one run. Median (120 moves of the new version in each cell, 48 or 24 of the old). The round is of the build before the last small corrections (what counts as the 400 ms, the room under the tabs, a name of the opening); after the first two, the moves were done again twice at 0, 210 and 1,500 ms, and all passed.

| Held | Chrome: 4.23.0 → 4.24.0 | with a scene | WebKit: 4.23.0 → 4.24.0 | with a scene |
| --- | --- | --- | --- | --- |
| 0 | 348 → 350 | 26 of 120 | 321 → 343 | 42 of 120 |
| 150 | 346 → 629 | 89 | 495 → 655 | 120 |
| 190 | 349 → 631 | 120 | 561 → 659 | 120 |
| 210 | 346 → 632 | 120 | 510 → 652 | 120 |
| 400 | 514 → 634 | 120 | 716 → 747 | 120 |
| 1,500 | 1,673 → 1,689 | 120 | 1,842 → 1,947 | 120 |
| 9,000 | 9,184 → 9,211 | 119 | 9,423 → 9,449 | 120 |

What comes later is what section 2 allows: a page not on the screen at 200 ms has a scene, and that stays 400. In 4.23.0 the framework itself holds a page until some 350 ms after the press, so few first visits are on the screen at 200; one seen in the last five minutes is, and has no scene.

## Checks: production build, local database, invented rows, Chrome and WebKit

| What was done | Times | Result |
| --- | --- | --- |
| The 12 moves at the seven times: which it had, the right scene, not before 200 ms, 400 ms at least, the circle only with the page there, said once, no shapes, no second fade, at its top, nothing left | 10 | pass, but for what is under "What was found" |
| Pressed twice; another area at 100, 300, 1,000 ms; three in a row; back to the first; the browser's back; a page that fails; offline | 10 | pass |
| Links of a page; Registros, Lembretes, a tab, the history (no scene); the conversation open, its chip; a sheet with a link | 3 | pass |
| The opening: closed and opened, loaded again, brought back, in a tab, signed out, straight at a trip, scripts blocked, server at 3 s, reduced motion | 3 | pass, 1 s at the most |
| Reduced motion; the line of 8 s | 3 | pass |
| 320, 390, 768, 1280, 1440 px, 390 with 200% text, 844 × 390: the places of a scene | 1 | pass |
| Two presses in one place, 40 to 300 ms apart, on a trip; a meant press after them | 30 | pass |
| Frames with the processor four times slower (Chrome) | 5 of each scene | at most 1 of some 155 lost in a cycle, 2 of some 48 as the circle opens |
| Motions of 65 to 66.1 inside an area: the photo that grows, the viewer, the place on the way back | 3 | pass, but for the four points below |
| `SCENES = false` beside 4.23.0: 16 pages in both engines, the shapes and the fade of a move, no opening. The same pages with it on | 1 | the same picture in 31 of 32, both ways; the other is the scaling of one photo |
| Lint, types, `npm test` (661), build; pgTAP | | pass, 40 files of pgTAP |

Those four, none of them compared with 4.23.0 but the last:

- The viewer: in the first run 6 of 1,297 checks failed, each 1 time in 3 (five ways back whose first frame seen was a later one, three in WebKit on a phone and one in each engine on a computer; one that began after 110 ms, for a limit of 100). Run again with less at a time, 1 of 827, one of the same.
- A photo of WebKit that began to grow some 207 ms after the press, for a limit of 100: 2 of 9.
- One run of WebKit that timed out waiting for the list.
- Two quick presses, 20 to 120 ms apart, on a trip: a frame without its photo in 3 of 30, beside 2 of 30 in 4.23.0. In 4.23.0 the second press had opened a tab of the trip by accident; now the trip comes, 30 of 30, and the photo goes before its motion ends.

**Weight.** The four drawings: 4.1 KB compressed (2.6 of script, 1.5 of style), fetched when idle and named in no first HTML. First part of Hoje 317.8 → 322.8 KB, of Finanças 346.8 → 351.8 KB (+5 KB, 1.5%): the state of the scene, the icons, the opening. First paint 144 → 120 ms and 148 → 128 ms, which is noise.

## What was found on the way

- The first name of the opening's attribute was already in use in the lines of Casa and of the tables, and hid the names of the chores. The comparison with 4.23.0 found it; it was renamed, and every other new name was looked for in 4.23.0.
- The circle once opened over an empty screen: for a moment the framework may show neither the shapes nor the page. Put right, and the check now knows that moment.
- With tabs that are not kept in view ("Lançamentos", and any tabs at 200% text) the scene lay over them. It now stands under them.
- Going back, in the middle of a scene, to a page that is ready held it for 400 ms more. The 400 ms count now from the first scene seen.
- **In the first long round, 167 of 840 moves in WebKit showed the page some 5 s late, in three stretches; none in Chrome.** It did not come back in the 1,356 later moves in WebKit, and no cause was found. None of the 264 moves of 4.23.0 was late, but none of them fell in those stretches, so the machine cannot be told from the version.
- One move in Chrome, held 9 s, became a whole load of the page, by the framework, and so had no scene to the end.
- In 6 of 123 moves in WebKit whose answer came within 110 ms a scene was seen, as the page itself was not drawn at 200 ms.

## Deviations

- The opening takes 0.98 s and not the 1.35 of the simulation, as the limit is 1 s; with the page there sooner, it closes sooner.
- The birds of Hoje go further than in the simulation, so that the cycle has no seam.
- Where the link was not prepared yet, the page of before is still there: the scene covers it whole, but for the bar and the rail, until the address changes.
- A press in the first moments of the app, before the drawings are fetched, has the shapes of 4.23.0. So has one while offline.
- Parts of a page that have a read of their own still come with their shapes, after the circle.
- After a page that was ready but not drawn at 200 ms, the ground is plain until 350 ms, and the scene comes only then.
- The second press is guarded only where the page changes: in the bars and the tops two presses may be meant.

## Not verified

A real iPhone: the yellow of the manifest before the first HTML, the opening from the Home Screen (here the rule for the Home Screen was switched to that of a tab), 120 Hz, the gesture of going back. Production, beyond the state of the deployment.

Hosted database: nothing applied, nothing read. No dependency, no migration.

Time: about two hours and ten minutes, from 16:58 to some 19:10, with the building, the checking and what was put right mixed; they were not timed apart.

## Questions for the coordinator

None.

## For the owner, on the iPhone

1. Close the app, open it from the Home Screen: yellow, the check, and Hoje. Send it to the back and bring it again: no opening.
2. Press Finanças, Casa and Nós in the bar: each icon moves at once, whatever the network does.
3. On a slow network, press an area not opened yet: its scene comes, and the circle opens on the page.
4. In the middle of a scene press another area, and then go back: nothing stays over the page.
5. Open a trip by its photo, and go back: as before, with no scene.
