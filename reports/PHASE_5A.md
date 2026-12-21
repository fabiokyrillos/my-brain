# Phase 5A report

## Header

- Phase: 5A — trips, and the countries and states visited
- Date: 2026-12-21
- Pull requests: #471 Phase 5A: trips, and the countries and states visited; the second one, Phase 5A report: production check and merge commit, changes only this file
- Commit on `main` after the merge of #471: `7371d3de523f15efdfdef174a09d9bb6803f2edf`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0.1 Name from a Maps link | done | `nameInLabel` in `src/lib/place-lookup.ts`, used by `readPlaceLink`; 2 new unit tests. In the browser: a label with street and neighbourhood filled only the name; a typed name stayed. |
| 0.2 Read an unchanged link again | done | `locate` in `src/lib/geocode.ts`; the form sends that the button was pressed, even when the lookup failed. Browser: the pin moved after button and save; without the button the link was not opened. `mantido` now says to press "Buscar dados" and save. |
| 1. Viagens: list, form, one trip | done | `src/app/nos/trips.tsx`, `trip-fields.tsx`, `trip-actions.ts`. |
| 1. Stops, cities, bookings | done | Same files. City reused with case ignored; state only for Brazil; times shown as typed. |
| 1. Checklist and "Copiar de outra viagem" | done | `src/app/nos/checklist.tsx`, over `copy_trip_checklist`. The count follows the tap at once; a tick that fails to save goes back. |
| 2. Países e estados | done | `src/app/nos/visited.tsx`, `regions.tsx`, `public/maps/`. Maps requested only in this view. |
| 3. Conversation, both channels | done | `src/lib/ai/trip-tools.ts`: `trips`, `trip_save`, `trip_booking`, `trip_checklist`, `visited`; undo and chips in `src/lib/trips.ts`. |
| Tests | done | `supabase/tests/trips_test.sql`, 45 checks; `supabase/seed.sql` fills `countries` on the local stack. |
| Migration file, `CLAUDE.md`, `DECISIONS.md` | done | The appendix's SQL extracted by a script, unchanged; `CLAUDE.md` has 78 lines; 12 decisions. |

The world map on the wire: 1,237,882 → 236,086 bytes; with gzip 396,602 → 83,808 (the browser received 83,888 from the production build). The outlines were simplified (tolerance of a quarter of a map unit, one decimal), and islets too small to see were dropped from large countries. All 256 regions are kept, and tiny countries keep finer outlines. Compared by eye over Europe: practically the same. The map of Brazil is a verbatim copy: 65 KB, 23 KB with gzip.

## Deviations

- **A booking's day said without a time goes to the booking's notes**, and the assistant says the time is missing. The table keeps a day only together with a time, and none is made up.
- **A trip created in the conversation from cities without days has no stop**; the assistant asks for the days.
- Creating a trip in the conversation is all or nothing: cities and dates are checked before anything is written.
- `supabase/seed.sql` has the 192 countries of `casa/src/data/countries.ts`; by the prompt the hosted table has 196. The app reads the table, so nothing depends on the difference.
- Two small helpers of `us-tools.ts` (`text`, `object`) moved to `turn.ts`, to be shared instead of copied.

## Verified, and where

- On the agent's machine: isolated local Supabase stack, two fictitious members, invented rows, `next build` + `next start`, Chromium. OpenAI and the geocoder were a local mock.
  - `npm run lint`, `npm run typecheck`, `npm run build`: exit 0. `npm test`: 35/35, 2 of them new.
  - `supabase test db` after a reset to an empty database: 6 files, 211 checks, all pass (45 new). It ran from a copy of `supabase/` whose configuration turns off services this machine could not download (realtime, studio and others the tests do not use).
  - Browser, trips: 41 checks. Browser, maps: 21. Browser, the two fixes of places: 11. Pages of the other phases open without errors: 10.
  - Conversation, WhatsApp door and app: 54 checks, among them each tool, each refusal, the ten-line limit, and undo of every kind of change (a created city goes only if unused; a cleared tick comes back with who and when).
  - 390 px and 320 px: nothing wider than the screen.
