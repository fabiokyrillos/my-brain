# Phase 5B report

## Header

- Phase: 5B — the tips of a city, with their photos
- Date: 2026-12-21
- Pull requests: #473 Phase 5B: the tips of a city, with their photos; the second one, Phase 5B report: production check and merge commit, changes only this file
- Commit on `main` after the merge of #473: `fdd1230c4066a5e991bdd1ef6aefcc38220bc301`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The list of cities | done | `CitiesView` in `src/app/nos/cities.tsx`, over `cities_overview`. "Cidades sem viagem" is gone; a city is deleted from its own page, only with no stop and no tip. Each stop of a trip links to its city's tips to do. |
| 1. One city | done | `CityView`: status, category, "Só imperdíveis" and the search live in the address and work together; photos appear only as a count. |
| 1. One tip and its photos | done | `TipView`; `src/app/nos/tip-photos.tsx`, `add-photos.tsx`, `shrink.ts`; `src/lib/tip-photos.ts`. |
| 2. Making the old photos small | done | `src/app/nos/old-photos.tsx`, `replaceOldPhoto` and `fetchElsewhere` in `src/lib/tip-photos.ts`. |
| 3. Conversation, both channels | done | `src/lib/ai/tip-tools.ts`: `tips`, `tip_save`, `tip_update`; undo and chips in `src/lib/tips.ts`. |
| Corrections of phase 5A | done | The form no longer refuses a booking that ends before it starts; `cityOf` matches a Brazilian city by state too. |
| Tests | done | `supabase/tests/tips_test.sql`, 41 checks; one check of `trips_test.sql` turned around, since the rule it tested is gone. |
| Migration file, `CLAUDE.md`, `DECISIONS.md` | done | The appendix's SQL extracted by a script, unchanged; `CLAUDE.md` has 78 lines; 9 decisions. |

## Deviations

- **Two figures are computed in code**, because no function returns them and the migration could not change: the photos not bought yet (photos less bought, of one row of `city_tips_overview`) and the weight of the old photos (the sum of `size_bytes`). Photos with no recorded size are counted apart: "mais 5 sem tamanho conhecido".
- **`tip_save` takes three more fields** than the prompt lists: `country` and `state`, needed to create a city, and `new_categories`, apart from the ones in use, so that a category the model invents is dropped by code.
- **A title appears once in a city**: a second tip of the same title is refused, on the page and in the conversation. Tips copied from the old app with one title stay and can be edited.
- **"Did not open" is decided by the server**: an address the browser could not fetch, for any reason and not only CORS, is tried once by the server. The photo counts as "não abriu" only when that fails too. The number that failed includes these.
- In the large view, "next" on an old photo loads its original, like a tap.
- The page has no form for a city by itself: cities come from the stops of a trip or from the conversation, as before.

## Verified, and where

- On the agent's machine: isolated local Supabase stack, two fictitious members and one signed-in account that is not a member, invented rows and images, `next build` + `next start`, Chromium. OpenAI was a local mock.
  - `npm run lint`, `npm run typecheck`, `npm run build`: exit 0. `npm test`: 35/35.
  - `supabase test db` after a reset to an empty database: 7 files, 252 checks, all pass. It ran from a copy of `supabase/` whose configuration turns off services the tests do not use.
  - Pages, 56 checks: list, filters together, search without accents, a refused save that keeps the ticks, upload of several photos (1600 px and 320 px), the two groups, "Comprado" on and off, the large view, delete, a tip moved to another city, an old photo loaded only after a tap, a tip deleted with its files in both buckets, a visit's photos still working. Storage: the other member reads and removes in both buckets; the non-member is refused in both.
  - Reduction, 21 checks, on 17 invented old photos: the order upload, row, old file; a run stopped and resumed; a row update that failed (new files removed, photo left for the next run) and one whose answer was lost (photo kept, nothing removed); a 404, a redirect, an address outside Supabase, one outside the bucket, a file over 12 MB, an unreadable image and a missing file; CORS refused and then fetched by the server; the connection lost. At the end 10 were small with 20 files, none extra, and the old bucket held only the unreadable one.
  - Conversation, WhatsApp door and app: 32 checks, among them the ten-line limit, two cities of one name, several tips that fit, a created city that goes with the undo, and each undo.
  - 390 px and 320 px: nothing wider than the screen on the list of cities, a city, a tip, the large view and a trip; the notice of old photos and the conversation at 320 px.
  - The server's log had no path, address or caption.
