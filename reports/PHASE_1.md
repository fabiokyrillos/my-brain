# Phase 1 report

## Header

- Phase: 1 — the brain
- Date: 2026-12-20
- Pull requests: #445 My Brain v2, Phase 1: the brain; #446 Phase 1 report: production checks and merge commit
- Commit on `main` after the merge of #445: `ef31450492f659c9fdb77ab9aa721e84b4c4a179` (the merge of #446 adds only this file's update)

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| `/` Hoje: composer, conversation, reminders due today or overdue, link to `/casa` | done | `src/app/page.tsx`, `composer.tsx`, `conversation.tsx`. Browser pass (below). |
| `/registros`: timeline, filters (period, area, kind), text search, original read-only, edit summary/kind/area/date/visibility/people, delete | done | `src/app/registros/page.tsx`, `actions.ts`. Edit and two-tap delete exercised in the browser. |
| `/lembretes`: open by due date; complete, edit, delete; completed collapsed | done | `src/app/lembretes/page.tsx`, `actions.ts`. |
| Small navigation between the three | done | `src/components/nav.tsx`. |
| Delete needs a second tap in the page; no `alert`/`confirm`/`prompt` | done | `src/components/confirm-button.tsx`; the browser pass listens for dialogs (none opened); first tap only arms, second deletes. |
| One server-side loop behind one endpoint, session required, caller's client, no service role | done | Server action `sendMessage` (`src/app/actions.ts`) → `handleMessage` (`src/lib/ai/agent.ts`). `requireSession()` uses the cookie client; `grep -ri service_role src` → nothing. |
| 1. Store the message; one `app` conversation per member, new after six hours; last ten messages as context | done | `currentConversation`, `HISTORY = 10` in `agent.ts`. Local run: seven messages in one conversation. |
| 2. Call the model with tools until it answers | done | `runModel` in `agent.ts` (Responses API, at most six rounds). Exercised against a mock (see Not verified). |
| 3. Store the assistant message with ids saved, cited or proposed in `messages.data` | done | `MessageData` (`entries`, `reminders`, `proposals`, `sources`, `completed`, `failed`). |
| Tool `save_entry` | done | `src/lib/ai/tools.ts`. `raw_text` set from the message by the server; people matched case-insensitively and created; embedding from summary plus original. |
| Tool `search_entries` | done | Embeds the query, resolves a person name, calls `public.search_entries`, returns rows plus `count` computed in code. |
| Tool `set_reminder` | done | Inserts at once. |
| Tool `suggest_reminder` + card "Criar"/"Dispensar" | done | Inserts `pending_actions` (`kind = 'reminder'`, `proposed`); "Criar" inserts the reminder and marks `confirmed` with `result.reminder_id`; "Dispensar" marks `cancelled`. |
| Tool `list_reminders` | done | Reads `reminders`. |
| Tool `complete_reminder` | done | Calls `public.complete_reminder`. |
| "Desfazer" chip on every saved entry and created reminder; sources as links into `/registros` | done | `conversation.tsx`; links are `/registros?id=<id>`, which opens that entry. |
| System prompt rules | done | `src/lib/ai/prompt.ts`: all eleven rules, with the current local date, weekday and time zone (`members.timezone`, default `America/Recife`). |
| OpenAI: official `openai` package, server-only key, model ids in `src/lib/ai/models.ts` | done | `openai` 7.80.0; `src/lib/ai/openai.ts` imports `server-only`. |
| Embeddings `text-embedding-3-small`, 1536 dimensions | done | `models.ts`; the request sends `dimensions: 1536`. |
| Chat model id from `legacy` `docs/AI_AGENT.md`, checked against OpenAI's documentation | changed | `gpt-5.6-terra` (the legacy doc's chat model). Not checked against OpenAI's documentation: see Deviations. |
| Missing key or failed call: clear message, nothing lost; statement saved with null embedding and plain summary; later saves embed up to five older entries | done | `fallback` in `agent.ts`; `backfillEmbeddings` in `src/lib/data.ts`. Exercised locally (below). |
| Migration file with exactly the appendix SQL | done | `supabase/migrations/20261220181934_phase1_search.sql`. Not run on the hosted project. |
| `CLAUDE.md`: new confirmation rule, Layout, under 80 lines | done | 65 lines. |
| `DECISIONS.md`: three lines | done | Appended. |
| `OPENAI_API_KEY` in `.env.example`, no value | done | `.env.example`. |
| Report, PR, CI, squash-merge; production check in a second PR | done | #445 squash-merged as `ef31450`; production recorded by #446. |

