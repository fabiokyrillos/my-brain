# Phase 8C report

## Header

- Phase: 8C — Nós with pictures, a map that tells the story, and a trip with its own tabs
- Date: 2026-12-22 (UTC)
- Pull requests: #501 pictures, stand-ins and thumbnails; #502 Lugares and the map's sheet; #503 the trip's tabs and the list of trips; #504 Cidades and the covers; and the one that adds this file
- Commit on `main` after the merge of #504: `f820d9d9`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Migration file | done | `supabase/migrations/20261222170949_phase8c_covers.sql`, the appendix byte for byte; nothing applied |
| 1. The rule for pictures | done | `src/components/picture.tsx`; `CLAUDE.md`, the sentence replaced |
| 1. The stand-ins | done | `src/components/stand.tsx`; the outlines are cut from the two maps by `/formas/<code>` (`src/lib/outline.ts`) |
| 1. Letters and empty boxes | done | List below |
| 1. Thumbnails of the photos of a visit | done | `src/lib/photos.ts`; "Criar miniaturas (N)" in `src/app/nos/thumbnails.tsx` |
| 2. Lugares: cards, "Faz tempo que não vamos", the page of a place | done | `src/app/nos/places.tsx`, `src/lib/places.ts`; "Nova visita" is the main action |
| 3. The map's sheet | done | `src/app/nos/place-sheet.tsx`, `pin-map.tsx`; the credit and the tile rules untouched |
| 4. The trip's three tabs, the list of trips | done | `src/app/nos/trips.tsx`, `checklist.tsx`; `aba` in the address |
| 5. Cidades: the list, the page, "Escolher capa" | done | `src/app/nos/cities.tsx`, `choose-cover.tsx`, `src/lib/covers.ts` |
| 5. "Buscar na Wikipédia" | done | `src/lib/wikimedia.ts` with its test, `src/lib/cover-search.ts` |
| Tests | done | `npm test` 72 pass; pgTAP 306 pass, 9 of them new, for the two checks on `cities` |
| `CLAUDE.md`, `DECISIONS.md` | done | 79 lines; one line per decision |

## The fault to guard against

Production build, local Supabase, invented data, 1440 px, every save and every page request held for 60 to 300 ms. Ten saves in a row, each seen without a reload. All eighteen rows were run on the code of #504.

| Page | What was saved, and where it was seen | Conversation closed | Conversation open |
| --- | --- | --- | --- |
| Lugares | a visit with a photo: its thumbnail on the card in the list | 10/10 | 10/10 |
| A place | a new visit, and the number of visits | 10/10 | 10/10 |
| The map | a visit: the sheet of the pin | 10/10 | 10/10 |
| Viagens | the title of a trip: its card | 10/10 | 10/10 |
| Visão geral | an item ticked in Checklist: the group's count, and the count here | 10/10 | 10/10 |
| Roteiro | a booking: under its stop | 10/10 | 10/10 |
| Checklist | an item ticked: the group's count and the whole count | 10/10 | 10/10 |
| Cidades | a cover chosen: the card | 10/10 | 10/10 |
| A city | a cover chosen: the top of the page | 10/10 | 10/10 |