- In CI: on #473 head `2fc2f13`, `app` success (lint, typecheck, `npm test`, build) and `casa` success; squash-merged as `fdd1230`. The run on `main` was still going when this was written.
- On production (2026-12-21, 22:19 UTC):
  - Through the Vercel connector: deployment `dpl_B6csHAB42sKsG7xayCtVMGe5zix5`, target production, commit `fdd1230`, state `READY`.
  - `/nos` and `/nos?ver=viagens&lista=cidades` signed out: 307 to `/login`; the login page answers 200.
  - `POST` without `x-brain-secret`: `/api/whatsapp/inbound` → 401, 0 bytes; `/api/whatsapp/reminders` → 401, 0 bytes.
  - Nothing was signed in to or saved there, so the new pages were not seen on production.

## Not verified

- **The model's own choices.** The mock says which tool to call, so what the real model does with the owner's sentences was not seen; the tools' answers were.
- **The reduction with the real photos**: whether the old addresses still open, how long it takes, and photos the browser cannot read (HEIC outside Safari), which would count as failed and stay as they are.
- **A photo of more than 4.5 MB handed over by the server** on Vercel, needed only for an old address that CORS refuses. The answer is streamed, which Vercel exempts from that limit as far as I know; it was seen working only locally, with a 2.8 MB photo.
- "Tirar foto" and the gallery on a real phone, and any browser other than Chromium.
- The hosted data was not read, so the pages were not seen with the owner's tips.

## Hosted database

Nothing applied, and no query of any kind was run on it. No file there was created, changed or deleted. The migration in this pull request is the one the coordinator had already applied.

## Weight

- This phase, outside tests and documents: about 1,740 lines added (about 1,580 in `src/`, 157 of migration) and about 180 removed.
- Lines of code at the root, excluding `casa/`, lockfiles and maps: about 15,400.
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 9 (7 SQL, 2 TypeScript).
- Files in `supabase/migrations`: 10.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- "Tirar foto", a second button beside "Adicionar fotos": some phones do not offer the camera when several photos may be chosen.
- The reduction stops by itself when the connection is lost, instead of counting every photo left as failed.
- A form that is refused keeps its ticked boxes, a gap of the shared `NoticeForm` that the categories brought to light.

## Questions for the coordinator

- Should the page have a form for a new city? Today a city enters by a stop or by the conversation.

## Follow-ups for the owner

Acceptance script:

1. Open "Nós", Viagens, Cidades. Expect: the cities, those of the next trip first, each with its tips to do and done, and the notice of old photos with their number and weight.
2. Open the city with most tips. Expect: the tips to do, the must-sees first; the filters and the search work together.
3. Open a tip that has photos. Expect: plain tiles for the old photos, and the original only after a tap.
4. On a computer or on Wi-Fi, "Reduzir fotos antigas". Expect: the progress, and at the end how many were made small and how many failed. Tell the coordinator both numbers.
5. Open the same tip again. Expect: small images at once, in "Avaliando" and "Comprados".
6. On the phone, add two photos to a tip, mark one as bought, write a caption, delete the other.
7. On WhatsApp: "Dica pra <a city of the next trip>: <something to do there>." Expect: one line with the title it gave; the tip on the city's page.
8. "Desfazer." Expect: it is gone.
9. "O que falta fazer em <cidade>?" Expect: the tips to do, at most ten lines and an offer of the rest, matching the page.
10. "Marca <a tip> como feita." Expect: it moves to the done ones. Mark it to do again on the page.
11. Open the next trip. Expect: each stop with its number of tips to do, as a link to the city.
12. Create a tip on the page with two categories, one of them new. Expect: the new category among the chips. Delete the tip.
