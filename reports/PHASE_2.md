# Phase 2 report

## Header

- Phase: 2 — the WhatsApp door
- Date: 2026-12-21
- Pull requests: #449 My Brain v2, Phase 2: the WhatsApp door; #450 Phase 2 report: production check and merge commit
- Commit on `main` after the merge of #449: `491b5bab23cdc7a93a3feb4707498604fa6d5e6b` (the merge of #450 adds only this file's update)

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Both routes: `POST` only, `maxDuration = 60`, `x-brain-secret` checked in constant time, 401 with an empty body otherwise | done | `src/app/api/whatsapp/inbound/route.ts`, `src/app/api/whatsapp/reminders/route.ts`; `authorized()` in `src/lib/whatsapp.ts` compares SHA-256 digests with `timingSafeEqual` (equal lengths whatever the input). Unset `BRAIN_DOOR_SECRET` refuses everything. Locally: no header → 401 "", wrong secret → 401 "", `GET` → 405. |
| `/api/whatsapp/` excluded from the auth proxy | done | `src/proxy.ts` matcher. Locally the calls without a header got 401 from the route, not a redirect to `/login`. |
| Answer shape `{ "send": [{ "to", "text" }] }`, `to` always `members.phone` | done | `answer()` in `src/lib/whatsapp.ts`. Locally a message from the owner's number without the ninth digit was answered to the stored 13-digit number. |
| Inbound: author from `senderPn` / `remoteJidAlt` / `remoteJid` ending `@s.whatsapp.net`; top-level `sender` never read | done | `parseInbound()`. Exercised with a plain `remoteJid`, with `@lid` + `senderPn`, with `@lid` + `remoteJidAlt`, and with `@lid` alone (ignored). |
| Ignore other events, `fromMe`, groups, broadcasts, status, non-members | done | Each returned `{"send":[]}` locally (`connection.update`, `fromMe: true`, `…@g.us`, `status@broadcast`, an unknown number). |
| Number matching by area code + last eight digits | done | `phoneKey()` in `src/lib/whatsapp.ts`; `findMemberByPhone()` in `src/lib/supabase/system.ts`. No real number in code, tests or this report: local checks used fictitious `55 99 …` numbers. |
| `external_id` = `wa:` + `data.key.id`; a repeated id answers `{ "send": [] }` | done | `handleMessage` inserts the user message with `external_id`; a `23505` from `messages_external_id_idx` returns `null` and the route answers empty. Locally the same id sent twice: first answered, second `{"send":[]}`, one entry. |
| Text from `conversation` / `extendedTextMessage.text` | done | Both shapes exercised locally. |
| Voice note: `gpt-4o-transcribe`, `audio/transcriptions`, language `pt`; transcript becomes `raw_text`; `messages.data` marks audio; Portuguese answer when missing or untranscribable | done | `TRANSCRIBE_MODEL` in `src/lib/ai/models.ts`, `transcribe()` in `src/lib/ai/openai.ts`. The mock logged `model=gpt-4o-transcribe`, `language=pt`, file `voice.ogg` `audio/ogg`. The entry's `raw_text` was the transcript; the user message's `data` was `{"audio": true, "seconds": 7}`. No `base64`, and a 400 from the transcription endpoint, both answered "Não consegui entender o áudio. Pode mandar de novo ou escrever?". |
| Anything else gets one short answer | done | An `imageMessage` was answered "Por enquanto eu entendo só texto e mensagens de voz." Reactions, edits and deletions are ignored (see Deviations). |
| Unparsable payload: log key names only, answer `{ "send": [] }` | done | Logged `whatsapp inbound: unreadable payload, keys: event, data, data.foo`; a non-JSON body logged `body is not JSON`. |
| `src/lib/supabase/system.ts`, `server-only`, the only user of `SUPABASE_SECRET_KEY`, imported only by the two routes | done | `grep -rn SUPABASE_SECRET_KEY src` → `system.ts` only; `grep -rn supabase/system src` → the two routes only. |
| Opening a member session: `getUserById` → `generateLink(magiclink)` → `verifyOtp({ token_hash, type })` on a fresh publishable-key client; member client from the access token; sign out after the turn | done | `openMemberSession()`. `type: "email"`, the type the Supabase docs give for a magic-link token hash (`magiclink` is its deprecated alias); on the local stack both worked, and `generateLink` reports `verification_type: magiclink`. Sign-out uses `scope: "local"`: the default (`global`) would also sign the member out of the app. Locally: after the door's turn, a password session of the same member still refreshed; after the whole run `auth.sessions` and unrevoked `auth.refresh_tokens` were 0. Three links in a row hit no rate limit. |
| `handleMessage` with channel and source `whatsapp`, under the member's RLS | done | `handleMessage(session, text, door)` in `src/lib/ai/agent.ts`; entries saved on WhatsApp have `source = 'whatsapp'`; the WhatsApp conversation has `channel = 'whatsapp'`. |
| `undo_last` (also in the app) | done | `undoLast()` in `src/lib/ai/tools.ts`: the latest assistant message of the conversation with entries or reminders, deleted under RLS, the message's `data.undone = true`, a confirmed suggestion's row marked `undone`. Locally on WhatsApp: "desfazer" removed the entry; a second "desfazer" reported nothing left. In the app: "desfazer" removed the entry, and its chip turned into "Registro desfeito." |
| `suggest_reminder` asks with the date; `resolve_suggestion` reuses the code behind "Criar" / "Dispensar" | done | `confirmSuggestion` / `dismissSuggestion` in `src/lib/data.ts`, now called by both the app's actions (`src/app/actions.ts`) and the tool. Locally: voice note → entry dated yesterday + suggestion `proposed`; "sim" → suggestion `confirmed`, reminder created. |
| Reply text rules and channel in the system prompt | done | `CHANNELS` in `src/lib/ai/prompt.ts`: plain text, one line for what was saved, no Markdown or links, dates in the sentence, sparse `*bold*`, the yes/no question, the "feito" rule. The mock saw "Channel: WhatsApp" on door turns and the app text on app turns. The model's own wording was not seen (see Not verified). |
| Reminders endpoint: `claim_due_reminders`, Portuguese text, stored in the member's `whatsapp` conversation, `send` list | done | `src/app/api/whatsapp/reminders/route.ts`. Text: title in bold, notes, "Quando: hoje, dom., 20 de dez. de 2026, às 21:38.", "(Lembrete da casa)" when household, and `Responda "feito" quando concluir.` Locally: a due private reminder went to its owner once; the next run returned `{"send":[]}`; a household reminder went to both members and was stored in each one's WhatsApp conversation; "feito" then completed it through `list_reminders` → `complete_reminder`. |
| Sticky navigation | done | `src/components/nav.tsx`: `sticky top-0` with a white band. Chromium at 390×320 after scrolling to the end: nav top at 0 px on Hoje (scrolled 1,893 px of a 40-message conversation), Registros and Lembretes, links visible. |
| Migration file with exactly the appendix SQL | done | `supabase/migrations/20261221002556_phase2_whatsapp.sql`. Applied to the local stack only (after the two earlier migrations): `ALTER TABLE`, `CREATE INDEX`, `CREATE FUNCTION`, `REVOKE`, `GRANT`. |
| `.env.example`, `CLAUDE.md` (under 80 lines), `DECISIONS.md` | done | Two empty variables added; `CLAUDE.md` is 67 lines, with the secret-key rule under Product rules and the new files in Layout; eight decisions added. |

