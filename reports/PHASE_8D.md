# Phase 8D report

## Header

- Phase: 8D — where we have been, in colour; Nós opens on Viagens; one conversation per subject
- Date: 2026-12-22 (UTC)
- Pull requests: #506 Nós opens on Viagens, with the card of the map; #507 the page "Onde já estivemos"; #508 one conversation per subject; and the one that adds this file
- Commit on `main` after the merge of #508: `6c3fa2fd`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. Nós opens on Viagens, the order of the tabs, the links to Retrospectiva | done | `src/app/views.tsx`, `src/app/nos/page.tsx` |
| 2. The card in the list of trips | done | `src/app/nos/visited.tsx`; the row at the end of the list is gone |
| 2. The page: one map at a time, figure, map, chips, list by group | done | `src/app/nos/regions.tsx`; `mapa` and `grupo` in the address |
| 2. The dialog of a place, "Marcar país" with a choice that is typed | done | `EditSheet`, `src/components/combo.tsx`; `changeMark` in `src/lib/trips.ts` |
| 2. The six colours, the continents and regions | done | `src/app/globals.css`, `src/lib/regions.ts` with its test: every code of the appendix, every state |
| 3. The message names its conversation | done | `src/app/api/conversa/route.ts`; `handleMessage` in `src/lib/ai/agent.ts` takes the id, its only change |
| 3. What opens, the empty state, "Conversas", continuing an earlier one | done | `src/components/shell.tsx`, `talk-panel.tsx`; `OPEN_FOR` in `src/lib/talk.ts` |
| 3. The title, "Retomar a conversa", Pendências | done | `titleOf`; `src/app/talk-row.tsx`, `src/app/pendencias/page.tsx` |
| Addition 1: covers from `thumb.wikimedia.org` | done | `src/lib/wikimedia.ts` with its test; the addresses are those of Wikimedia's answer |
| Addition 2: flags on Windows | done | `src/app/fonts/`: "Twemoji Country Flags", woff2, 78 kB, with its licence beside it |
| Tests | done | `npm test` 80 pass; pgTAP 306 pass; lint, types and build clean |
| `CLAUDE.md`, `DECISIONS.md` | done | 79 lines; one line per decision |

## The fault to guard against

Production build, local Supabase, invented data, a stand-in for the model. Ten in a row of each, seen without a reload: a mark left in the page's window was still there at the end. All rows were run on the final code of #508. No page errors.

| Where | What was done, and what was seen | Conversation closed (390 px) | Conversation open (1280 px) |
| --- | --- | --- | --- |
| Map, a country | marked: its colour, its group, the figure | 10/10 | 10/10 |
| Map, a country | its date changed in the dialog | 10/10 | 10/10 |
| List of trips | the card shows the new count | 10/10 | 10/10 |
| Map, a country | "Tirar a marca" | 10/10 | 10/10 |
| List of trips | the card goes back | 10/10 | 10/10 |
| Map, a state | marked: its colour, its group, the figure | 10/10 | 10/10 |
| Map, a state | its date changed in the dialog | 10/10 | 10/10 |
| List of trips | the card shows the new count | 10/10 | 10/10 |
| Map, a state | "Tirar a marca" | 10/10 | 10/10 |
| List of trips | the card goes back | 10/10 | 10/10 |
| Conversation | a new one saves something: the page underneath shows it | 10/10 | 10/10 |
| Conversation | it opens in its own conversation, with its card | 10/10 | 10/10 |
| Conversation | "Desfazer": the page drops it | 10/10 | 10/10 |
| Conversation | send, "Nova conversa" at once: the answer comes to the first, with the dot | 10/10 | 10/10 |
| Conversation | the dot opens the first one, with the answer | 10/10 | 10/10 |
| Conversation | an earlier one, written in, is the open one and first in the list | 10/10 | 10/10 |

## Deviations

- **Which conversation is open is kept in a cookie**, not in the browser's storage beside the draft. The server reads the open conversation with every page and can only see a cookie. It holds the conversation's id and a time, and is dropped after 30 minutes.
- **On a computer the 30 minutes count with the panel open too**: the next page opened, or the return to the window, finds a new conversation. The prompt did not speak of a panel that stays open.
- **A suggestion made on WhatsApp has no "Ver a conversa" in Pendências**: the app does not open WhatsApp's conversations. It is confirmed or discarded there as before.
- **The flags come from the font on every system**, not only on Windows: CSS cannot tell the systems apart. A page without a flag does not load it.
- **"Onde já estivemos" does not show the tabs of Nós**, like the page of a trip. It has its own two.
- An address of before with only a year (`/nos?ano=…`) opens Viagens.

## Verified, and where

- On the agent's machine, on a production build with invented data, by script in Chromium:
  - the table above;
  - both maps at 320, 390 and 1280 px with nothing marked, with one region, and with every continent and every region of Brazil: no sideways scrolling;
  - a chip and "Voltar"; an address with a group that does not exist shows all; a territory that the list of countries has not gets its message;
  - the dialogs and the choice of a country by keyboard alone; the conversations by keyboard alone;
  - text at 200% at the three widths; reduced motion;
  - conversations with one message and with a hundred and thirty (the newest hundred, opened at the last one), the list with none, one and more than eight, at the three widths;
  - 29 minutes keep the conversation, 31 start a new one; the same on a computer left open;
  - a connection lost before and after the message arrived, a reload and a change of page while an answer is under way: nothing lost, nothing twice;
  - a conversation of someone else, of WhatsApp, or that does not exist: refused, and nothing written;
  - the WhatsApp door, with a secret of its own: one conversation up to 5h59, a new one at 6h01, a repeated message ignored, reminders sent; the app's conversations untouched;
  - pgTAP on a database made from nothing with the whole chain of migrations.
- Against the real `thumb.wikimedia.org`: one public photo at 960 px answered 200, with no redirect, and lets a browser read it.
- In CI: lint, type check, unit tests and build, green on the three pull requests. The checks of the old app on Netlify fail on every pull request, as before.
- On production, signed out, after #508: `/login` and the manifest 200; `/`, `/nos` and its addresses, `/pendencias` and `/api/conversa` 307 to `/login`; the new colours and the flag font are in the published style sheet.

Two faults were found by these checks and fixed before the merge: a long conversation opened at its first message, and at 320 px with text at 200% the buttons left no room for the title of the panel.

## Not verified

- **Wikimedia's answer to a search, with the sizes the app now asks for.** Commons refused the agent's machine every time (429, too many requests from an address it shares with others). The reading of the answer is tested on an invented one. If a size is missing, the app uses the smaller one, or the file itself when it is small; if none can be used, it says "Não achei uma foto que possa ser usada."
- The real model: every answer came from a stand-in. The prompt, the tools and what the model reads did not change.
- Signed in on production: nobody signed in.
- On Windows, a real phone and in Safari: only Chromium on Linux was used, where the flags came from the font.
- With a screen reader: names, roles and focus were checked in the page's structure, not heard.

## Hosted database

Nothing applied. The phase has no SQL.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 20,800 (19,900 before).
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 18 (9 SQL, 9 TypeScript).
- Files in `supabase/migrations`: 13.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None in the app. The owner allowed two hosts, `commons.wikimedia.org` and `thumb.wikimedia.org`, in the agent's cloud environment, for the check above.

## Questions for the coordinator

None.

## Follow-ups for the owner

- The acceptance script of the phase, on the phone and on the computer.
- "Buscar na Wikipédia" on one city: it is the only way to see the new address of the pictures at work.
- The old app's Netlify site is still connected to the repository, and its three checks fail on every pull request. It can be disconnected in Netlify.
