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