## Deviations

- **Chat model id not confirmed against OpenAI's documentation.** `platform.openai.com` and `developers.openai.com` do not resolve from this session (not on its network allowlist), so no OpenAI page was read. Evidence that the id exists: `gpt-5.6-terra` is in the `ChatModel` list of the official `openai` package 7.80.0 (`node_modules/openai/resources/shared.d.ts`), next to `gpt-5.6-luna`, `gpt-5.6-sol` and `gpt-5-mini`. The request also uses `reasoning.effort: "low"`, `store: false` with `include: ["reasoning.encrypted_content"]`, and a strict `json_schema` final answer; none of these was tried against the real API. If any is refused, the person sees the fallback message and statements are still saved.
- The final answer is structured (`reply`, `sources`). Source ids are kept only if `search_entries` returned them in the same turn; any other id is dropped in code.
- Dates: the model gives a local date and, only when one was said, a time; the server builds `occurred_at` in the member's time zone (12:00 when no time). Reminders with no time are set at 09:00 local.
- "Desfazer" acts on one tap. The two-tap rule is applied to "Excluir" in Registros and Lembretes. "Desfazer" on a reminder created from a card also marks that card's action `undone`.
- The card-instalment rule is also enforced in code (`isCardInstalment` in `src/lib/vocab.ts`: "cartão" with "parcela"/"prestação"), in `set_reminder`, `suggest_reminder` and the reminder edit form.
- The text search in Registros uses words only (`search_entries` with no embedding), so loading the page never calls OpenAI. It shows at most 50 entries, with no paging.
- An entry opens inline (`<details>`); `/registros?id=<id>` shows that one entry open. No separate detail screen.
- Local stack: the core migration assumes the `vector` extension exists (it does on the hosted project). Locally it was run from a scratch copy with one extra migration, `create extension if not exists vector schema extensions;`, placed first. That copy is not committed.

## Verified, and where

- On the agent's machine:
  - `npm run lint`, `npm run typecheck`, `npm run build`: exit 0. Routes: `ƒ /`, `ƒ /lembretes`, `○ /login`, `ƒ /registros`, `ƒ Proxy`.
  - Local Supabase (CLI 3.7.0, images from Docker Hub): `20261220172306_core.sql` and `20261220181934_phase1_search.sql` applied without error. Two local test users and their `members` rows.
  - Agent loop and handlers, signed in through the publishable key (RLS on), with a local mock standing in for OpenAI's `/responses` and `/embeddings` (it scripts the tool calls a model would make for the acceptance script). 23 of 23 checks passed:
    - acceptance 1: entry `decision`/`work`/`private`, `raw_text` equal to the message, embedding set;
    - acceptance 2: `occurred_at` = yesterday 12:00 Recife (`…T15:00:00+00:00`), the person created and linked, and a `pending_actions` row (`reminder`, `proposed`, linked to the entry and the conversation);
    - acceptance 3: reminder created at once at 09:00 local;
    - a card-instalment reminder is refused;
    - acceptance 4: the source is the first entry, and an invented id is dropped;
    - acceptance 5: the person filter finds the dentist entry with yesterday's date;
    - acceptance 6: listing by date, with `count` from code;
    - one conversation for all the messages;
    - `complete_reminder` marks a one-off done and moves a weekly one to its next date;
    - an unknown person gives `count` 0, and bad tool JSON returns an error rather than a crash;
    - at most five entries per message;
    - an explicit time is honoured (08:30 Recife → 11:30 UTC);
    - the spouse sees only household entries, and none of the other member's messages or pending actions.
  - Without a key and with a failing model call: a statement is saved (plain summary = the text, `kind = note`; embedding null without a key), the reply explains in Portuguese, `failed: true`; a question is not saved. Backfill: with seven entries unembedded, one save embedded the new entry and five older ones (seven → two).
  - Browser (Playwright, iPhone 13 profile, `next build` + `next start` against the local stack and the mock), 10 of 10 checks: the composer clears after a send; "Criar" turns the card into a reminder chip; the answer shows its source as a link into `/registros`; "Desfazer" deletes the entry ("Registro desfeito."); the area edited in Registros is saved; the text search works; the first tap on "Excluir" only arms, the second deletes; "Concluir" in Lembretes moves the reminder to the collapsed "Concluídos" list.
