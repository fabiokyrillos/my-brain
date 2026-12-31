# Phase 67.1 report

- Phase: 67.1 — a scene for each tab, and an opening that takes its time
- Version: 4.25.0 (média)
- Date: 2026-12-30
- Pull requests: #619, with this file in it
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The scene is of the page on its way, fifteen of them | done | `sceneOf` and `sceneBetween` in `src/lib/scene-of.ts`, with `scenes.test.ts`; `scene-drawings.ts`, `scenes.css` |
| 2. When there is one, and its place under the tabs | done | `src/components/scene-stage.ts`, `useAsked` in `area-pages.ts`, `views.tsx` |
| 3. The opening: 2.2 s, a press skips it | done | `opening.tsx`, `data-launch` in `globals.css` |
| 4. Only three properties, fetched when idle, weight, one frame, no real count in the jar | done | "Weight" below; the jar is a drawing with seven papers |
| 5. The late pages of phase 67 | done | not seen again: "Late pages" below |
| Records | done | `CHANGELOG.md`, `DECISIONS.md`, `CLAUDE.md` (79 lines), `docs/REDESIGN.md` section 34 |

**Late pages.** 300 moves of this version and 300 of 4.23.0 in WebKit, mixed, three pages at a time and nothing else running. Over 2.5 s: 0 and 0. Page ready, median 160 and 150 ms; 95 of 100 within 372 and 393; the slowest 502 and 468. The 5 s of phase 67 did not come back, so its cause is still not known.

**When a page is seen, in ms from the press** (median over the ten rounds, 1,512 moves in Chrome; the longest in brackets).

| Held | Finanças | Casa | Nós | A trip |
| --- | --- | --- | --- | --- |
| 0 | 72 (645) | 43 (656) | 33 (649) | 33 (849) |
| 190 | 645 (1,242) | 633 (685) | 645 (1,192) | 638 (1,388) |
| 400 | 709 (2,276) | 640 (1,288) | 722 (1,278) | 652 (1,335) |
| 1,500 | 1,874 (3,493) | 1,739 (2,318) | 1,823 (2,466) | 1,780 (2,827) |

## Checks: production build, local database, invented rows, Chrome and WebKit

| What was done | Times | Result |
| --- | --- | --- |
| Every move between two tabs of an area, both ways, and of a trip, held 0, 190, 400 and 1,500 ms: the right scene or none, 200 and 400 ms, the tabs still and the new one chosen at the press, no shapes, nothing left | 10 | Chrome: pass. WebKit: 22 failures in some 1,500 moves, with eleven pages open at once: see below |
| The same in WebKit with four of its pages open, held 400 ms | 5 | pass, 186 of 186 moves |
| A tab in the middle of the scene of another (100, 300, 1,000 ms), an area in that of a tab, a tab in that of an area, twice, back to the first, the browser's back, offline, a page that fails | 10 | pass |
| What has none: month, view, order, search, a row of a group, a trip, a city, a place, a record, a form, a sheet, the conversation, Conta, Pendências, "Onde já estivemos", the history | 3 | pass |
| Links to Registros, Lembretes, Compromissos and Datas, and from them | 3 | pass |
| How each tab of Finanças was left, beside 4.23.0 | 3, Chrome | the same addresses |
| The opening: closed and opened, the server at 3 s, pressed at 300, 1,500 and 1,900 ms, a press just after it closed, loaded again, brought back, in a tab, signed out, straight at a trip, scripts blocked, reduced motion, a font 1.5 s late | 10 | pass, but for the times under "The opening" below |
| 320, 390, 768, 1280, 1440 px, 390 with 200% text, 844 × 390: the circle whole, between the tabs and the bar | 3 in Chrome, 1 in WebKit | pass |
| Reduced motion: the scene still, no circle | 3, Chrome | pass |
| Frames with the processor four times slower (Chrome) | 2 of each scene | at most 6 of some 194 lost in a cycle (the bell), 0 or 1 in the others; as the circle opens 0 or 1 of some 47, but for one run of the jar with 6; the opening 4 and 8 of some 158 |
| The eleven new scenes beside the simulation, at five moments of the cycle | 1 | the same by eye |
| Motions of 65 to 66.1 inside an area: the photo that grows, going back, the viewer, the lists and their way back | 1 | pass, 877 checks |
| `SCENES = false` beside 4.23.0: 16 pages in both engines, moves between areas and tabs, no opening | 1 | the same picture in 32 of 32; no scene |
| Lint, types, `npm test` (665), build | | pass |

