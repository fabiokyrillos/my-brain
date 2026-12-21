# Phase 4C.1 report

## Header

- Phase: 4C.1 — a Google Maps link fills the place
- Date: 2026-12-21
- Pull requests: #469 Phase 4C.1: a Google Maps link fills the place; the second one, Phase 4C.1 report: production check and merge commit, changes only this file
- Commit on `main` after the merge of #469: `69d5826c41c2ac20447d8266430a00634d0dc1f0`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. A short link is opened by the server | done | `readMapsLink` in `src/lib/place-lookup.ts` (tested with a stubbed `fetch`), called with the real one only from `src/lib/geocode.ts`. Only `https://maps.app.goo.gl/…` and `https://goo.gl/maps/…`; `Location` header only, no cookies, no cache; three hops, 4 s for the whole reading; a `Location` that is not a Google Maps address is never requested. |
| 1. Pin and label; `maps_url` keeps what was pasted | done | `pinOfMapsLink` (unchanged), `labelOfMapsLink`. The full address is not stored. |
| 1. On saving, the same condition as before | done | `locate`: the link or the address changed, or there is no pin. A pinned place saved again with the same link opens nothing. |
| 2. "Buscar dados" starts from the link | done | `readPlaceLink`, `addressOfReverse`, `fillsOf`, `lookUpPlace`; form in `src/app/nos/place-fields.tsx`. Same gate and User-Agent for the reverse lookup; it sends the two coordinates and the answer format, nothing else. |
| 2. Marks, credit, hidden fields, notice | done | "Encontrado no link" / "Encontrado na busca"; OpenStreetMap in the line of sources when the reverse lookup filled a field. |
| 2. Inside 60 seconds | done | Link 4 s, reverse 6 s plus the gate, search 45 s or what is left of 57 s, whichever is less: a lookup of another save, ahead in the gate, could otherwise take the press past 60. |
| 3. Saving says what happened to the link | done | Notes `semposicao` and `fechado` in `src/app/nos/places.tsx`; `rua` and `nada` now ask for the link of the Share button ("botão Compartilhar"). |
| 4. The log says why | done | `whyFailed`: class, status, code or type. Seen in the production build's log: `place search failed RateLimitError 429 insufficient_quota`, `map link not read DOMException TimeoutError`, `geocoder reverse failed Error 500`. |
| `CLAUDE.md`, `DECISIONS.md` | done | The line on a place's public data; five decisions. |

## Deviations

- **The search does not replace a Google Maps link that is in the field.** By the old rule it would, with a link whose coordinates were removed, and the pin of the pasted link would be lost on saving.
- **A short link returned by the search is now dropped.** Saving opens short links, so it would have given a pin from a link that the model chose and nobody pasted.
- **`openai` is outside the server bundle** (`serverExternalPackages`, one line in `next.config.ts`). The production build shortens class names: a timeout of the search would have been logged as `r`.
- A label that is only coordinates (a pin dropped on the map) is not used as a name, and so does not reach the search.
- A link that answers without a `Location` counts as "could not be opened" for 429 and 5xx, and as "does not carry the position" for the others (a 404 will not work in a moment either).
- The link's note comes before the address's: a place whose link has no position and whose address was not found reads about the link only.

## Verified, and where

- On the agent's machine: isolated local Supabase stack (the eight migrations from an empty database), two fictitious members, invented rows, `next build` + `next start`, Chromium. OpenAI and the geocoder were a local mock; the server's `fetch` was replaced before it started, so that short links were answered locally and any other outside address was refused and recorded. None was asked for.
  - `npm run lint`, `npm run typecheck`, `npm test` (33/33, 11 of them new), `npm run build`: exit 0.
  - New browser checks, 39: every case the prompt lists, in the three forms; what goes to the geocoder and to the search (no coordinates and no link in the search's input); one request per link, without cookies; the 4 seconds; "Limpar"; a second press; 390 and 320 px.
  - Phase 4C's browser checks again, 76 (search, forms, map, photos, conversation): all pass. One expected text was changed, for the last deviation above.
- In CI: on #469 head `924d786`, `app` success (lint, typecheck, `npm test`, build) and `casa` success; squash-merged as `69d5826`; the run on `main` succeeded too.
- On production (2026-12-21, 20:03 UTC):
  - Through the Vercel connector: deployment `dpl_23obNwLhdU7A87y2uf1ExQpNZD89`, target production, commit `69d5826`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `/nos` signed out: 307 to `/login`; the login page answers 200.
  - `POST` without `x-brain-secret`: `/api/whatsapp/inbound` → 401, 0 bytes; `/api/whatsapp/reminders` → 401, 0 bytes.
  - Nothing was signed in to, saved, opened or searched there, so the new behaviour was not seen on production.

## Not verified

- **Links shared from the Android and iPhone apps**: they may have another form, or no coordinates. Then the label is still read, if there is one, and the pin comes from the address.
- **How the real reverse lookup names neighbourhoods in the owner's city**, and how close its street and number are to the place.
- That Google answers a request from Vercel's servers as it answered the coordinator's. If it does not, the page says so and the log has the reason.
- Nothing real was called: no Google, Nominatim or OpenAI request was made in this phase.
- The SQL tests were not run: no SQL changed.
- Any browser other than Chromium.

## Hosted database

Nothing applied. No query of any kind was run on the hosted project, and no file was touched there.

## Weight

- This phase, outside tests and this report: 255 lines added, 81 removed. Tests: 183 added.
- Lines of code at the root, excluding `casa/` and lockfiles: about 11,350 (`src/`, migrations, SQL tests, configuration).
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 7 (5 SQL, 2 TypeScript).
- Files in `supabase/migrations`: 8.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- A third note, `mantido`: a place that already has a pin, given a new link that could not be opened, keeps its pin, and the page says so and how to try again. Without it, a person correcting a pin would be told nothing.
- When the link could not be opened and "Buscar dados" goes on to the search, its notice says so first.

## Questions for the coordinator

- A place with a pin whose new link failed to open is not read again on the next save, because the link did not change and there is a pin: the person has to clear the link, save and paste it again. Should "Buscar dados" followed by a save read it again?

## Follow-ups for the owner

Acceptance script, on the phone:

1. Lugares, edit a place that has only a name. In Google Maps, press Share, copy the link, paste it in the map field and press "Buscar dados". Expect: neighbourhood, city and address filled and marked "Encontrado no link" or "Encontrado na busca"; nothing saved yet.
2. Check the neighbourhood and the number, correct what is wrong, save. Expect: "Salvo. O lugar está no mapa."
3. "Adicionar a Quero ir": paste only a link and press the button. Expect: the name filled too.
4. Paste a link in a place without a pin and save, without pressing the button. Expect: the pin, or a sentence that says why there is none.
5. If a link gives no pin, say which phone it was shared from: that is the case nobody has tested.
