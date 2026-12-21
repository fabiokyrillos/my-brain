# Phase 4C report

## Header

- Phase: 4C — photos, a place filled in by search, and the map
- Date: 2026-12-21
- Pull requests: #467 My Brain v2, Phase 4C: photos, a place filled in by search, and the map; the second one, Phase 4C report: production check and merge commit, changes only this file
- Commit on `main` after the merge of #467: `2c93ed49c4b5fbaec5df0b209c583cafb7b96b86`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Migration file with exactly the appendix SQL | done | `supabase/migrations/20261221185527_phase4c_photos.sql`, extracted by script from the prompt. Applied to a local stack only. |
| 1. Photos on a visit: squares, add several, large view, caption, delete | done | `src/app/nos/photos.tsx`, `src/lib/photos.ts`. Delete uses the existing `ConfirmButton`. Up to 10 per visit, checked in the browser and on the server. |
| 1. Shrunk in the browser | done | A 7.9 MB, 4000×3000 file with a rotation mark was stored as an upright 1200×1600 JPEG without EXIF, at most 1.5 MB. |
| 1. A file the browser cannot read | done | A HEIC file: message in Portuguese, nothing uploaded, no row. |
| 1. Upload path chosen: **a server action** | done | It is how every other write of the app runs (signed-in member, RLS, never the secret key), and the file and its row are handled in one place: when the row fails, the file is removed. One photo per request, at most 1.5 MB, with a 2 MB action limit (`next.config.ts`), under Vercel's 4.5 MB. |
| 1. Signed URLs, `bucket` from the row | done | 30 minutes. A row that names `experience-photos` shows; the same address without a signature does not open. |
| 1. Files removed first with a photo, a visit and a place | done | `deleteVisits`, also used by the conversation's undo. A file that stays is logged as a count and a bucket, never its path; its row goes. |
| 1. WhatsApp's answer to an image | done | `src/app/api/whatsapp/inbound/route.ts`. |
| 2. "Buscar dados" | done, real call not made | `src/lib/ai/place-search.ts`, checks in `src/lib/place-lookup.ts`, form in `src/app/nos/place-fields.tsx`. Nothing is saved until "Salvar"; changed fields are marked; sources open in a new tab. See Not verified. |
| 2. The pin | done | `src/lib/geocode.ts`: one gate, 1.1 s between requests, User-Agent naming the app and the production address from `VERCEL_PROJECT_PRODUCTION_URL`; an unchanged address is not asked again. A full Google Maps link's coordinates are read in code; a short link is kept without a pin. |
| 3. The map | done | `lista=mapa`: `src/app/nos/places-map.tsx`, `pin-map.tsx`. A round mark for visited, a diamond for "Quero ir", popup, the list's filters, the places without a pin below, "Ver no mapa" on a place. Leaflet (148 KB) is its own file, loaded only there. |
| 3. 390 and 320 px | done | No horizontal overflow. By touch, one finger over the map scrolls the page and leaves the map still; two fingers move the map. |
| Fix: long words in the app's conversation | done | `src/app/conversation.tsx`. A very long word wraps at 390 and 320 px. |
| Tests | done | pgTAP: `supabase/tests/photos_test.sql`, 26 checks; `Files=5, Tests=166, Result: PASS`. `npm test`: 22/22, 10 new (`src/lib/place-lookup.test.ts`). |
| `CLAUDE.md`, `DECISIONS.md` | done | 77 lines; fourteen decisions, both usage policies included. |

## Deviations

- **The one real `web_search` call was not made.** There is no OpenAI key on the agent's machine; it is only in Vercel's Production. See Not verified.
- **"One request a second for the whole application" holds per server process.** Two Vercel instances could each send one within the same second. Making it strict needs a lock in the database, which is a schema change, and the prompt forbids one. See Questions.
- "Buscar dados" is also in "Nova visita" (a new place) and "Adicionar a Quero ir", not only when editing: the fields are the same component.
- An address found only on its street gets a pin, and the page says it is approximate and how to correct it. A result that is only a neighbourhood or a city gets none.
- Coordinates inside a Google Maps link that the model returns are removed before the link reaches the form; saved with them, they would have become a pin taken from the model.
- An answer with no page behind it counts as nothing found.
- Changing an address to one that is not found removes the old pin: it belonged to the old address.
- "Nova visita" to a place that already exists, with an address or links filled in, is refused with a message, so that the place's own data is not lost or overwritten silently.
- `supabase test db` was run with the global CLI (2.106.0) from a copy of `supabase/` with its own name and ports, as in Phases 4A and 4B.

## Verified, and where

