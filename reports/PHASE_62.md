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
| The photo of a trip, whose it is said by one function, its sheet, its "Desfazer", its files | done | `readTripPhotos` in `src/lib/trips.ts`, `src/app/nos/trip-photo.tsx`, `src/lib/covers.ts`; its small one in the card of "Hoje", `src/app/trip-card.tsx` |
| "Exportar meus dados" with the photos of the trips | done, with its test | `src/lib/export-files.ts` |
| "Cidades" in three parts, the search from nine cities on; the head of a city | done | `src/app/nos/cities.tsx` |
| "Lugares" in one page, with its map after the lists, and only when asked for on a phone | done | `src/app/nos/place-lists.tsx`, `pin-map.tsx` |
| A place, with the head of a trip and its visits as a line of time | done | `src/app/nos/places.tsx`, `want-to-go.tsx` |
| "Registrar visita" | done | `src/app/nos/visit-form.tsx`, `src/components/stars.tsx`, `src/components/more-details.tsx` |
| "Retrospectiva" | done | `src/app/nos/year.tsx`, `paper-menu.tsx`, `remember.tsx` |
| The two corrections of phase 61 | done | `src/app/nos/trip-moments.tsx`; `Placed` in `src/components/columns.tsx` |
| "Desfazer" after a save, in every dialog of "Nós" | done | `src/lib/put-back.ts`, `src/app/nos/saving.ts`, `undo-actions.ts` |
| To record | done | `DECISIONS.md`, eleven lines; `docs/REDESIGN.md`, items 85 to 91, and section 28; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | clean; 599 of 599 | |
| pgTAP | done | 1,909 tests in 36 files, all pass, on the local database; no SQL has changed since |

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

Production build against the local database, invented rows, photos drawn for this, two invented members and one person who is no member, a fixed "today", Wikimedia answered by a server of the checks. 4.17.0 ran beside it where the two are compared. Each was done ten times, and all of them twice more on the last build. The app was then broken on purpose, in the checks' own copy, in ten sets of faults; the last column says whether the check noticed. What only says that something is on the screen was not seen failing in each of its texts.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| **Everything that 4.17.0 shows and does in these pages, in the pages of now**, for each member, on a phone and on a computer; for who is none, nothing in the text or the HTML | nothing without a place; the table above | noticed, with a member in the place of the one who is none |
| **The round**: 22 cities to the end, each once, in the order of the brief; the questions of each press are of the one city on the screen, and none is of the next | 10/10 | noticed: a search made for the next city |
| Nothing found; no answer, slow, and again; the same photo in both pages; "Ver outra" asks nothing that is known; the photo of a tip before any search | 10/10 | noticed |
| Offline while one is saved: said by its name, and that city comes again at the end; "Fechar" waits, and says so | 10/10 | noticed |
| "Usar esta foto" pressed twice: one city, saved once | 10/10 | noticed |
| Closed in the middle, reloaded, opened by its address; the other member choosing at the same time; a city deleted meanwhile | 10/10 | noticed: the line said on the way back |
| The credit in every photo that came from Wikimedia, and in none of ours | 10/10 | noticed |
| **The photo of a trip**: sent, changed, taken away, undone; two trips of one city, one with its own; no stop | 10/10 | noticed: the photo of the city shown over its own |
| **The files**: a failure at each step (either file, the row, the reading of the row, the old files, "Desfazer"); a trip deleted: no file that a row names is gone, and none is left with no row | 10/10 | noticed |
| "Exportar meus dados": both files of the photo of a trip, in the list and in LEIA-ME | 10/10 | noticed: left out |
| **"Registrar visita"**: by "Fomos", in a place, by its name, without its accent, two of one name, a new one; nothing chosen; refused, with the details opened on the field | 10/10 | noticed |
| **The stars**: every half by the finger, the mouse and the keyboard; pressed again, taken away; **4,3 saved, shown as 4,3, and the same after an editing that did not touch it**, with a dish at 3,7 | 10/10 | noticed: rounded to a half, in what is shown and in what is saved |
| Three photos with one that fails; offline before the visit is saved, and after it: the visit is there, once, and the photo can be tried again | 10/10 | noticed |
| **"Guardar" pressed twice: one visit** | 10/10 | noticed |
| "Desfazer" at once, with its photos and "Quero ir"; after the other member added a dish: "Mudou depois disso. Não desfiz." | 10/10 | noticed |
| What is sent to be saved, beside 4.17.0, for the same visit | equal | |
| **"Lugares"**: "Quero ir" and "Já fomos", the three orders, the search over both, 15 and 300 places | 10/10 | noticed |
| Line and pin, both ways, by the mouse and by the keyboard; none with a pin; the map that does not come | 10/10 | noticed |
| **No byte of the map** before "Mapa": on a phone, by touch, under 1280 px, with the conversation docked; on a computer it comes after the lists | 10/10 | noticed |
| **"Retrospectiva"** with 0, 1, 2, 3, 21 and 120 moments, all in the jar, on 31 December and 1 January | 10/10 | noticed: the month, the order, "Rever o ano" with fewer than three |
| **A paper in the jar: no word of it in the text of the page** | 10/10 | noticed: shown among the months |
| "Desfazer" of a city, a tip, a place, a visit, a moment, a trip, a stop, a booking and an item, made and edited; after the other member changed it | 10/10 | noticed |
| The two corrections of phase 61: the moment just kept is there wherever its day falls, "Ver todos os 7", "Ver no ano"; the order that is heard in "Resumo" is the one that is seen | 10/10 | noticed |
| Every old address; back and forward | 10/10 | noticed: "Quero ir" not reached |
| **The line that was pressed is in sight after going back** | 9/10, then 100/100; see below | noticed: 18 of 40 |
| The first screens, 390 x 844 and 1440 x 900, as the brief asks; "Registrar visita" whole on a phone | 10/10 | noticed: the first lines |
| Fifteen sizes, from 320 to 1920 px, touch at 1180, a phone on its side, the conversation docked, 200% of text, a name of 120 letters | nothing goes sideways, and nothing is cut in a form | noticed |
| The words over a photo, white, black, noisy, very wide and none | 7.15:1 at the least | noticed: white, noisy, wide and none (over black they can be read with no ground) |
| Every control with a name, no two with one; 44 px on a phone; the headings in order; the stars are a slider with a value | 10/10 | noticed: two photos of one name; stars 36 px high, only after the check learnt to look at a slider: before that it passed |
| Reduced motion | nothing moves for more than 150 ms | noticed |
| The weight: one large photo at the most in a page; every picture has its size before it loads | 10/10 | |
| "Hoje", "Casa", "Finanças", "Registros", "Viagens", a tip, "Onde já estivemos" beside 4.17.0 | equal, but for the version, and a trip: the order of a phone (correction of phase 61), "Foto da viagem" | noticed, by one word |