The covers went through the three ways in turn (a tip's photo, Wikipedia, a photo sent). No page errors.

## Letters and empty boxes replaced

| Where it was | What it was | What it became |
| --- | --- | --- |
| Lugares, the list | the first letter of the name in a circle | the photo of the latest visit that has one, or the icon of its kind |
| A place, the photos of a visit | an empty box saying "indisponível" | the stand-in of a photo |
| A tip, its photos | a box with "Foto antiga, sem miniatura" or "indisponível" | the stand-in of a photo |
| Viagens, the list | no picture: the month over the year | the picture of the first stop's city, or its outline |

People were already names in text. The lists of cities had neither letter nor picture; they have covers now.

## Weight of the pictures on a first visit

With a picture for everything (invented data, 390 and 1280 px, the same at both):

| List | Pictures | With the invented pictures, as measured |
| --- | --- | --- |
| Lugares, 9 places | 9 thumbnails of 320 px, and one full photo in "Faz tempo que não vamos" | 71 KB |
| Cidades, 12 cities | 12 covers of 480 px | 70 KB |

- The invented pictures are flat drawings and weigh little. One real photograph, saved at close settings, weighed about 13 KB at 320 px, 29 KB at 480 px and 320 KB at 1600 px. By that, the same lists would weigh about 0.4 MB (Lugares, most of it the one full photo) and 0.35 MB (Cidades). This is an estimate from one photo.
- On lists this short the browser fetched every picture at once: `loading="lazy"` starts well before a picture is on the screen.
- A signed link changes at every render, so a second visit downloads the pictures again. Neither list felt slow locally. It was not tried on a mobile network.

## Deviations

- **Wikimedia's picture host.** Its answer now names resized pictures at `thumb.wikimedia.org`. The prompt allows the browser only `upload.wikimedia.org`, so the app builds the address of the 1920 px copy there, which still answers without a redirect. If Wikimedia stops that, the search will say that the photo could not be downloaded.
- **The browser's request does not name the app.** Wikimedia's cross-origin answer for pictures does not allow the header `Api-User-Agent`, and a browser cannot set `User-Agent`. The server's requests all name it.
- Only JPEG files are offered, and never one by an unknown or anonymous author, even in the public domain.
- "The search stays" in Cidades: there was none. It has one now, by name, state or country.
- The flag stands beside the country, as asked, but Windows draws a flag as two small letters. On a phone it is a flag.
- The first city is that of the trip under way when there is one, with "Agora" in the place of "Próxima viagem".
- The columns of cards, the map's sheet and the photo of "Faz tempo que não vamos" follow the room of the page, not of the window. With the conversation docked at 1280 px there are fewer columns, and the sheet of a pin comes from the bottom. On a computer the photo of "Faz tempo" stands beside its text.
- "Faz tempo que não vamos" without a photo shows the stand-in at 88 px, not at 16:9.
- The trips still to come are cards too, like the past ones. A trip with no stop has no city, and gets the icon of a flight.
- A stop no longer edits its city; the city's page, one press away, does.
- In the checklist the group's count changes at once and the whole count when the answer comes, because it comes from `trips_overview`.

## Verified, and where

- On the agent's machine, on a production build with invented data, by script in Chromium:
  - the table above;
  - at 390 and 1280 px, the behaviour of the lists, the place, the sheet, the three tabs, the city and the cover dialog;
  - at 320, 390 and 1280 px, no sideways scrolling, with nothing, some things and everything having a photo;
  - at 320 px with text at 200%, the lists, the tabs, the city and the dialog;
  - slow pictures (no box moves when they arrive) and failed ones (stand-ins in the same boxes);
  - the keyboard alone through the map, a pin, its sheet and back, and through "Escolher capa";
  - a trip with no stop, one with no checklist, and one with a group all done;
  - the search for a cover against a stand-in for Wikimedia: a licence that does not allow reuse, no author, no page, no connection, an answer over 1 MB, a redirect, no answer in 4 s. Nothing was saved in any of them, only the three hosts were asked, and the server's log had the kind of error and nothing else;
  - the files: a replaced cover, a cover taken away and a deleted city leave none behind;
  - pgTAP on a database made from nothing with the whole chain of migrations.
- Against the real Wikipedia, from a script and with nothing saved: the module found a photo with its credit for four well-known cities, in 0.9 to 1.6 s each.
- In CI: lint, type check, unit tests and build, green on the four pull requests. The checks of the old app on Netlify fail on every pull request, as before.
- On production, signed out, after #504 (deployment successful): `/login`, the manifest and the outline of a country 200; `/nos` and its lists 307 to `/login`.

## Not verified

- Signed in on production: nobody signed in. "Criar miniaturas" and "Buscar na Wikipédia" have not run there.
- The whole path of a Wikipedia cover in the app with the real Wikimedia: in the browser the picture came from a stand-in.
- On a real phone and in Safari: only Chromium was used. A HEIC photo that the browser cannot read is refused with the reason; one that Safari can read was not tried.
- With a screen reader: names, roles and focus were checked in the page's structure, not heard.
- The pictures on a mobile network.

## Hosted database

Nothing applied. The coordinator had applied `20261222170949` before the phase.

## Weight

- Lines of code at the root, excluding lockfiles, maps and documents: about 23,800 (22,000 before).
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 16 (9 SQL, 7 TypeScript).
- Files in `supabase/migrations`: 13.
- CI jobs: 1.

## Anything built that the prompt did not ask for

The search of Cidades, as said above. Nothing else.

## Questions for the coordinator

- May the browser also take a cover from `thumb.wikimedia.org`, where Wikimedia now points? It is one line in `src/lib/wikimedia.ts` and one check in `choose-cover.tsx`, and it would follow their answer instead of an address built here.

## Follow-ups for the owner

- The acceptance script of the phase, on the phone and on the computer. It starts with "Criar miniaturas", at the end of Lugares: until it runs, the places visited before this phase show the icon of their kind.