**The 22 failures of WebKit** are of some fifteen moves. In most the new tab was seen as chosen a few frames after the 60 ms allowed, or the circle opened late after a frame of 0.2 to 1.6 s. In four of some 750 moves held 400 ms or more there was no scene at all, one of them with its page 9 s late. With fewer pages open none came back; that the machine was the cause is likely and not proved.

**The opening.** 2.2 s in Chrome each time. In WebKit 4 of 50 were seen for 1.97 to 2.07 s, as their first frame came late. A press closes it some 200 ms after it (182 to 197 measured), and from 1.75 s on it is closing by itself. One press in each engine was measured late from its planned moment, not from the press itself. The check of the late font failed 6 of 10 in Chrome for where it began to look; looked at frame by frame, the font changes before the first letter is seen, 16 of 16.

**Weight.** What shows the scenes and the fifteen drawings: 11.2 KB compressed (9.0 of script, 2.2 of style), of 18 allowed, fetched when the app is idle. First part of a page beside 4.24.0: Hoje 0.1 KB less, Finanças the same, as what decides on a scene left the first part.

## What was found on the way

- After a press skipped the opening, WebKit went on calling the closed yellow visible for up to a second, and a press on the page in that time would have been lost. The end of the motion is what counts now: 20 of 20 presses reached the page, two of them in that state.
- A page that came before the first frame of its scene made the scene stay less than 400 ms. The time counts now from the frame that shows it.
- In a trip, "Resumo" has a photo over its tabs and the others have not, so the circle jumped as the page came. It stands now under the lower of the two places. The tabs themselves change place there, as in 4.24.0.

## Deviations

- One thing opened (a trip, a city, a place, a tip, a record) has no scene from another area either. In 4.24.0 the trip card of Hoje had one.
- On a computer the tabs of an area are in the rail, so the scene has the whole page. So has a trip on a phone on its side, where less than 64 px are left under the tabs.
- A tab seen less than half a minute ago comes from the memory of the router in some 30 ms, and has no scene.
- For a moment the framework may show neither page nor tabs, under a scene: seen once in 73 moves, for some 30 ms.
- On the plain press of a tab before the drawings are fetched there are the shapes of before, as in 4.24.0.

## Not verified

A real iPhone: the opening from the Home Screen (here the rule for the Home Screen was switched to that of a tab), 120 Hz, the gesture of going back. Production, beyond the state of the deployment. pgTAP was not run, as there is no SQL.

Hosted database: nothing applied, nothing read. No dependency, no migration. Nothing built that was not asked for.

Time: from 19:26 to some 21:45, two hours and twenty minutes, with some half an hour of it (20:37 to 21:08) waiting on a check that had hung. Building and checking were not timed apart.

## Questions for the coordinator

None.

## For the owner, on the iPhone

1. Close the app and open it from the Home Screen: the mark, "My Brain", and the page. Open it again and press in the middle: it closes at once, and nothing under it is pressed.
2. On a slow network, go through the tabs of Finanças, Casa and Nós: each has its own drawing, under tabs that do not move.
3. While a scene is there, press another tab: the scene changes at once.
4. Open a trip and go from "Resumo" to "Custos" and back: the suitcase stays in its place.
5. Change the month or a filter in Finanças: no scene, as before.
