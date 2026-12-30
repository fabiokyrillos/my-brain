# Phase 66.1 report

- Phase: 66.1 — the trips and their purchases in the order that is asked for, and "Quanto custou cada uma"
- Version: 4.23.0 (média)
- Date: 2026-12-30
- Pull requests: one, with this file in it: "Phase 66.1: the trips in order, and what each one cost (4.23.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

| Task | Status | Evidence |
| --- | --- | --- |
| 1. "Compras da viagem" by day, name or value | done | `in-order.tsx`, `src/lib/list-order.ts` with its test, `OrderHeads` in `sort-head.tsx` |
| 2. The same in "De qual cidade?", and one list with one "Escolher todas" | done | `which-city.tsx` |
| 3. The way back of "Quanto custou cada uma" | done | `trail.ts`, `pressed-line.tsx`; a unit test over every page with a head of its own |
| 4. "Quanto custou cada uma": photos, total or by day, list or cards | done | `all-costs.tsx`, `trip-looks.tsx`, `perDay` in `finance.ts`, the cookie `custos-em-cartoes` |
| 5. "Já fizemos" in order | done | `past-trips.tsx` |
| Records | done | `CHANGELOG.md`, `DECISIONS.md`, `CLAUDE.md` (79 lines), `docs/REDESIGN.md` section 33 |

**The way back, what else was found.** Two faults, one behind the other. "Quanto custou cada uma" was not a screen of its own in the trail, so its arrow passed over "Viagens"; the test now takes every page with a head of its own against every other, and found no third page like it. And "Viagens" came back up to 81 px higher than it was left, from any page, in 4.21.3 too: the browser puts it back while it is still a shorter waiting shape, and the app only mended that when the pressed line was out of sight. Now the line returns to its place, in every page of Nós.

## Checks: production build, local database, invented rows

| What was done | Times | Result |
| --- | --- | --- |
| Purchases: the three heads both ways, against an order worked out apart; the focus and the page stay; nothing asked of the server; a purchase in instalments by its whole; 150, one and none | 3 on a phone and 3 on a computer, in Chrome (150 only there) and WebKit | pass |
| By value: a filter put and let go, a city changed, a purchase taken out, "Desfazer", added back, another tab and back; by day once opened again | the same | pass |
| "De qual cidade?": some chosen, the order changed, a city said, "Desfazer", opened again; a hundred in one list, "Escolher todas" (Chrome) | the same | pass |
| The way back on a phone, by the arrow and by the browser: from Hoje, from Casa, with a trip in between, straight by the address, after "Por dia" and an order | 3 Chrome, 3 WebKit | pass, within 3 px, after the second fault was put right |
| "Quanto custou cada uma": each total and each amount by day against the database, the heads both ways in both views, list and cards; to come, under way, without dates, of one day; 0, 1 and 17 trips | 3 and 3, both engines | pass |
| "Já fizemos": the heads both ways in list and cards, 0, 1 and 17 trips, some without purchases, "Ver as outras", the way back | 3 and 3, both engines | pass |
| Six sizes, with 200% text; 44 px to the finger | 1, both engines | pass |
| Keyboard, names, contrast (4.5:1 or more); the heads of "Lançamentos" and of "Compromissos" | 1 | pass |
| Phase 66 again: cards, growing photo, filter, trips, many, one, undo, "x", 200 purchases; ways back and old addresses of 61, ways back of 62 | 3 | pass |
| Nine pages that share the changed parts, 390 and 1440 px, beside 4.21.3 | 1 | the same picture, photos and maps left out |
| Lint, types, `npm test` (657), build; pgTAP, 40 files | | pass |

One line fails in the names check of 61, the buttons of the album, as the report of 66 says. One file of pgTAP stopped on a deadlock, as six files run at once on one database, and passed alone. A check in WebKit failed once in three, as it read the button of the city before the page had it; it waits now, and passed five in five.

Reads of the database beside 4.21.3 (the only older build at hand; 4.22.0 changed none of these but "Custos" of a trip): "Quanto custou cada uma" 8 → 12, for the photos, with their links signed in one call; "Viagens" 12 → 12; "Custos" of a trip of two cities 13 → 15, the two of phase 66; "Lançamentos" 24 → 24; "Compromissos" 14 → 14.

## Deviations

- The arrow stands before "Valor", and it is the arrow of the tables; the drawing has a small one after it. The prompt asks for the look of `SortHead`.
- The title of the page takes two lines at 390 px: the drawing has a smaller one, but the heads are those of the app.
- The order of the purchases is kept for each trip, and not one for all trips. The order is not in the address: it would put a step in the history for each press.
- "Ver as N viagens" of "Quanto custou cada uma" became "Ver as outras N", as in "Já fizemos", and stays open on the way back.
- The bars have no pale rest behind them, as the drawing has: trips side by side are part of no whole, by the rule of `Meter`.
- The title "Quanto custou cada viagem" over the list went, as the page has that name now; a screen reader still has a heading there.
- "no cost per day of trips" was a rule of `CLAUDE.md`; the prompt changes it, and the rule was rewritten.
- Nothing was broken on purpose: nothing here is doubled or lost. The check of the way back was seen to fail before its fault was put right.

## Not verified

A real iPhone, and its gesture of going back, which the test browsers have not; production, beyond the state of the deployment.

Hosted database: nothing applied, nothing read. No dependency, no migration.

Time: about 40 minutes, from 15:29 to 16:10, building and checking together.

## Questions for the coordinator

None.

## For the owner, on the iPhone

1. Open a past trip, "Custos", and press "Valor" over the purchases; press it again, then "Nome".
2. Filter by a city, change the city of a purchase, take one out and press "Desfazer": the order stays.
3. In "Viagens", go down to "Quanto custou cada uma", open it and go back: you are where you were.
4. In it, press "Por dia" and then the squares; open a trip and go back: all is as you left it.
5. In "Já fizemos", press "Valor": the dearest trip comes first, and those with no purchase are last.