## Deviations

- Reactions, edits, deletions, poll votes and key exchanges (`reactionMessage`, `protocolMessage`, `editedMessage`, `pollUpdateMessage`, `keepInChatMessage`) are ignored with `{ "send": [] }` instead of getting the "text and voice notes" answer: a 👍 on one of the assistant's replies would otherwise get that answer every time.
- A message wrapped in `ephemeralMessage` (disappearing messages turned on) is unwrapped once and read as usual.
- `CLAUDE.md` had no explicit "no service role" line to rewrite; the secret-key rule was added as a new line under Product rules.
- `.gitignore` gained `supabase/.branches` and `supabase/.temp`, which the Supabase CLI writes when the local stack starts.
- A repeated message id is detected when its user message is stored, which is after transcription: a voice note delivered twice is transcribed twice and saved once.

## Verified, and where

- On the agent's machine, against a local Supabase stack (CLI 3.7.0, all three migrations applied) and a scripted OpenAI mock (`OPENAI_BASE_URL`), with `next build` + `next start`:
  - `npm run lint`, `npm run typecheck`, `npm run build`: exit 0. Routes: `ƒ /`, `ƒ /api/whatsapp/inbound`, `ƒ /api/whatsapp/reminders`, `ƒ /lembretes`, `○ /login`, `ƒ /registros`, `ƒ Proxy`.
  - Guards and parsing (17 calls): see the checklist rows above.
  - The acceptance script, steps 1 to 6, from two fictitious members, with the owner's number arriving with and without the ninth digit and as `@lid`:
    1. Statement → entry with `source = whatsapp`, answer to the stored number; same id again → `{"send":[]}`.
    2. "desfazer" → entry deleted, message marked undone.
    3. Voice note → transcript saved as `raw_text`, dated yesterday, suggestion proposed; "sim" → reminder created.
    4. "Me lembra de ligar para o contador hoje às HH:MM" (a minute in the past) → reminder; reminders run → one announcement; second run → nothing; "feito" → `done_at` set.
    5. "O que eu registrei hoje?" → `search_entries` for today.
    6. The spouse's "O que você sabe sobre o carro?" → 0 rows; the owner's same question → 1 row. RLS held for the door's sessions.
  - The app: a send and a "desfazer" through the composer (Chromium) still work; the sticky nav, as above.