- In CI: on #445 head `8268928`, `app` success and `casa` success; squash-merged as `ef31450`.
- On production (through the Vercel connector, 2026-12-20 19:20 UTC):
  - Vercel deployment `dpl_Fkxgc1oZegXsUT2bPwrLDKurqoc8`, target production, commit `ef31450`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `https://mybrain.maracatutech.com.br/login` → 200, `<html lang="pt-BR">`, title "Entrar · My Brain".
  - `https://mybrain.maracatutech.com.br/registros` without a session → ends at `/login` (`x-matched-path: /login`).

## Not verified

- Any call to the real OpenAI API: no key in this session, and OpenAI's hosts are not reachable from it. The model's own behaviour on the acceptance script (choice of tools, kinds, areas, dates, wording, refusal of money figures) is untested; only the loop and the handlers around it were exercised.
- The chat model id and request options against OpenAI's documentation (see Deviations).
- A sign-in with a real account on production, and the acceptance script on a phone.

## Hosted database

Nothing applied. No query of any kind was run on the hosted project in this phase.

## Weight

- Lines of code at the root, excluding `casa/`, lockfiles and Markdown: 2,228 (`src/` 1,833, migrations 288, CI 38, configs 69). This phase adds about 1,730 of them (1,605 in new files, 147 in changed files, less 22 removed).
- Dependencies in `package.json`: 15 (7 dependencies, 8 devDependencies); new: `openai`, `server-only`.
- Test files: 0.
- Files in `supabase/migrations`: 2.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- "Concluir" next to each reminder on Hoje.
- "Reabrir" for a completed reminder in Lembretes.
- A "por <name>" label on entries recorded by the other member, in Registros.
- The code-level card-instalment check (see Deviations).

## Questions for the coordinator

- `20261220172306_core.sql` fails on a fresh database unless the `vector` extension already exists in `extensions`. Should a later migration (or `supabase/config.toml`) make the local stack self-sufficient, or is the hosted project the only target?
- Is one tap right for "Desfazer", or should it also need a second tap?

## Follow-ups for the owner

- Add `OPENAI_API_KEY` to Vercel (Production), then redeploy so the running deployment reads it.
- Acceptance script, on the phone:
  1. "Hoje na reunião com o time decidimos adiar o dashboard para janeiro." Expect: saved as a work decision, with "Desfazer".
  2. "Ontem fui ao dentista, tenho que voltar em seis meses." Expect: saved with yesterday's date, plus a card suggesting a reminder six months ahead.
  3. "Me lembra de renovar o seguro do carro dia 10 de janeiro." Expect: a reminder created at once.
  4. "O que decidimos sobre o dashboard?" Expect: the answer, with the first entry as its source.
  5. "Quando fui ao dentista?" Expect: yesterday's date.
  6. "O que eu registrei essa semana?" Expect: the list.
  7. "Quanto gastei no mercado este mês?" Expect: no figure, and the note that finance comes later.
  8. Tap "Desfazer" on one entry, edit the area of another in Registros, complete the reminder in Lembretes.
- If step 1 answers "Não consegui falar com o assistente agora", the chat model id or a request option was refused: the Vercel function logs show the OpenAI error ("agent failed").
