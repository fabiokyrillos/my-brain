# Decisions

One line per decision, newest last.

- 2026-12-20: restart in the same repository; old code on branch `legacy`, tag `v1-final`.
- 2026-12-20: same Supabase project; old objects archived in `legacy_brain` and `legacy_private`.
- 2026-12-20: capture and reminders by WhatsApp through n8n (phase 2); no PWA push.
- 2026-12-20: the agent may write read-only SQL over documented views.
- 2026-12-20: one AI key on the server.
- 2026-12-20: the repository stays public until the project is finished.
- 2026-12-20: what the person states is saved at once with undo; only what the assistant infers needs confirmation.
- 2026-12-20: AI provider is OpenAI; embeddings are `text-embedding-3-small` at 1536 dimensions.
- 2026-12-20: database functions are written, applied and tested by the coordinator before each phase; the repository receives the same SQL.
- 2026-12-20: a request to be reminded creates only the reminder; an entry is saved only for what the message also says happened or was decided.
- 2026-12-20: dates reach the model already written in pt-BR, with their distance from today, computed in code; replies never show `YYYY-MM-DD`.
- 2026-12-20: `people` holds named individuals only; groups and roles are left out by the prompt and by a short stoplist in code.
- 2026-12-20: "Desfazer" stays at one tap.
- 2026-12-20: the core migration creates the `vector` extension first, so a fresh local stack is self-sufficient; it is not re-run on the hosted project.
- 2026-12-20: a send is never retried automatically; when its answer is lost, the error page asks for a reload before sending again.
- 2026-12-21: the Supabase secret key lives in `src/lib/supabase/system.ts` alone and serves only the WhatsApp door (member by phone, member session, due reminders); everything else runs as the member under RLS.
- 2026-12-21: on WhatsApp the agent runs as the member: an admin magic link is generated, its hashed token verified (`type: "email"`, the documented type; `magiclink` is its deprecated alias), and that one session signed out with scope `local` after the turn, so the member's app sessions stay signed in.
- 2026-12-21: a WhatsApp number matches a member by area code plus the last eight digits (with or without the ninth digit); replies always go to `members.phone`.
- 2026-12-21: a message delivered twice is handled once through `messages.external_id` (`wa:` + WhatsApp's id); a voice note is transcribed with `gpt-4o-transcribe` (pt) and treated as typed text, marked `audio` in `messages.data`.
- 2026-12-21: WhatsApp keeps its own conversation (`channel = whatsapp`) with the same six-hour rule as the app; announced reminders are stored there as assistant messages, so "feito" has context.
- 2026-12-21: `undo_last` undoes the most recent saving message only; a second "desfazer" does not reach further back.
- 2026-12-21: reactions, edits and deletions on WhatsApp get no answer; images, documents, stickers and locations get one line saying text and voice notes are understood for now.
- 2026-12-21: the navigation is sticky at the top of every screen.
- 2026-12-21: a WhatsApp JID's linked-device suffix (`<digits>:<device>@`) is stripped before the number is matched; a message from a number that is no member is logged with its digit count and whether it had a suffix, never the number or the text.
- 2026-12-21: when the member lookup fails, the inbound route answers 503 with an empty body, so n8n shows the execution as failed.
- 2026-12-21: money belongs to the household ("tudo é nosso"): the finance tables have no owner and no visibility; every member reads and writes every row. The one exception to "mine or ours".
- 2026-12-21: the archive schemas `legacy_brain` and `legacy_private` are dropped; nothing reads them.
- 2026-12-21: totals stop at today in `America/Recife`; the future is reached through `installment_overview` or `p_include_future`.
- 2026-12-21: the records are complete up to 2026-06-30; a period that ends later is shown and answered as partial, through one constant (`RECORDS_COMPLETE_UNTIL`) that Phase 3B removes.
- 2026-12-21: finance tool results carry each amount ready to show (`amount_text`) and each date in words; a balance is the one subtraction, done in code in cents.
- 2026-12-21: a category is matched by name with case and accents ignored, never guessed; other words are searched in the description and the reply says so.
- 2026-12-21: `/financas` pages its list by day (`ate`), because `finance_list` has a limit and no offset; a page ends before its oldest, possibly cut, day.
- 2026-12-21: a reminder to pay a card bill (fatura) is refused like one to pay an instalment, in the prompt and in `isCardInstalment`.
- 2026-12-21: the money SQL tests are pgTAP files run against the local stack; they are not in CI.
