# Phase 2.1 report

## Header

- Phase: 2.1 — fixes from the first real WhatsApp messages
- Date: 2026-12-21
- Pull requests: #451 My Brain v2, Phase 2.1: fixes from the first real WhatsApp messages; #452 Phase 2.1 report: production check and merge commit
- Commit on `main` after the merge of #451: `6903e6530f57b7dd66b08fbd179d472cffbf0f1f` (the merge of #452 adds only this file's update)

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. Strip the device suffix from the sender's JID | done | `parseInbound()` in `src/lib/whatsapp.ts`: the part before `@`, then before `:`, then digits only. It applies to whichever of `senderPn`, `remoteJidAlt`, `remoteJid` is picked. `Inbound` gains `device: boolean`, used only for the log line. Locally `558199990000:62@s.whatsapp.net` in both fields was answered and stored (see below). |
| 2. Never drop a message without a trace | done | `src/app/api/whatsapp/inbound/route.ts`: a parsed message whose sender is no member logs `whatsapp inbound: sender is not a member (<n> digits, device suffix: yes\|no)` and answers `{ "send": [] }`. No number, name or text in the line. |
| 3. A failed member lookup is not an unhandled exception | done | Same route: `findMemberByPhone` inside `try`; on a throw, `console.error("whatsapp inbound: member lookup failed", <message>)` and `503` with an empty body. Locally with a wrong secret key: 503, 0 bytes. |

## Deviations

None.

## Verified, and where

- On production, by the coordinator (n8n executions and production logs, 2026-12-20), the real `messages.upsert` payload of the owner's Evolution version:
  - `event` is `messages.upsert`; `data.key` has `remoteJid`, `remoteJidAlt`, `fromMe`, `id`. There is no `senderPn`.
  - A message typed on the phone has `remoteJid` and `remoteJidAlt` as `<digits>@s.whatsapp.net`, 12 digits (no ninth digit).
  - A message typed on WhatsApp Web or Desktop (a linked device) has a device suffix in both fields: `<digits>:<device>@s.whatsapp.net`, e.g. `558199990000:62@s.whatsapp.net`.
  - Text is in `data.message.conversation`, next to `messageContextInfo`.
  - A voice note is `data.message.audioMessage` with `mimetype` `audio/ogg; codecs=opus` and `seconds`. With "Webhook Base64" off in Evolution there is no `base64` anywhere in the payload.
  - Results then: the voice note from the phone was answered "Não consegui entender o áudio" (base64 off: the owner's setting, not a defect). Three texts from WhatsApp Web got `{ "send": [] }`, no log line, nothing stored. While `SUPABASE_SECRET_KEY` was wrong in Vercel, the route answered 500 with an empty body.
- On the agent's machine, against a local Supabase stack (CLI 3.7.0, the three migrations applied) and a scripted OpenAI mock (`OPENAI_BASE_URL`), with `next build` + `next start`, one fictitious member with `members.phone` `5581999990000`, payloads in the shape above:
  - `npm run lint`, `npm run typecheck`, `npm run build`: exit 0.
  - `remoteJid` and `remoteJidAlt` both `558199990000:62@s.whatsapp.net`, text in `conversation` next to `messageContextInfo` → `{"send":[{"to":"5581999990000","text":"Anotado."}]}`, 200; an entry with `source = whatsapp` and the message's `raw_text`; the user message stored with `external_id` `wa:<id>`.
  - Same without the suffix (`558199990000@s.whatsapp.net`) → answered the same way and stored.
  - Unknown number with a suffix (`558188880000:62@s.whatsapp.net`) → `{"send":[]}`, 200, log line `whatsapp inbound: sender is not a member (12 digits, device suffix: yes)`; nothing stored.
  - Server started with a wrong `SUPABASE_SECRET_KEY` → `503`, empty body, log line `whatsapp inbound: member lookup failed could not read members`.
- In CI: on #451 head `d511b1d`, `app` success and `casa` success; squash-merged as `6903e65`.
- On production (through the Vercel connector, 2026-12-21 01:22 UTC; this session's network does not reach the domain directly):
  - Deployment `dpl_5bU8vWUpXniHvnrNHwmS2R8M6RBq`, target production, commit `6903e65`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `https://mybrain.maracatutech.com.br/login`: 200, title "Entrar · My Brain".
  - `GET /api/whatsapp/inbound`: 405 with an empty body, `x-matched-path` `/api/whatsapp/inbound`.

## Not verified

- On production, a `POST` to the inbound route (the connector fetches with `GET` only), so neither the fixed parsing nor the new 503 was exercised there.
- n8n and Evolution end to end with the fix: only a message from WhatsApp Web on the owner's phone shows it.
- A JID with a suffix in `senderPn` (this Evolution version sends none); the same code path handles it.

## Hosted database

Nothing applied. No query of any kind was run on the hosted project.

## Weight

- This phase: `src/` +21 / −4 in two files; `DECISIONS.md` +2; this report.
- Dependencies in `package.json`: 15 (7 + 8); none added.
- Test files: 0.
- Files in `supabase/migrations`: 3.
- CI jobs: 2.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

None.

## Follow-ups for the owner

- To have voice notes understood, turn "Webhook Base64" on in Evolution for `MESSAGES_UPSERT`.
- Send one text from WhatsApp Web or Desktop to the My Brain number: it should now be answered and appear in Registros.
