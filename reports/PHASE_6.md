# Phase 6 report

## Header

- Phase: 6 — the board, three leftovers, and the old Casa leaves the repository
- Date: 2026-12-22 (UTC)
- Pull requests: #475 Phase 6: the board, and the old Casa leaves the repository; the second one, with the production check, changes only this file
- Commit on `main` after the merge of #475: `bc123f59625886aa7a42cd88c6e105e71680310e`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The board on the first page | done | `src/app/board.tsx`, `src/lib/board.ts`, actions in `src/app/actions.ts`. With three notes the section is 198 px high at 390 px and 218 px at 320 px. |
| 1. The board in the conversation | done | `src/lib/ai/board-tools.ts`: `board`, `board_add`, `board_done`; undo and chips in `src/lib/board.ts`. |
| 2.1 "Nova cidade" | done | `CitiesView` and `CityForm` in `src/app/nos/cities.tsx`; `saveCity` in `src/lib/trips.ts` creates and edits. |
| 2.2 "Reduzir" on a visit's old photo | done | `src/app/nos/photos.tsx`, `replaceOldVisitPhoto` in `src/lib/photos.ts`. The upload, the row and the removal are one function, `replaceFiles`, which the tips now use too. |
| 2.3 and 3. `/casa` leads to `/lar` | done | `src/proxy.ts`, after the session check. |
| 3. The old Casa leaves | done, one addition | `casa/`, the rewrites, the link, the CI job and `vercel.json` (nothing was left in it) are gone. The addition is `public/casa/sw.js`: see Deviations. |
| Tests | done | `supabase/tests/board_test.sql`, 20 checks. |
| Migration file, `CLAUDE.md`, `DECISIONS.md` | done | The appendix's SQL; `CLAUDE.md` has 78 lines; 8 decisions. `AGENTS.md` said nothing about the old app. |

### What was checked before deleting `casa/`

- No import, build step, test or style outside it read a file in it. The only links were the ones removed: `next.config.ts`, `src/proxy.ts`, the CI job, `vercel.json`, and the exclusions in `eslint.config.mjs`, `tsconfig.json`, `.gitignore` and `src/app/globals.css`.
- `supabase/seed.sql` holds its own rows (192 countries loaded in a fresh local stack) and `public/maps/` its own two files. Lint, typecheck, tests and build ran with the folder gone.

### What still says "casa" or "netlify", and why

- The house's own page and words: `/lar`, the menu, "Casa hoje", the area and the money category "Casa", "Lembrete da casa", "Casal", "casa decimal".
- The old address: `src/proxy.ts` (the redirect) and `public/casa/sw.js`.
- History: reports of earlier phases, `DECISIONS.md`, applied migrations, the comment of `supabase/seed.sql`, one line each in `README.md` and `CLAUDE.md`, and the `source` value `'casa'` (`src/app/lar/page.tsx`, tests).
- "Netlify": only reports and `DECISIONS.md`. `CASA_ORIGIN` and "Casa antiga": the same.

## Deviations

- **`/casa/sw.js` is a real file, served without a session**, the one exception to "anything under `/casa` redirects". The old app installed a service worker at `/casa/`, which answers from the phone's cache, and a browser does not accept a redirect for the worker's own file. A phone that has it would keep opening the old app, and never see the redirect, even with the Netlify site off. The file removes the worker and its caches and opens `/lar`; it holds no data. It can go once both phones have opened the old address.
- **"Concluídas (N)" stays when the board is empty** and some note is ticked: otherwise the last note ticked by mistake could not come back. With no note at all, the section is only the box.
- **The word "mural" is also checked in code** for `board_add`: when neither the message nor the four latest of the conversation have it, the tool refuses and tells the model to use an entry or a reminder.
- **The state is always asked for** when a Brazilian city is created or edited in the form. Before, an edit without it could answer that the city already existed in another state.

## Verified, and where