- On the agent's machine: isolated local Supabase stack with Storage (the eight migrations from an empty database), two fictitious members, invented rows, `next build` + `next start`, Chromium. OpenAI and the geocoder were a local mock, and so were the map tiles.
  - `npm run lint`, `npm run typecheck`, `npm test` (22/22), `npm run build`: exit 0. SQL tests: 166/166.
  - Search, forms and map, 50 checks: fields filled and marked, nothing saved before "Salvar", a field returned to what it was and one corrected by hand; not found and failed search leave the form as it was; invalid values dropped; text from the web shown as text; pin exact, on the street, not found, geocoder down; no repeated lookup; requests at least 1 s apart; the geocoder's parameters and User-Agent; full and short map links; pins, popup, filters, the list without pins; the touch gestures; no page error.
  - Photos and the rest, 26 checks: what the checklist says, plus ten at most (12 chosen, 2 left out and said so), another member's copied photo (the row goes, the file stays, one log line without the path), a refused row that removes its file, a visit, a place and an undo that remove the files, the two WhatsApp answers, and `/nos` signed out → `/login`.
- One real call to the geocoder, through the app, for a famous museum in São Paulo: found, with an exact pin at the museum, stored on the invented place. The map was then opened once with real tiles: nine, all 200, credit visible. That User-Agent was `MyBrain/2.0` alone, since the production address does not exist locally.
- The two usage policies and the documentation of `web_search` were read on 2026-12-21. The model already in use (`gpt-5.6-terra`) lists both `web_search` and structured output, so there is no second model id.
- In CI: on #467 head `5098c51`, `app` success (lint, typecheck, `npm test`, build) and `casa` success; squash-merged as `2c93ed4`; the run on `main` succeeded too.
- On production (2026-12-21, 19:23 UTC):
  - Through the Vercel connector: deployment `dpl_GEoEXJro3DUqQEv7V3QJNUtdPvxW`, target production, commit `2c93ed4`, state `READY`, aliased to `mybrain.maracatutech.com.br`. No runtime error listed in the hour before the check.
  - `/nos` and `/nos?ver=lugares&lista=mapa` signed out: 307 to `/login`; the login page answers 200.
  - `POST` without `x-brain-secret`: `/api/whatsapp/inbound` → 401, 0 bytes; `/api/whatsapp/reminders` → 401, 0 bytes.
  - Nothing was signed in to, saved, uploaded or searched there, so the new screens were not seen on production.

## Not verified

- **A real answer from the web search**: its quality, how often it finds small places, its time (the limit is 45 s) and its cost. The request was checked against OpenAI's documentation and the SDK's types only. The first real one will be the owner's, step 1 below.
- That `VERCEL_PROJECT_PRODUCTION_URL` reaches the running app: it depends on the project's option to expose system variables, which the connector does not show. Without it the User-Agent is `MyBrain/2.0`, with no address.
- The hosted Storage, rows and policies: nothing was queried there. The photos copied from the old app are for step 9.
- A phone's real camera files, Safari, and any browser other than Chromium. The gestures were emulated.
- The size of the upload request itself was not measured; the stored size was.

## Hosted database

Nothing applied. No query of any kind was run on the hosted project, and no file was touched there. The migration and the copy of the photos were done by the coordinator before this phase.

## Weight

- This phase: 1,363 lines added and 163 removed before this report, the lockfile's 25 included: `src/` +1,179 / −156 (130 of them tests); the given migration 41; SQL tests 88; documents 26.
- Lines of code at the root, excluding `casa/` and lockfiles: about 11,000 (`src/`, migrations, SQL tests, configuration).
- Dependencies in `package.json`: 17 (8 + 9); added `leaflet` and `@types/leaflet`.
- Test files: 7 (5 SQL, 2 TypeScript).
- Files in `supabase/migrations`: 8.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- On a field the search changed: "Voltar ao de antes" (or "Limpar" when it was empty).
- "Usar <city>" next to an empty city: the city most places are in, since the search needs one.
- `GEOCODER_URL` (optional, `.env.example`): Nominatim's policy asks for a service that can be switched without a new version.

## Questions for the coordinator

- Is the gate per server process enough? With two people saving places by hand, two requests in the same second are unlikely, and the policy's limit is for the whole application. A strict one is a small SQL function with a lock, in a later migration.

## Follow-ups for the owner

Acceptance script:

1. Lugares, edit a place that has no address. Fill name, neighbourhood and city, press "Buscar dados". Expect: address, Instagram, map link, kind and cuisine shown in the form with the sources; nothing saved yet.
2. Correct one field by hand and save. Expect: the place keeps your correction, and says whether it got a pin.
3. Search for a place that does not exist. Expect: a message that nothing reliable was found, and the form unchanged.
4. Open "Mapa". Expect: the places with a pin, a different mark for "Quero ir", and under it the places still without a pin.
5. Press a pin. Expect: name, kind, rating and the link to the place.
6. A place without a pin: paste a full Google Maps link in its map-link field and save. Expect: it gets a pin.
7. On a visit, add two photos from the phone. Expect: both appear as small squares in a few seconds; each opens large.
8. Write a caption on one and delete the other. Expect: the caption stays, the other is gone.
9. Open the visit that came from the old app with its photo. Expect: the photo shows.
10. Record a test visit with a photo, then delete the visit. Expect: both gone.
11. In the app's conversation, ask something whose answer carries a long link. Expect: the page does not grow wider than the screen.
