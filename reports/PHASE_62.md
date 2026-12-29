# Phase 62 report

## Header

- Phase: 62 — cities, places and "Retrospectiva" (loop 3)
- Version: 4.18.0 (média)
- Date: 2026-12-29
- Pull requests: one, with this file in it: "Phase 62: photos of the cities, places in one page, visits in seconds (4.18.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The migration of the appendix, and its pgTAP tests | done: the file equals the appendix byte for byte; applied to the local database only | `supabase/migrations/20261229124657_phase62_trip_cover.sql`, `supabase/tests/` |
| The photos of the cities: the quiet card, the page of its own, one search for one city after its press | done | `src/app/nos/round.tsx`, `photos-off.tsx`, `src/lib/cover-search.ts`, `src/lib/cities.ts` |
| The photo of a trip, whose it is said by one function, its sheet, its "Desfazer", its files | done | `readTripPhotos` in `src/lib/trips.ts`, `src/app/nos/trip-photo.tsx`, `src/lib/covers.ts` |
| "Exportar meus dados" with the photos of the trips | done, with its test | `src/lib/export-files.ts` |
| "Cidades" in three parts, the search from nine cities on; the head of a city | done | `src/app/nos/cities.tsx` |
| "Lugares" in one page, with its map after the lists, and only when asked for on a phone | done | `src/app/nos/place-lists.tsx`, `pin-map.tsx` |
| A place, with the head of a trip and its visits as a line of time | done | `src/app/nos/places.tsx`, `want-to-go.tsx` |
| "Registrar visita" | done | `src/app/nos/visit-form.tsx`, `src/components/stars.tsx`, `src/components/more-details.tsx` |
| "Retrospectiva" | done | `src/app/nos/year.tsx`, `paper-menu.tsx`, `remember.tsx` |
| The two corrections of phase 61 | done | `src/app/nos/trip-moments.tsx`; `Placed` in `src/components/columns.tsx` |
| "Desfazer" after a save, in every dialog of "Nós" | done | `src/lib/put-back.ts`, `src/app/nos/saving.ts`, `undo-actions.ts` |
| To record | done | `DECISIONS.md`, eleven lines; `docs/REDESIGN.md`, items 85 to 91, and section 28; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | clean; @UNIT@ | |
| pgTAP | done | @PGTAP@ |

## Where everything of 4.17.0 is now

Every page of "Cidades", a city, "Lugares", a place, a visit and "Retrospectiva" was read in both versions, by each member, on a phone and on a computer, with every line and dialog opened. Nothing is without a place. What is not there word for word:

| In 4.17.0 | Now |
| --- | --- |
| The segments "Listas de lugares", "Visitados", "Mapa" | one page; "Mapa" beside the search. The three old addresses still open: the page, "Quero ir" in it, the map |
| "Lugar, bairro, cozinha ou prato" in the search | "Lugar ou prato"; it searches what it searched |
| The neighbourhood and "média" in a line of "Já fomos" | the average at the right, with its star; the neighbourhood in the page of the place |
| "Nova visita" | "Registrar visita" |
| The fields of numbers for a rating | the stars |
| "Quero ir", a field of the form of a place | one press, in the page of the place |
| "Ver no mapa" of a place | "Mapa" |
| The visits of a place, as cards | a line of time; the line opens its form |
| "12 cidades", and the region and "próxima visita" in each tile | the count of each part; the state in the page of the city, the date in the tile |
| "Mudar a cidade ou a capa", "Escolher capa" | "Mudar a cidade ou a foto", "Trocar a foto" |
| "O ano em números…" | "Em números", "Ver na Análise" |
| "4 no potinho" | "4 guardados" |
| The title "O nosso ano" | the year itself, large |
| On a phone, "Para lembrar" and "Outro" | gone from the phone, as the brief asks; on a computer as they were |
| On a phone, "Pôr no potinho" and "Editar" of a paper | in its "⋯" |
| "Rever o ano" with one or two papers | not there, as the brief asks |

In "Viagens" and in a trip nothing is gone.

Gone from the code, as nothing uses it: `CoverHero`, `MainTile`, the segments of "Lugares", `visit-fields.tsx` (`PlaceChoice` and the old `DishFields`), `places-map.tsx`, `Feature`, `YearChoice`, and `MonthYear`, which nothing used in 4.17.0 either.

## The household as it is: 22 cities with no photo, 11 places, four moments

Made in the checks (22 cities, two with one tip each; 11 places, three wanted, two with a photo; four moments), and each page looked at, on a phone and on a computer:

- **"Cidades"** opens with "22 cidades sem foto" and its one button. Then the city of the next trip, large, on a quiet colour with the outline of its state, and the two with tips as tiles. The others are one line each, with their own small colour and outline: six, and "Ver as outras 13". The page of before was 22 large tiles that said nothing.
- **The round** says "1 de 22", the name, "2 viagens começam aqui", and one large photo with its author. The city of the next trip comes first. Three presses at the foot of the screen, always in the same place.
- **"Lugares"** has the search, one card ("Faz tempo que não vamos"), the three wanted with "Fomos" and the first of the eight visited in the first screen of a phone. Nine of eleven have no photo and show the icon of their kind: they are told apart by the name and the average, not by the picture. On a computer the map takes what is left, with its pins.
- **A place with a photo** opens on it; one without has the icon of its kind on a colour, at the same height.
- **"Retrospectiva"** with four moments: the year, "Rever o ano", one line ("Dezembro ainda não tem um momento.") and the first paper whole, in the first screen. Four papers in four months leave room at their right on a computer. "O potinho", empty, says "vazio" and nothing more.

## Checks of this phase

@CHECKS@

## What the pictures showed

@PICTURES@

## Deviations

- **"Foto da viagem" is in the "⋯" only in "Resumo"**, and not in the other tabs of a trip.
- **"Desfazer" was given also to the dialogs of a trip, a stop, a booking, an item of the checklist and a mark**, which the list of the brief does not name and its last sentence does ("every dialog of Nós").
- **The round opened by its address, or reloaded, shows its first city with "Buscar uma foto"**: no press brought that city there, and no search is made without one.
- **During a trip, on a computer, its papers are in the third column.**
- **`PressedLine` waits for the line, up to two seconds.** It is of phase 61; see "What they showed".
- **Some pages read the database once more than in 4.17.0**, for the reason said above.

## A file that may stay behind

The photo of before is deleted when "Desfazer" can no longer be pressed. If the page is closed before that, its two files stay in `city-tip-photos` with no row that names them. To find them: the files under `covers/` of that bucket whose path is in no `cover_path` or `cover_thumb_path` of `cities` or `trips`. They can be deleted by hand in the panel of Storage; nothing in the app shows or counts them. Those of a trip or a city that is deleted go with it, as its whole folder does.

## Verified, and where

- On the agent's machine: everything above, in Chrome, with fingers sent by the browser.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge. pgTAP is not in CI.
- On production: nothing was opened, called or saved.
- **Wikimedia, by hand, once**: one city, "Ouro Preto", by the code of the app: two questions, one photo with its author and licence (CC BY-SA 2.0), and a second page known. No file was fetched and nothing was saved. It was asked under the name of the check, not of the app.

## Not as the brief asks

- **Four requests of the first run of two checks may have reached the real Wikimedia**, for the files of invented names, and some of the first run of others may have asked the real OpenStreetMap for pieces of the map. The browser of the checks went past its own rules. They carried no row of anybody. Since then that browser cannot reach anything outside the machine.

## Not verified

- **A real iPhone**: the camera in "Registrar visita", the stars by a real finger, the sheet with the keyboard open, a photo in HEIC.
- A real screen reader: what it is told was read from the page.
- Safari and Firefox.
- **A visit whose answer is lost after it was saved.** Pressed twice, or tried again after a photo failed, it is one visit. But if the network falls after the server saved it and before the phone hears of it, the form says that it failed, and a second "Guardar" makes a second visit. It was so in 4.17.0. See the questions.

## Hosted database

Nothing applied, and nothing read. The owner had applied the one migration before the phase.

## Weight

| | 4.17.0 | 4.18.0 |
| --- | --- | --- |
| Lines under `src/` (`.ts`, `.tsx`, `.css`) | 51,591 | @LINES@ |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 94 (35 SQL, 59 TypeScript) | 97 (36 SQL, 61 TypeScript) |
| Unit tests | 590 | @UNITS@ |
| Migrations | 42 | 43 |
| CI jobs | 1 | 1 |

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. A visit whose answer is lost can be recorded twice, as before. The form could choose the id of the visit, as "Novo registro" does, but `add_place_visit` would have to take it: that is SQL. Is it wanted?
2. The words of a paper that is in the jar are in no text of the page, but they are in its script, for the jar to open at once, as in 4.17.0. Should they be read only when the jar opens?
3. A file left behind by a page that was closed: is the way of finding it, above, enough?

## Follow-ups for the owner

On a real iPhone:

1. "Cidades", "Escolher": go through some cities. "Usar esta foto" must bring the next one at once.
2. "Lugares", "Registrar visita": a place, the stars by dragging, a photo taken at that moment, "Guardar".
3. The same with the phone in airplane mode after "Guardar": it says what did not go, and tries again.
4. A trip that begins in a city of another trip: "⋯", "Foto da viagem", "Enviar uma foto nossa". Only that trip changes.
