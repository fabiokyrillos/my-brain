# Phase 4B report

## Header

- Phase: 4B — moments and places
- Date: 2026-12-21
- Pull requests: #463 My Brain v2, Phase 4B: moments and places; the second one, Phase 4B report: production check and merge commit, changes only this file
- Commit on `main` after the merge of #463: `b55a1d57cae79e754821a21485feba3a81fcbef5`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Migration file with exactly the appendix SQL | done | `supabase/migrations/20261221172317_phase4b_us.sql`, extracted by script from the prompt. Applied to a local stack only. |
| 1. `/nos`, navigation | done | `src/app/nos/`. Six items on one line at 390 and 320 px, no label cut, no horizontal overflow, also with every form open (12 checks). The labels are smaller under 390 and 360 px. |
| 1. Retrospectiva | done | Year selector, counts per member and "Casal" with the jar, moments newest first, "No potinho" / "Tirar do potinho", the jar's own quieter list, "Sortear" (says when the jar is empty), new, edit, delete. |
| 1. Lugares | done | List, search, kind, "Visitados" / "Quero ir", a place's own view (`lugar=<id>`) with links, visits and dishes, "Nova visita", "Adicionar a Quero ir", "Buscar prato", edit and delete of places and visits. Ratings are written by `formatRating` only. |
| 1. Forms show what was saved | done | Checked, selects included. When a save is refused, what was typed stays, dishes included. |
| 2. The seven tools, both channels | done | `src/lib/ai/us-tools.ts`. Members, places and cuisines are read from the tables when the prompt is built. Averages and dates reach the model as ready strings; the counts are the functions' own numbers. |
| 2. Undo | done | What the turn did is in `messages.data.us`; a chip for each with "Desfazer", and `undo_last`. |
| 2. Rules in the prompt | done | `src/lib/ai/prompt.ts`; the examples use `<lugar>` and `<prato>`, no invented name. |
| 2. At most ten lines on WhatsApp | done | The same helper as the house's lists. |
| Chores listed one per line | done | `src/lib/ai/prompt.ts`, WhatsApp channel. A prompt rule: see Not verified. |
| pgTAP file | done | `supabase/tests/us_test.sql`, 47 checks. `supabase test db`: `Files=4, Tests=140, Result: PASS`. `npm test`: 12/12. |
| `CLAUDE.md`, `DECISIONS.md` | done | 75 lines; eleven decisions added. |

## Deviations

- **The words of a place search are matched in code, not by `places_overview`.** The function compares letter by letter, so "japonês" does not find the cuisine "Japonesa", which is the phase's own example. The code asks the function for the rows (with the kind and the wishlist filters) and keeps those whose name, neighbourhood or cuisines match with accents, gender and plural ignored. The figures stay the function's, and the page and the conversation use the same search.
- `dishes` calls `search_visit_items` as it is; only when that finds nothing, it calls it again with the dishes whose names differ from the word by accents or ending ("acai").
- "Visitados" also lists, at the end, a place that has no visit and is not on "Quero ir" (its visit was deleted, or it was taken off the list). Otherwise it would show nowhere. A visited place put back on "Quero ir" shows in both lists.
- Undoing a visit also puts the place back on "Quero ir" when the visit had taken it off.
- A moment on a day to come is refused, on the page and in the conversation.
- A place whose name and neighbourhood differ from another's only by accents is refused on the page: the conversation could not tell them apart.
- "Nota 10": nothing is recorded until the person gives a rating from 1 to 5, as with a missing payment method. The handler refuses it too.
- When two moments of a year share a title, `moment_pot` takes a date as well.
- A link is shown only when it is a web address. An Instagram "@name" is accepted and becomes its page.
- `supabase test db` was run with the global CLI (2.106.0) from a copy of `supabase/` with its own name and ports, as in Phase 4A.

## Verified, and where

- On the agent's machine: isolated local Supabase stack (the seven migrations from an empty database), two fictitious members, invented rows, a scripted OpenAI mock, `next build` + `next start`, Chromium.
  - `npm run lint`, `npm run typecheck`, `npm test` (12/12), `npm run build`: exit 0.
  - SQL tests: 140/140.
  - WhatsApp door, 54 checks: a moment by the speaker, by the couple yesterday, for the other member; a future day, an unknown member and an empty title refused; the jar, in, out, twice, a title that does not exist; draw with the jar empty and with one note; a visit to a known place (other letter case, other accents), to a new one, to a place on "Quero ir"; two places of one name without and with the neighbourhood; ratings of 10 and 0 and a future day refused with nothing saved; a visit and its bill in one message; "Quero ir" added, repeated, taken off; "japonês" and "italiano" finding "Japonesa" and "Italiana"; dishes; a list over ten lines; "Desfazer" after each kind, two visits to one new place included; a correction in one turn.
  - Pages, 53 checks at 390 and 320 px, no page error, the chips in the app's conversation included.
  - The 42 browser checks of Phase 4A again, because the shared form component changed: all passed.
  - Signed out: `/nos` → 307 to `/login`; both WhatsApp routes without the header → 401.