- On the agent's machine: isolated local Supabase stack, two fictitious members, invented rows and images, `next build` + `next start`, Chromium. OpenAI was a local mock; a local proxy logged the calls to Supabase and made chosen ones fail.
  - `npm run lint`, `npm run typecheck`, `npm run build`: exit 0. `npm test`: 35/35.
  - `supabase test db`, on a stack started empty with every migration: 8 files, 272 checks, all pass. It ran from a copy of `supabase/` whose configuration turns off services the tests do not use.
  - The board, 25 checks: none, one and several notes; the other member sees them; a tick leaves before the answer comes; one with no network and one that the database refuses come back with a line; two quick ticks; no reload; edit in place, refused and saved, line breaks kept; back to the board, delete after asking; 60 ticked, 50 shown; 390 px and 320 px with three notes and two reminders, and editing at 320 px, nothing wider than the screen.
  - The conversation, 38 checks, WhatsApp door and app: the three tools, the undo of each, a part of a text, two that fit and the choice, two notes of one text told apart, 13 notes (ten and the rest on WhatsApp), the chip. Three sentences without "mural" for which the mock wrongly called `board_add`: refused, then saved as two entries and a reminder.
  - "Nova cidade" and "Reduzir", 19 checks: another state accepted; the same name and state refused with "Já existe a cidade … nesse estado."; a tip added to a city with no trip. The order upload, row, old file removed, read from the log; the photo of the other member made small while its old file stays, and the page says so; a failed upload and a failed row leave the photo as it was and no file behind; no button on photos of `place-photos`. Because the code is now shared: adding a photo to a visit and to a tip, and "Reduzir fotos antigas", still work.
  - `/casa`, 12 checks: `/casa`, `/casa/` and `/casa/qualquer/coisa` signed out to `/login`, signed in to `/lar`; `/casamento` is not taken for it; a browser with a stand-in for the old worker ends on `/lar` at the first opening, with no worker and no cache left.
  - The server's log had no note, path, address or caption.
- In CI, on #475: `app` (lint, typecheck, `npm test`, build) green. The checks of the Netlify site `casa-amor-fluxo` failed ("Deploy failed"): its settings said its base directory is `casa/`, which this phase deletes. Netlify's own log was not read. They will probably fail on every pull request until the site is turned off.
- On production (2026-12-22, 00:15 UTC):
  - Through the Vercel connector: deployment `dpl_G7JfC4cVDpRMQ43PwfRzK99pmosH`, target production, commit `bc123f5`, state `READY`.
  - `/`, `/lar`, `/casa` and `/casa/qualquer/coisa` signed out: 307 to `/login`; the login page answers 200.
  - `/casa/sw.js`: 200, the same file as in the repository.
  - `POST` without `x-brain-secret`: `/api/whatsapp/inbound` → 401, 0 bytes; `/api/whatsapp/reminders` → 401, 0 bytes.
  - Nothing was signed in to or saved there, so the board was not seen on production, nor `/casa` opening `/lar` for someone signed in.

## Not verified

- **The model's own choices.** The mock says which tool to call, so what the real model does with "anota no mural", "tira … do mural" or "anota aí" was not seen.
- **The real old worker on a real phone**, and any browser other than Chromium.
- **"Reduzir" with the real photo** of almost 10 MB: the invented ones had 2.3 MB.
- The hosted data was not read, so the board was not seen with the notes copied there.

## Hosted database

Nothing applied, and no query of any kind was run on it. No file there was created, changed or deleted. The migration in this pull request is the one the coordinator had already applied.

## Weight

- This phase, outside tests and documents: about 630 lines added (about 590 in `src/`, 26 of migration) and about 140 removed, besides `casa/`.
- The repository's files before: 494, 6.15 MB. After: 148, 1.51 MB. `casa/` was 352 files, 4.68 MB, 67,830 lines. The history keeps it, so a full clone does not shrink.
- Lines of code at the root, excluding lockfiles, maps and documents: about 16,000 (15,450 before).
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 10 (8 SQL, 2 TypeScript).
- Files in `supabase/migrations`: 11.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- `public/casa/sw.js` and the check of the word "mural" in code, both under Deviations.

## Questions for the coordinator

- **"Hoje" opens at the latest message when there is a conversation of the last six hours** (`scroll-to-latest.tsx`, asked for in phase 1.1). At such times the board is above the screen, not "at a glance". It was left as it is. Should the page open at the top, and go down only after a message is sent? It is a change of a few lines.

## Follow-ups for the owner

The Netlify site can be turned off: this repository no longer reaches it.

Acceptance script:

1. Open "Hoje". Expect: the section "Mural" with the notes that were open in the old app, and "Concluídas" with the others.
2. Write a note. Expect: it is at the top at once.
3. Tick a note. Expect: it leaves the list without a reload and is in "Concluídas". Put it back.
4. On WhatsApp: "Anota no mural: <algo>." Expect: one line; the note on the first page.
5. "O que tem no mural?" Expect: the notes, one per line, the same as the page.
6. "Tira <parte de uma nota> do mural." Expect: ticked. Then "desfazer". Expect: back on the board.
7. "Anota aí: <algo>", without the word mural. Expect: an entry in Registros, not a note on the board.
8. In Viagens, Cidades, "Nova cidade": a city with no trip. Expect: it is in the list, and a tip can be added to it. Delete it afterwards.
9. In Lugares, open the visit that has the photo of the old app. Expect: "Reduzir" beside it; after pressing, the photo opens at once.
10. Open the old address `/casa`, and the old app's icon on each phone that has it. Expect: the house's page.
11. Look at the menu. Expect: no "Casa antiga".
