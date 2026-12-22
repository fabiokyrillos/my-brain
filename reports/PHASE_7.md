# Phase 7 report

## Header

- Phase: 7 — one look, one way to do each thing
- Date: 2026-12-22 (UTC)
- Pull requests: #477 tokens, fonts and shared pieces; #478 navigation, Mais, action strip and loading; #479 one pattern per action, on every page; #480 computer layout, keyboard, installable; #481 and #482 and #483, the repair described under "A fault that reached production"; and the one that adds this file
- Commit on `main` after the merge of #483: `89c4a558fe0a5de276323990e863d78b4e705502`

## A fault that reached production

- **What a person saw:** something just saved (an item of the shopping list, a photo, sometimes a row put back by "Desfazer") did not appear until the page was opened again. It was saved. Nothing was lost, but someone may have added the same thing twice.
- **When:** from about 12:17 to 13:03 UTC (09:17 to 10:03 in Recife) on 2026-12-22, and again for two or three minutes around 13:24 UTC.
- **Cause:** Next.js 16.2 with a `loading.tsx` above the page: the answer to a refresh arrives and the page keeps the old content. The code from before this phase does the same once it is given a plain `loading.tsx`. It came in with #478 and my checks of #478 to #480 did not catch it; repeating one save ten times did, while testing for this report.
- **Repair:** #481 took the files out; #482 brought them back, meant to come with Next.js 16.3.8. **I left `package.json` and the lockfile out of that commit**, so the fault came back until #483, minutes later.
- **Not shown after a save, on production builds:**

| | 16.2.10 | 16.2.12 | 16.3.8 (a clean checkout of `main` at `89c4a55`) |
| --- | --- | --- | --- |
| add to the shopping list | 12 of 12 | 12 of 12 | 0 of 12 |
| first photo of a visit | 5 of 10 | not run | 0 of 10 |
| tick and undo on Hoje | 1 of 10 | not run | 0 of 10 |
| new transaction | not run | not run | 0 of 10 |

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. Tokens and fonts | done | `src/app/globals.css` (`@theme`), `src/app/layout.tsx` (`next/font/google`). Tailwind's own colours, sizes and radii are off. No old class (`text-sm`, `stone-`, `amber-`, `rounded-lg`, `outline-none`…) is left in `src/`. |
| 2. Shared pieces | done | `src/components/`; the list is below. |
| 3. Navigation | done | `src/components/nav.tsx`, `/mais`. |
| 4. Pages | done | Hoje, Finanças, Casa, Nós, Registros, Lembretes, `/login`, the error pages. The old addresses tried still work. |
| 5. States | done, with the fault above | Nine `loading.tsx`; `Empty`; refusals in a `Notice` with the text kept; "Salvo."; the line with "Desfazer". |
| 6. Computer | done | `Columns` and `beside` in `src/components/page.tsx`. Enter sends from 1024 px, and the line under the field says so. |
| 7. The app on a phone | done | `src/app/manifest.ts`, `icon.tsx`, `apple-icon.tsx`, `themeColor`, the matcher of `src/proxy.ts`. No service worker, no push. |
| `CLAUDE.md`, `DECISIONS.md` | done | 79 lines; 24 decisions. |

## The shared pieces, and where each is used

| Piece | Where |
| --- | --- |
| `Page`, `PageHead` | every page but `/login` |
| `Columns` | Finanças, Compras, Retrospectiva, a place, a trip, a city, a tip, "Países e estados" |
| `Block`, `Rows`, `Row`, `Empty` | every list: Hoje, Finanças and the import, Casa, Nós, Registros, Lembretes (the board has notes, not `Row`) |
| `DayMonth`, `Late` | dates of Finanças, Datas, moments, trips; what is late on Hoje, Casa, Lembretes |
| `Tick`, `TipTick` | reminders, chores, shopping, notes, tips |
| `Disclosure`, `Fold` | every form that opens inside a page |
| `NoticeForm`, `DeleteForm`, `ConfirmButton` | every form that saves inside a page; every deletion |
| `AddRow` | Compras, a trip's checklist |
| `button.*`, `SubmitButton`, `WorkButton` | every button but the ones listed below |
| `Tabs` | Finanças, Casa, Nós (`src/app/views.tsx`), "Quero ir" / "Já fomos", the filter of tips |
| `Field`, `Select`, `CheckField`, `ClearLink`, `BackLink`, `Notice`, `Icon`, `LinkPending`, `PageLoading` | wherever there is one |
| Action strip | Hoje (composer), Finanças, "Novo lançamento", the import |

### Where a pattern was not applied, and why

- **A trip's checklist** keeps ticked items in place, crossed out, instead of making them leave: it is read as a whole while packing. The same button puts an item back.
- **A recurrence's "Ativa"** is a switch, not a `Tick`: it is a state, not something done.
- **The photos' small squares, "Adicionar fotos" and the large view** have their own markup: a picture is the button, and a file field needs a `<label>`.
- **`/login`** has no `Page`: there is no navigation nor anything to undo.
- **The composer's round button** is its own: no other button has only an icon on a phone and a label on a computer.
- **The map's pins** (`pin-map.tsx`) keep literal classes, as the prompt says.

## Deviations

- **Next.js went from 16.2.10 to 16.3.8** (and `eslint-config-next` with it), which the prompt did not ask for. It is the smallest version tried in which the loading states are safe. No package was added to `package.json`. To go back, the nine `loading.tsx` have to leave too.
- **Seven pull requests instead of four**, and this one: the repair.
- **Undoing a recurring reminder** writes its old date back through the existing "edit" action, because "reopen" would keep the next date. The seconds of the time are lost, and the mark that says it was already sent is cleared, so WhatsApp may send that reminder once more.
- **The filters of Finanças are always open on a computer** by CSS (`::details-content`). An older browser shows the "Filtrar" button instead.
- **The names in the bar** stop growing with the text size at 3.9% of the width: beyond it five do not fit side by side.
- **At 200% text a computer 1280 px wide gets the phone's layout**, because the widths are in `rem`.

