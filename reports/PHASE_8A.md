# Phase 8A report

## Header

- Phase: 8A — the conversation on every page, the bell, and a calmer Hoje
- Date: 2026-12-22 (UTC)
- Pull requests: #494 the shell; #495 the conversation on every page; #496 Pendências and Hoje; and the one that adds this file
- Commit on `main` after the merge of #496: `c04ced0b6fcaa9bd8170a1ba9f14d5e345d6e923`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The bar, the heads, the account | done | `src/components/nav.tsx`, `round-link.tsx`, `page.tsx` (`PageHead` with `root`), `src/app/mais/page.tsx` |
| 1. A root page's action in its block | done | "Nova tarefa", "Nova data", "Novo momento", "Nova visita", "Nova viagem", "Nova cidade", "Nova nota"; Finanças keeps its action strip |
| 1. The rail | done | "Conversa" at the top, "Pendências" with its count above the member's name |
| 2. The conversation, mounted once | done | `src/app/layout.tsx`, `src/components/shell.tsx`, `talk-panel.tsx`, `messages.tsx` |
| 2. An answer survives a change of page | done | Own route handler, `src/app/api/conversa/route.ts`, `maxDuration = 60`. Server actions run one at a time in the browser, so an action would have held the page's saves |
| 2. The draft survives | done | Session storage, tied to the member; checked over a change of page and a reload |
| 2. The newest hundred messages | done | `src/lib/conversation.ts`; checked with 130 |
| 2. "Anteriores" | done | Eight at a time, by day, read-only |
| 3. Pendências | done | `src/app/pendencias/`, `src/lib/pending.ts`, `isStale` in `src/lib/time.ts` |
| 3. The old things leave the lists | done | Hoje, Casa (one quiet line), Lembretes ("Antigos", last) |
| 4. Hoje | done | `src/app/page.tsx`, `talk-row.tsx` |
| Tests | done | One more: sixteen days late is "parado", fifteen is not. `npm test`: 54 pass |
| `CLAUDE.md`, `DECISIONS.md` | done | 78 lines; one line per decision |

## The fault to guard against

Production build (`next build`, `next start`), local Supabase, invented data, a stand-in for the assistant, 1440 px, every save and every page request held for 60 to 300 ms. No reload in any row.

| Page | Conversation | Saved ten times and seen | A message changes the page | "Desfazer" changes it back | Sent, page changed at once: answer arrived | …and the page reached shows what it saved |
| --- | --- | --- | --- | --- | --- | --- |
| Hoje | closed | 10/10 | yes | yes | 5/5 | 5/5 |
| Hoje | open | 10/10 | yes | yes | 5/5 | 5/5 |
| Finanças | closed | 10/10 | yes | yes | 5/5 | 5/5 |
| Finanças | open | 10/10 | yes | yes | 5/5 | 5/5 |
| Casa | closed | 10/10 | yes | yes | 5/5 | 5/5 |
| Casa | open | 10/10 | yes | yes | 5/5 | 5/5 |
| Nós | closed | 10/10 | yes | yes | 5/5 | 5/5 |
| Nós | open | 10/10 | yes | yes | 5/5 | 5/5 |
| Lembretes | closed | 10/10 | yes | yes | 5/5 | 5/5 |
| Lembretes | open | 10/10 | yes | yes | 5/5 | 5/5 |
| Pendências | closed | 10/10 | yes | yes | 5/5 | 5/5 |
| Pendências | open | 10/10 | yes | yes | 5/5 | 5/5 |

- In Pendências "saved" is "Recomeçar de hoje", and what is seen is the chore leaving; its message makes a proposal, and its way back is "Agora não" on the card.
- Run on the code of `main` after #496. Two earlier runs, on builds before the last corrections of the look, gave the same.

## Deviations

- The count is read by the layout and also by each page: the layout is not rendered again when the page changes, so the bell would have stayed old. Within one rendering the reads are shared.
- After a reload in the middle of an answer the app asks for it every three seconds, for at most 75 seconds after the question. An idle app never asks.
- "Próximos dias" says how many more things there are when five rows are not enough.
- "Adiar" opens the reminder's whole edit dialog, with the focus on the date.
- Answers to a proposal ("Confirmar", "Descartar") have no "Desfazer" in Pendências; a reminder created that way is deleted in Lembretes.
- The assistant's prompt and the result of its tool still tell it that the card says "Criar" and "Dispensar"; the buttons are "Confirmar" and "Agora não", as this prompt asks. Left alone because the prompt and the tools were not to change.
- "An edit dialog opened from an answer lies above the sheet": no card of an answer opens a dialog, only links, so there was nothing to check.
- `CLAUDE.md` had no line on motion to change; it has one now.

## Verified, and where

- On the agent's machine, on a production build with invented data, by script in Chromium: the table above; each way out of Pendências and its undo; at 320 px, the seven main pages without sideways scrolling; at 320 and 390 px with text at 200%, the four root pages; at 390 px, the sheet (modal, focus, Escape, the dimmed part, the browser's back, the draft); at 1100, 1280 and 1440 px, the panel; the keyboard alone from the bar to the bell, a way out and the conversation; reduced motion; the visual viewport made shorter, with the field above it; a proposal; a lost connection; a link in an answer; a reload in the middle of an answer; a second member never sees the first one's talk or draft.
- Found and fixed on the way: with text at 200% the title of a root page was cut in the middle of a word, and the control of a block pushed the page sideways.
- In CI: lint, type check, unit tests and build, green on the three pull requests. On #496 the build failed twice because a Google font could not be downloaded, and passed on the third run without a change.
- On production: signed out, after #496 (commit `c04ced0`, deployment successful): `/login` and the manifest 200; `/`, `/financas`, `/lar`, `/nos`, `/lembretes`, `/pendencias` and `/api/conversa` 307 to `/login`.

## Not verified

- With the real assistant: the answers came from a stand-in. The words of its answers and its real delays were not seen.
- On a real phone: the on-screen keyboard, the safe areas and the "back" gesture were only emulated, and in Chromium only, so not in Safari.
- With a screen reader: the roles, names and live regions were checked in the page's structure, not heard.
- Signed in on production: nobody signed in.

## Hosted database

Nothing applied.

## Weight

- Lines of code at the root, excluding lockfiles, maps and documents: about 20,900 (19,600 before).
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 12 (8 SQL, 4 TypeScript).
- Files in `supabase/migrations`: 11.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None beyond the deviations above.

## Questions for the coordinator

- May the assistant's prompt and tool say "Confirmar" and "Agora não"? It is one word in each of two files.

## Follow-ups for the owner

- The acceptance script of the phase, on the phone and on the computer.