- In CI: on #463 head `a14a70a`, `app` success (lint, typecheck, `npm test`, build) and `casa` success; squash-merged as `b55a1d5`; the run on `main` succeeded too.
- On production (2026-12-21, 17:43 UTC):
  - Through the Vercel connector: deployment `dpl_AzGGSABRPKgFHMpnkLyk4CF5aeYL`, target production, commit `b55a1d5`, state `READY`, aliased to `mybrain.maracatutech.com.br`. No runtime error listed in the hour before the check.
  - `/nos` and `/nos?ver=lugares` signed out: 307 to `/login`; the login page answers 200, title "Entrar · My Brain".
  - `POST` without `x-brain-secret`: `/api/whatsapp/inbound` → 401, 0 bytes; `/api/whatsapp/reminders` → 401, 0 bytes.
  - Nothing was signed in to or saved, and the reminders route was not called with the secret.

## Not verified

- The real model's choices: when it takes something for a moment, how it cleans the text, whether it picks the right place, dish or cuisine, and whether it lists the chores one per line. The mock scripts the calls.
- Real voice notes. They reach these tools as transcribed text, like a typed message.
- The hosted data and functions: nothing was queried there. How the copied moments and places look on the page is for the acceptance script.
- Browsers other than Chromium.
- Seen, not changed: in the app's conversation, a reply with one very long word (a long link) makes the page wider than a 320 px screen. The message bubble is from an earlier phase.

## Hosted database

Nothing applied. No query of any kind was run on the hosted project. The migration and the copy of the old data were done there by the coordinator before this phase.

## Weight

- This phase: `src/` +1,472 / −26; the given migration 252; SQL tests 161; documents about 130. About 2,020 lines in all, about 1,770 without the given migration. Over the rough range, under the limit of 2,200.
- Lines of code at the root, excluding `casa/` and lockfiles: about 9,700 (`src/`, migrations, SQL tests, configuration).
- Dependencies in `package.json`: 15 (7 + 8); none added.
- Test files: 5.
- Files in `supabase/migrations`: 7.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- `keep` in `NoticeForm`: a refused save does not empty the form. A visit with several dishes would be lost to one wrong rating.
- The rest is under Deviations.

## Questions for the coordinator

- Should `places_overview` and `search_visit_items` ignore accents themselves in a later migration (`unaccent`)? The code covers it today, by reading all the places at each search; that is fine for hundreds of places, not for many thousands.

## Follow-ups for the owner

Acceptance script:

1. Open "Nós", Retrospectiva. Expect: this year's moments with dates, texts and who marked them, and the counts at the top.
2. Mark one as "No potinho". Expect: it moves to the jar's list and the count changes; "Tirar do potinho" returns it.
3. "Sortear" with the jar empty, then with one moment in it. Expect: a message that it is empty, then that moment.
4. On WhatsApp, by voice: "Momento marcante: <something that happened today>." Expect: one line with the title it gave and the date; the moment on the page, with your words.
5. "Desfazer." Expect: it is gone.
6. Open Lugares. Expect: the places with visits, last visit and average rating; the search and the filters work.
7. On WhatsApp: "Fomos no <a place already there> ontem, nota 4, pedimos <a dish>, nota 5." Expect: the visit recorded on yesterday's date with the dish; the place now shows one more visit and a new average.
8. The same for a place that is not there. Expect: the reply says the place was created.
9. "Quero ir no <another place>." Expect: it is under "Quero ir"; after a visit is recorded it leaves that list.
10. "Qual <a cuisine> a gente gostou?" Expect: the places of that cuisine with their ratings, matching the page.
11. "Onde a gente comeu <a dish>?" Expect: the dish, the place, the date and its rating.
12. "Nova visita" on the page with two dishes. Expect: both saved with their ratings; the place's page opens.
13. Delete the test place ("Editar o lugar", "Excluir o lugar"). Expect: its visits go with it.
14. Answer "feito" to a "Casa hoje" message with several chores. Expect: the question lists them one per line.