- In CI: on #449 head `2bc3e8c`, `app` success and `casa` success; squash-merged as `491b5ba`.
- On production (through the Vercel connector, 2026-12-21 00:47 UTC; this session's network does not reach the domain directly):
  - Deployment `dpl_CJEif2Bi6cMiYdQ481L2yLDF8HBN`, target production, commit `491b5ba`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `https://mybrain.maracatutech.com.br/login`: 200, title "Entrar · My Brain".
  - `GET /api/whatsapp/inbound` and `GET /api/whatsapp/reminders`: 405 with an empty body, `x-matched-path` the route itself. Both routes are live and the auth proxy no longer sends them to `/login`.

## Not verified

- On production, the 401 for a `POST` without `x-brain-secret`. The Vercel connector fetches with `GET` only, and the domain is not on this session's network allowlist. The same build answered 401 locally (see above). Check from any terminal: `curl -i -X POST https://mybrain.maracatutech.com.br/api/whatsapp/inbound` → `401`, empty body (same for `/api/whatsapp/reminders`).
- The real model's behaviour with the new tools and the WhatsApp prompt: whether it calls `undo_last` and `resolve_suggestion` at the right moments, asks with the date, keeps replies short and plain, and asks which reminder when "feito" is ambiguous. The mock scripts the tool calls; only acceptance steps on the phone show this.
- Real transcription quality and Evolution's real audio payload (`message.base64` with "Download media" / base64 on in the Evolution webhook settings).
- The magic-link flow against the hosted project (its auth settings, rate limits, and that `generateLink` sends no e-mail there). Locally no e-mail was sent and no limit was hit.
- n8n and Evolution end to end, and WhatsApp's rendering of `*bold*`.
- Vercel's request body limit for long voice notes in base64 (about 4.5 MB per request on Vercel functions): a voice note of several minutes may exceed it.

## Hosted database

Nothing applied. No query of any kind was run on the hosted project. Migration `20261221002556` was applied there by the coordinator before this phase; the repository now holds the same SQL.

## Weight

- Lines of code at the root, excluding `casa/`, lockfiles and Markdown, counted as in Phase 1: about 2,895 (`src/` 2,439, migrations 349, CI 38, configs 69). This phase: +574 / −59 including `.env.example`, `.gitignore` and the 56-line migration; `src/` +507 / −59.
- Dependencies in `package.json`: 15 (7 + 8); none added.
- Test files: 0.
- Files in `supabase/migrations`: 3.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- Ignoring reactions, edits and deletions, and unwrapping disappearing messages (see Deviations).
- A household reminder's announcement says "(Lembrete da casa)" on its own line; the notes, when present, are on the line under the title.

## Questions for the coordinator

- None blocking. Should a voice note that is too long for one request be answered with a message (it currently fails before reaching the app, so n8n gets an error, not a `send`)?

## Follow-ups for the owner

- In Evolution, the webhook for `MESSAGES_UPSERT` must include the media as base64 ("Webhook base64" on), or voice notes arrive without audio and get "Não consegui entender o áudio".
- In n8n, both workflows send the header `x-brain-secret` with the value of `BRAIN_DOOR_SECRET`, `POST` to `https://mybrain.maracatutech.com.br/api/whatsapp/inbound` and `/api/whatsapp/reminders`, and send each item of `send`.
- Acceptance script (from his own WhatsApp, to the My Brain number):
  1. Text: "Hoje fechei o relatório mensal do cliente." Expect: a short answer saying it was saved; the entry appears in Registros.
  2. Text: "desfazer". Expect: the answer that it was removed; the entry is gone from Registros.
  3. Voice note: "Ontem levei o carro na revisão, a próxima é em seis meses." Expect: saved with yesterday's date, and the question whether to create a reminder. Answer "sim". Expect: the reminder in Lembretes.
  4. Text: "Me lembra de ligar para o contador hoje às HH:MM", ten minutes ahead. Expect: at that time, within five minutes, the reminder arrives on WhatsApp. Answer "feito". Expect: it moves to Concluídos.
  5. Text: "O que eu registrei hoje?" Expect: the list.
  6. From his wife's WhatsApp: "O que você sabe sobre o carro?" Expect: no entry of his, because his are private.
  7. In the app, on a long conversation: the navigation stays at the top.