Of the database and of time, both built the same way, one after the other:

| Page | First part, ms | Whole, ms | Reads of the database | Size of the page, KB |
| --- | --- | --- | --- | --- |
| "Lugares" | 10 → 11 | 37 → 37 | 9 → 10 | 135 → 127 |
| "Lugares", at "Quero ir" | 10 → 10 | 30 → 34 | 9 → 10 | 101 → 127 |
| A place | 10 → 9 | 38 → 37 | 8 → 8 | 143 → 108 |
| "Cidades" | 10 → 10 | 39 → 40 | 12 → 12 | 124 → 125 |
| A city | 9 → 10 | 38 → 38 | 13 → 13 | 157 → 159 |
| "Retrospectiva" | 10 → 10 | 251 → 255 | 11 → 11 | 209 → 232 |
| "Viagens" | 9 → 10 | 48 → 50 | 11 → 12 | 103 → 103 |
| A trip | 10 → 9 | 52 → 53 | 20 → 21 | 101 → 103 |
| "Hoje" | 9 → 9 | 83 → 82 | 18 → 18 | 161 → 161 |

The one more is `places`, for the pins, in "Lugares", and `trips`, for the photo of its own, in "Viagens" and in a trip.

What they showed, and was put right:

- **The line that was pressed was out of sight after going back, when the way back was quick**: the address changes, and the lists come some 20 ms later; `PressedLine` had looked by then, and gave up. 33 of 80 times when it was repeated on purpose, and one of ten in the battery. It waits for the line now, unless the person has moved the page: 0 of 100.
- **A visit sent twice was two visits.** It is one.
- **"Usar esta foto" pressed twice saved the photo twice.**
- **"Foto de … salva." was not said after "Fechar"**: the page that would say it was gone. It is said on the one that is left.
- **On a phone "Cidades" began with the tiles**, and the next city came after them.
- **The fifth star was cut** at 320 and 390 px with 200% of text. The check of the sizes did not look for what is cut inside a dialog: it does now.
- **Each photo of the visits of a place had the same name** for who does not see it.
- **The form of each paper was sent twice** in "Retrospectiva", once for each size: 61 KB in the household of the checks.

### The checks of the phases before

The groups of phases 38 to 61, each at least once, on this build. All pass but these:

