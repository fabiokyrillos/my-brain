# Phase 66 report

- Phase: 66 — what each city of a trip cost, and the past trips in cards
- Version: 4.22.0 (média)
- Date: 2026-12-30
- Pull requests: one, with this file in it: "Phase 66: what each city of a trip cost, and the past trips in cards (4.22.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

| Task | Status | Evidence |
| --- | --- | --- |
| SQL: the migration as given, and its tests | done | `20261230152248_phase66_trip_city_costs.sql`, `trip_city_costs_test.sql`; pgTAP, 40 files pass |
| 1. "Custos" by city, "Para definir", "De qual cidade?", the city of one purchase | done | `costs.tsx`, `parts.tsx`, `which-city.tsx`, `src/lib/trip-parts.ts` with its test |
| 2. "Roteiro": what was spent in each city, and what is left at the foot | done | `itinerary.tsx` |
| 3. "Já fizemos" in cards, by device | done | `past-trips.tsx`, `past-look.ts`, the cookie `viagens-em-cartoes` |
| Records | done | `CHANGELOG.md`, `DECISIONS.md`, `CLAUDE.md` (79 lines), `docs/REDESIGN.md` section 32 |

## Checks: production build, local database, invented rows

| What was done | Times | Result |
| --- | --- | --- |
| City said of one purchase, of several, of instalments, of 201 and more, pressed twice, answer lost, offline, by both members at once; after each, the parts add up to the trip and no amount changed | 10 Chrome, 3 WebKit | pass |
| "Desfazer" of a choice, of "Voltar ao dia da compra", of the "x" of a purchase whose city was said | 10, 3 | pass |
| Trips: one city; two sharing a day; a city in two stops; five with a hundred open; no dates; nothing bought; a stop deleted and days changed after a choice | 3, 3 | pass |
| Filter: by city, by subcategory, one after the other, by address, with the back of the browser | 3, 3 | pass |
| Cards: 0, 1, 5 and 17 trips, with and without a photo, a long name; the choice after the app was closed; the other member's device | 3, 3 | pass |
| The photo of a card grows, and the place on the way back, phone and computer | 3, 3 | pass |
| Six sizes, with 200% text | 3, 3 | pass, after one change: with 200% text the cards are one column |
| Contrast of the new parts, 390 and 1440 px (once) | 1 | 4.5:1 or more |
| Earlier phases: the checklist of 61; names, contrast and ways back of 61; names and ways back of 62; the growing photo of 65.2 and the viewer of 65.3 | 1 to 3 | pass, but for one line (below) |
| Lint, types, `npm test` | | clean; 646 of 646 |

Reads of the database beside 4.21.3: "Custos" of two cities 13 → 15, of one city 13 → 12; "Roteiro" 11 → 12 with several cities, 11 → 11 with one; "Viagens" 12 → 12, list and cards alike.

Broken on purpose, once, five faults in one build. Caught: the "x" that forgets the city, a second part that fails and leaves the first written, "Desfazer" over what someone else changed. **Not caught**: the guard against a second press taken away. Saying the same city twice writes the same thing, so nothing is doubled; the check shows the result, not the guard.

## Deviations

- "Custos" is in two columns on a computer only in a trip of several cities, as in the drawing; the prompt does not speak of it for the others, which stay as they were.
- "Para definir" in the line of a purchase is in ink, not in a dark yellow: yellow is a fill only. The chosen rows of "De qual cidade?" are ticked and not tinted, as in "Adicionar compras".
- "De qual cidade?" says in its own foot what was done, with "Desfazer", as the line of the page is behind it.
- "Exportar meus dados" names tables, not columns, so the two new columns needed no words there.
- The grey rows that wait for "Viagens" become cards when cards were last on the screen since the app was opened; after it was closed they are rows until the page comes.
- One line of the names check of 61 fails: it takes "Adicionar fotos" and "Tirar foto", the buttons of the album of 65, for small ones, as it reads 1 px of each. This phase did not touch them, and the check was not run on 4.21.3 to compare.
- The check of the motion of 65.1 fails four lines in WebKit ("it grows in many steps"). It describes the motion that 65.2 replaced; that of 65.2 passes.

## Not verified

A real iPhone; production, beyond the state of the deployment. The members at once were two sessions on one machine.

Hosted database: nothing applied, nothing read. The owner applied the migration before the phase.

Weight: no dependency and no job; one migration, one pgTAP file and one test file more.

Time: about an hour, from 12:25 to 13:30, building and checking together.

## Questions for the coordinator

None.

## For the owner, on the iPhone

1. Open a past trip of two cities, "Custos": see whether "Por cidade" says what you remember.
2. In "Para definir", press "Definir", choose two or three purchases and say the city; then "Desfazer".
3. Press the name of the city in one purchase and say another; "Voltar ao dia da compra" puts it back.
4. Open "Roteiro" of the same trip: each city has its amount, and it leads to "Custos".
5. In "Viagens", press the squares beside "Já fizemos", close the app and open it again: the cards are still there.