## Verified, and where

- **On the agent's machine.** Local Postgres and PostgREST with the repository's migrations and invented rows, `next build` + `next start`, Chromium. **Sign-in and Storage were small stand-ins, not Supabase's own**, whose images the network did not allow. No OpenAI key: the assistant's answer was always the one for when it cannot be reached.
  - `npm run lint`, `npm run typecheck`, `npm run build`: exit 0. `npm test`: 35 of 35.
  - **320 and 390 px:** 22 pages and views, no sideways scroll; at 320 every form open, and no finger control under 44 px except links whose whole row is the target and the map's credit.
  - **768 px:** the same 22, no sideways scroll; Hoje and Finanças looked at one by one.
  - **1280 px:** the same 22, no sideways scroll; every form open; two columns on Hoje and Finanças, the figures side by side.
  - **Text at 200%:** Hoje, Finanças and "Novo lançamento" at 390 and 1280: nothing cut, no sideways scroll.
  - **Keyboard alone, at 1280:** every stop on Hoje and Finanças has the ring and is not covered; tick, "Desfazer" and the focus back on the item; Shift + Enter and Enter; an empty form goes to "Valor" with the red border; Escape disarms a deletion and closes an edit.
  - **Tick and undo** on Hoje (reminder, chore, note), Lembretes, Casa, Compras, a city's tips, a tip, a checklist; "Desfazer" of a saved entry in the conversation.
  - **Refused saves:** chore, reminder, note, message, transaction, deletion and undo each say so; what was typed stays.
  - **Slow network:** the loading texts of Hoje, Finanças, Casa, Nós, Registros, Lembretes and Mais. **Empty database:** 16 pages.
  - Adding a photo to a visit and opening it; the preview of a statement; sign-out; the skip link.
  - Run on 16.2.10 only, and not again after the change of version: every form open at 320 and 1280, the empty database, the preview of a statement. All the rest was run again on 16.3.8.
  - No session: the manifest, the icons and `/casa/sw.js` answer 200; everything else tried leads to `/login`.
- **In CI:** `app` green on each of the seven. The checks of the Netlify site `casa-amor-fluxo` fail on every pull request, as `reports/PHASE_6.md` explains.
- **On production** (2026-12-22, after #483), signed out:
  - Vercel: `dpl_Fk6SX78fF7zdMfTdntLm6XMJCkN8`, commit `89c4a55`, state `READY`.
  - `/login`, the manifest, the four icons and `/casa/sw.js`: 200. `/`, `/financas`, `/lar`, `/nos`, `/mais`, `/registros`, `/lembretes`, `/casa`: 307 to `/login`.
  - `POST` without the secret to both WhatsApp routes: 401, 0 bytes.

## Not verified

- **Nothing signed in on production.** The pages with the owner's data were not seen.
- **No real phone:** adding to the home screen, how the icon is cut, the keyboard over the composer, the safe area of an iPhone. On an iPhone the installed app may ask to sign in once more.
- **No browser but Chromium**: not Safari, not Firefox. No screen reader.
- **The map's tiles**: OpenStreetMap was not reachable; the pins and the frame were seen.
- **Against Supabase's own sign-in and Storage**, nothing of this phase. A real answer of the assistant, "Reduzir" of old photos, "Buscar dados" and the photos of a tip were not run.
- **`npx supabase test db`** was not run: no SQL changed.

## Hosted database

Nothing applied.

## Weight

- `src/` in this phase: 3,610 lines added, 2,124 removed. `src/components/` has 22 files.
- Lines of code at the root, excluding lockfiles, maps and documents: about 17,500 (16,000 before).
- Dependencies in `package.json`: 17 (8 + 9); none added, two at a new version.
- Test files: 10 (8 SQL, 2 TypeScript).
- Files in `supabase/migrations`: 11.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- The new version of Next.js.
- `/?escrever=1` opens Hoje with the composer ready; "Pedir um lembrete", on an empty Lembretes, uses it.

## Questions for the coordinator

- None is needed before the next phase. Undoing a recurring reminder can make WhatsApp send it again: is that acceptable, or should a later phase give it a function of its own?

## Follow-ups for the owner

1. **Look for doubles** in Compras, and in anything else added between 09:17 and 10:03 in Recife on 22 December.
2. Turn off the Netlify site `casa-amor-fluxo`, whose checks fail on every pull request.
3. Go through this on your phone and on a computer:
   1. Open the app on the phone: Hoje at its top, "Para hoje" and "Mural" in view, the bar at the bottom.
   2. Tick a reminder: it leaves, and "Lembrete concluído" shows with "Desfazer". Press it: the reminder is back.
   3. Tick a chore on Hoje, without leaving the page, and undo it.
   4. Write a note with "Nova nota", tick it, find it under "Ver concluídas".
   5. Send a message: the page goes to the answer, with "Pensando…" while it works.
   6. Finanças: the figures, and "Lançar" at the bottom. Only open the form: the amount comes first.
   7. Casa; Nós, with four tabs: open a trip and jump to its checklist; Mais: Registros, Lembretes, Sair.
   8. On a computer: the names at the left, Hoje in two columns, the figures of Finanças side by side. Go through Hoje with Tab and tick with the keyboard.
   9. Add the app to the home screen and open it from there.
