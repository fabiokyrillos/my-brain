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