- In CI: on #471 head `9638678`, `app` success (lint, typecheck, `npm test`, build) and `casa` success; squash-merged as `7371d3d`; the run on `main` succeeded too.
- On production (2026-12-21, 21:21 UTC):
  - Through the Vercel connector: deployment `dpl_GGo5AfrZv5zbbXCyZ61gkSCDduPe`, target production, commit `7371d3d`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `/nos?ver=viagens` signed out: 307 to `/login`; the login page answers 200. The map files also ask for a session.
  - `POST` without `x-brain-secret`: `/api/whatsapp/inbound` → 401, 0 bytes; `/api/whatsapp/reminders` → 401, 0 bytes.
  - Nothing was signed in to or saved there, so the new pages were not seen on production.

## Not verified

- **The model's own choices.** The mock says which tool to call, so what the real model does with the owner's sentences ("quando é a próxima viagem?") was not seen; the tools' answers were.
- Nothing real was called: no OpenAI, Google or Nominatim request. How real Google titles are written matters for 0.1: a part is dropped only when it equals the street, the neighbourhood or the city, so an abbreviated street ("Av." for "Avenida") stays.
- The hosted data was not read, so the pages were not seen with the owner's trips.
- Any browser other than Chromium, and a real phone.

## Hosted database

Nothing applied, and no query of any kind was run on it. The migration in this pull request is the one the coordinator had already applied.

## Weight

- This phase, outside tests and documents: about 2,160 lines added (about 1,710 in `src/`, 251 of migration, 195 of country list), plus 390 lines of map files. About 2,550 with everything, under the limit of 2,600; the source alone is inside the expected range.
- Lines of code at the root, excluding `casa/`, lockfiles and maps: about 13,600.
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 8 (6 SQL, 2 TypeScript).
- Files in `supabase/migrations`: 9.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- "Cidades sem viagem", a closed section at the end of the list of trips: a city that no trip uses has no stop to be edited or deleted from.
- Territories that the world map draws and `countries` does not have show their name when tapped, and say they cannot be marked.

## Questions for the coordinator

- The table refuses a booking that ends before it starts. A flight that crosses the date line eastwards can arrive, in local time, before it left. Should the check go?
- Two Brazilian cities with the same name in different states cannot both exist: the unique index is by name and country. The page asks for the state in the name of the second one. Is that enough?

## Follow-ups for the owner

Acceptance script:

1. Open "Nós", Viagens. Expect: the next trip at the top with its dates, its cities and the days left; the past ones below.
2. Open the next trip. Expect: its stops in order, each with its city, country and days.
3. In its checklist, "Copiar de outra viagem": choose the earlier trip that has one and leave out one group. Expect: the items of the other groups, none ticked, and the number that came.
4. Tick an item, then clear it. Expect: the group's count follows, without a reload.
5. Add a flight with a departure and an arrival time. Expect: the times exactly as typed.
6. On WhatsApp: "Quando é a próxima viagem?" Expect: title, dates and days left, the same as the page.
7. "Marca <an item> no checklist da viagem." Expect: ticked on the page. Then "desfazer". Expect: clear again.
8. "O que falta no checklist da viagem?" Expect: what is still to do, by group, at most ten lines and an offer of the rest.
9. "Cria a viagem <a city that is not there> de <day> a <day>." Expect: the trip with one stop, and a reply saying the city was created. Delete the trip afterwards.
10. Open Países e estados. Expect: the countries and states of the old app, and the country of the trip still to come not marked.
11. Mark a country by hand, then remove the mark. Try to unmark one that came from a trip. Expect: the page says which trip put it there.
12. Look at both maps on the phone. Expect: visited regions filled, a tap shows the name, nothing wider than the screen.
13. In Lugares, "Buscar dados" from the link of a place whose Google title carries its street. Expect: the name without the street and the neighbourhood.
