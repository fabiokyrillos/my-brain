# Phase 8E report

## Header

- Phase: 8E — the places still to go, in the same list; a Retrospectiva with warmth
- Date: 2026-12-22 (UTC)
- Pull requests: #510 the list of "Onde já estivemos"; #511 Retrospectiva, "Para lembrar" and "Rever o ano"; and the one that adds this file
- Commit on `main` after the merge of #511: `b5603ec4`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. Every country and state in the list, with its ring; the head of a group; "faltam" | done | `src/app/nos/regions.tsx`; `Disc` in `src/components/region-map.tsx` |
| 1. One touch marks; "Pôr data" and "Desfazer" | done | `markNow` in `regions.tsx`; one action, `mark`, and no form for each row |
| 1. "Ainda não fomos", "Buscar país" | done | `Fold`; `named` in `src/lib/text.ts` with its test |
| 1. A chip for every group, the fixed boxes | done | `box` in `src/lib/regions.ts` with its test |
| 1. "Marcar país" and "Marcar estado" leave the head | done | the dialog stays for a press on the map |
| 2. The year, the jar, "Para lembrar", the invitation, the months | done | `src/app/nos/year.tsx`, `remember.tsx` |
| 2. "Rever o ano" | done | `src/app/nos/review.tsx` |
| 2. The words | done | the form in `year.tsx`; `src/lib/moments.ts` with its test |
| 2. The paper in three sizes, one shadow | done | `src/components/paper.tsx`; `--shadow-paper` in `globals.css` |
| Tests | done | `npm test` 86 pass; pgTAP 306 pass; lint, types and build clean |
| `CLAUDE.md`, `DECISIONS.md` | done | 79 lines; one line per decision |

## The fault to guard against

Production build, local Supabase, invented data. Ten in a row of each, seen without a reload: a mark left in the page's window was still there at the end. All rows were run on the final code of #511. No page errors.

| Where | What was done, and what was seen | Conversation closed (390 px) | Conversation open (1280 px) |
| --- | --- | --- | --- |
| Map, a country | its ring: its colour, its group, the figure, "faltam" | 10/10 | 10/10 |
| Map, a country | "Desfazer": all of it back | 10/10 | 10/10 |
| List of trips | the card shows the new count | 10/10 | 10/10 |
| Map, a country | "Tirar a marca" | 10/10 | 10/10 |
| List of trips | the card goes back | 10/10 | 10/10 |
| Map, a state | its ring: its colour, its group, the figure, "faltam" | 10/10 | 10/10 |
| Map, a state | "Desfazer": all of it back | 10/10 | 10/10 |
| List of trips | the card shows the new count | 10/10 | 10/10 |
| Map, a state | "Tirar a marca" | 10/10 | 10/10 |
| List of trips | the card goes back | 10/10 | 10/10 |
| Retrospectiva | a moment saved: in its month and in the count of the year | 10/10 | 10/10 |
| Retrospectiva | a moment saved: comes up in "Para lembrar" | 10/10 | 10/10 |
| Retrospectiva | a moment saved: is in its place in "Rever o ano" | 10/10 | 10/10 |
| Retrospectiva | the `Tick`: the drawing of the jar and its count | 10/10 | 10/10 |
| Retrospectiva | "Desfazer" of the `Tick` | 10/10 | 10/10 |
| Retrospectiva | an edit: title, month and signature | 10/10 | 10/10 |
| Retrospectiva | an edit: in "Para lembrar" and in "Rever o ano" | 10/10 | 10/10 |
| Retrospectiva | a moment deleted: gone from the months and the count | 10/10 | 10/10 |
| Retrospectiva | a moment deleted: gone from "Para lembrar" and "Rever o ano" | 10/10 | 10/10 |

## Deviations

- **"Buscar país" looks in every continent, whichever chip is on.** Inside one continent, "Nenhum país com esse nome." could be false. While there is text, "Ainda não fomos" has no number.
- **The tilt of a paper gets smaller as its text gets longer** (whole up to about 400 characters). With the fixed tilt, the ends of a very long text would go past the edge of a phone.
- **On a computer the left column of Retrospectiva scrolls by itself** when a long moment makes it taller than the window. Without that, its buttons would be out of reach until the end of the months.
- **A year that is over and has no moment** shows "Guardar um momento" alone, without the invitation of the current month.
- **"Desfazer" on a paper taken out of the jar puts back the time when it went in**, not the present one.

## Verified, and where

- On the agent's machine, on a production build with invented data, by script in Chromium:
  - the table above;
  - the list with nothing visited and with a whole continent visited, at 320, 390 and 1280 px: no sideways scrolling;
  - three rings pressed one after the other; a place that the other person had marked first; a connection lost: the ring is empty again and the page says so;
  - "Pôr data" at 320 px, with one of the longest names; a chip with "0", "Voltar", a territory that the list has not;
  - the rings and "Desfazer" by keyboard: the focus goes to the next ring, and back;
  - a year with no moment, with one, with five and with fifty; a text of almost 4000 characters and a moment with no text;
  - "Rever o ano" by keyboard alone (the focus stays inside and goes back), by swipe, and with one moment; with more than thirty, one bar;
  - "Outro", sixty times: never the same twice in a row; the paper shown first stays when the page is refreshed;
  - text at 200% at the three widths; reduced motion;
  - pgTAP on a database made from nothing with the whole chain of migrations.
- In CI: lint, type check, unit tests and build, green on #510 and #511. The three checks of the old app on Netlify fail on every pull request, as before.
- On production, signed out, after #511: `/login` and the manifest 200; `/`, `/nos`, Retrospectiva and "Onde já estivemos" 307 to `/login`; the new styles are in the published style sheet.

## Not verified

- Signed in on production: nobody signed in.
- On a real phone, on Windows and in Safari: only Chromium on Linux was used. The swipe was made of touch events sent by the script.
- With a screen reader: names, roles and focus were checked in the page's structure, not heard.

## Hosted database

Nothing applied. The phase has no SQL.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 21,300 (20,800 before).
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 19 (9 SQL, 10 TypeScript).
- Files in `supabase/migrations`: 13.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

- With Samoa or Kiribati visited, the chip "Oceania" shows the whole world: the two are at opposite edges of the map, and a group with something visited keeps the box of Phase 8D, as asked. Should Oceania always go to its fixed box?

## Follow-ups for the owner

- The acceptance script of the phase, on the phone and on the computer.
- The old app's Netlify site is still connected to the repository, and its three checks fail on every pull request. It can be disconnected in Netlify.