| Phase | What fails | Why |
| --- | --- | --- |
| 39, 40, 41, 54, 61 | "Nova visita", "Adicionar lugar", "Editar" of a paper on a phone, "O ano em números", "Sem foto de capa ainda.", the names of the photos of a visit, a trip with no stop that had no way to a photo | The names and places of this phase. The checks were adapted, and pass |
| 39 | "Registrar visita" of a place has no field to type in when it opens | As the brief asks: the stars, the day and the photos; the rest is in "Mais detalhes" |
| 40 | "Quero ir" with nothing has no sentence of its own | The page with no place has one sentence and one button, for both lists |
| 41 | The first screen of a trip, a city and a place has less in it than in 3.22.0 | The photo of the head, or what stands for it |
| 41 | "Adicionar o item" in the page, two controls in the bar of "Lançamentos", old addresses measured scrolled down | The same in 4.17.0. "Quero ir" is one of those addresses now |
| 41, 45, always | "Checklist: 4 de 12" cut; one text of "Compromissos" at 1440 px; the hour of a reminder at 200% of text | The first is a text that only a screen reader has; the second is in the report of phase 61; the third is the same in 4.17.0 |
| always | "Editar a viagem" gives the focus back to "Mais ações" | It is in the "⋯" of the bar at that width, since "Foto da viagem" stands beside it: the focus goes to what was pressed |
| 47 | The contrast of a grey, 0 of 4 | The same in the versions before |
| 54 | The words of "Retrospectiva" beside 4.8.0 | This phase puts them in another order |
| 57, 58 | "delete: the focus goes to the line that took its place" 2 of 4; "refused: the page stands", "the first screen", "the count says all of them"; "told: again when its new hour comes" | The first four are in the report of phase 61 or the same there; the last was run on 4.17.0 on the same day, and is the same |
| 59 | "The only new tool is `month_usual`" | Compared with 4.17.0, which has it already: what the model is sent has not changed |
| 60 | The words of "Hoje" and of "Conta e mais" | The number of the version |

Some of them failed once with everything running and passed when they were run again alone (a tick of the board, "a save that opens a page", a control of "Lançamentos" reached by Tab, the sizes of a tip). The comparisons of phases 58 to 60 were made against 4.17.0, as their own versions were no longer at hand: three measures of time that look for a word of an older page say nothing there, and the times are in the table above instead.

Two things of this phase were found by them, and put right:

- **At 1280 px the focus was lost after "Editar a viagem" was closed.** With "Foto da viagem" beside it, the bar of a trip has just room enough; while a dialog is open the page keeps the width of a scrollbar, and where none is drawn that takes 15 px from the bar, which put the button away in its "⋯". The focus is given again once the bar has its room back.
- **The way back from a city to the plan of a trip stopped 8 px from where the page was.** A box of the page of the city was kept in the page of the trip, and the browser scrolled with it, as the head of a city has another height now. Each trip, city, tip and place has a key of its own: 24 of 24 at the very place, 2 of 24 before.

## What the pictures showed

In `fase-62`, beside `fase-61` and outside the repository: 977 pictures, 960 before; none missing, none with an error of the page, nothing goes sideways. They were compared by what they say and pixel by pixel. Outside "Nós" what differs is:

- "Hoje": the card of a near trip has its small photo, and is 24 px taller; the line of the news; one hour ("07:30") that had passed when these were taken and not when those of before were, which "Lembretes" shows too;
- "Novidades" and "Conta e mais", for the version; the days of the list of conversations; random links and ids; one pixel in one picture of "Finanças".

- **The round had no picture of its end, and the one of "no answer" showed another state**: the tool pressed too early, and the comparison does not speak of a state that is new and was not taken. Both were taken again and looked at.
- The first of the pictures of the round says "1 de 12", as the tool takes every photo away from the cities of that household.
- `captures.mjs` was changed: the controls that moved, and the new states (the round, its end, no answer, "Agora não", "Fomos", a visit of a new place, "Ver todos", the menu of a paper, "Foto da viagem").
- **On a simulated 4G, on a phone**: "Lugares" shows its largest part at 844 ms, 1,020 before; "Cidades" at 756, 904 before; "Retrospectiva" at 832, 892 before; a place at 856, 816 before; "Quero ir" at 876, 776 before; the map, asked for, at 2,560, 2,376 before. One measure each.
- **On a computer "Lugares" shows its largest part at 536 ms, 224 before**: that part is the map now, which comes after the lists.
- **Every page has some 5 KB more of script, and those of "Nós" 17.** The second is what this phase brings. The first is one more copy of the bar of the top and of the shapes of waiting, which the build puts in what is fetched ahead of a press on "Nós".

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
| Lines under `src/` (`.ts`, `.tsx`, `.css`) | 51,591 | 53,802 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 94 (35 SQL, 59 TypeScript) | 97 (36 SQL, 61 TypeScript) |
| Unit tests | 590 | 599 |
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
