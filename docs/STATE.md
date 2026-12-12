Last updated: 2026-12-12 (Unification 1.1, CSV part: its SQL applied to the hosted project; no batch imported yet.)

# State

What is true now, on one screen. Everything before 2026-12-04 is in `docs/reports/shared/STATE_HISTORY.md`. When a change makes a line here false, correct the line in the same pull request; do not prepend a dated entry.

## Active work

**Unification**: Casa Amor Fluxo (`casa/`) becomes part of My Brain. Governing plan: `docs/initiatives/unification/UNIFICATION_PLAN.md`; record: `docs/reports/unification/PROGRESS.md`. Done: 0.2 (lighter process, ADR-207), 0.3 (short living docs), 0.4 (Camila's account and membership) and 0.5 (a clean start for My Brain). Open in phase 0: 0.1 (the owner proves a push on his device). 1.1: the CSV part (ADR-209) is in the repository and its SQL on the hosted project since 2026-12-12; the PDF part is open.

## Production

- **Application:** `https://mybrain.maracatutech.com.br`. Casa is served under `/casa` on the same origin with one sign-in (ADR-197); it is still a separate Vite application in `casa/`, deployed by Netlify.
- **Database:** hosted Supabase project `dbdbzfffthfuiyiixyhw` (`sa-east-1`) since 2026-12-02. The previous project, `ulvwzqlpsjyrnqzfxmck`, is paused and kept as the fallback.
- **Migrations:** parity 111 = 111, head `202612040111` (the reminder push dispatcher, ADR-206), applied 2026-12-04.
- **Casa's schema** (`casa`, 58 tables) is in the repository under `casa/supabase/casa/schema` with a fingerprint (ADR-204). The anonymous role holds no privilege on its tables (ADR-205). No account can insert its own household membership, and an invitee can only decline an invite (`0004`, ADR-208), applied to the hosted project on 2026-12-04. With `brain_writes.sql` and `brain_import.sql` applied on 2026-12-12 (ADR-209), `verify.sql` there equals `expected.txt` on all 25 rows, and `casa.brain_writes_kind_check` names `import_batch`.
- **Edge Functions** in the repository: `process-jobs`, `send-push`, `delete-account`, `heartbeat`. `process-jobs` is v37 on the hosted project and `send-push` answered its self-check on 2026-12-04; `npm run verify:edge-parity` compares the deployed versions with the source.
- **Sign-up** is closed to the public (`SIGNUP_ENABLED` unset and hosted `disable_signup = true`); accounts are created by the operator in the Auth administration.
- **People:** three accounts. The owner and Camila are both active members of the one household in `casa`, and each has a private brain in `public`; the third is a test account (`a2f8e4e7…`) that belongs to no household and has no row in `casa`; the owner deletes it in the Auth administration (TODO). Camila's assistant uses a key from the owner's OpenAI account saved in her own BYOK row, so her AI cost is recorded under her `user_id`. Isolation was seen with both real sessions on 2026-12-04.

## What the product does today

- **Capture:** free text through the composer, interpreted asynchronously by the `process-jobs` worker; tasks are created only on confirmation.
- **Conversar:** grounded answers over the owner's own records, and over the household: it reads Casa's money, chores and dates through `security invoker` functions (ADR-195), and proposes household writes that apply only on the owner's confirmation, with undo (ADR-199, ADR-201 to ADR-203). A CSV in Casa's template sent there becomes one batch with categories and duplicates from SQL, written whole on his click and undone whole (ADR-209); its SQL is on the hosted project, and no batch has been imported there yet.
- **Hoje:** the day's work, plus a household panel (ADR-198) and household notices (ADR-200).
- **Reminders:** the hourly heartbeat writes an in-app notification; a five-minute cron hands each due reminder to `send-push` (ADR-206).

## Not proved

- The CSV import (ADR-209) against the hosted household: the SQL is applied and fingerprinted, but no preview or batch has run there; the owner's first file is the first run.
- A push arriving on a device through the dispatcher (task 0.1). The owner has no reminders since task 0.5, so one has to be created for the test.

## Data

My Brain started clean on 2026-12-10 (task 0.5, on the owner's word): his entries, interpretations, tasks, memories, reminders, conversations, notifications, jobs, people, undo records and audit rows were deleted. His account, preferences, consent, BYOK credential and push subscriptions stay, and so do his product events, AI-cost ledger, heartbeat runs, delivery records, rate-limit rows and four life-area contexts. Camila's rows were not touched; the test account keeps its test rows until it is deleted. Casa holds the household's real data; finances were last entered on 2026-07-10.

## Process

Rules: `CLAUDE.md` and `docs/ENGINEERING_STANDARDS.md`. CI runs four jobs: `app` (lint, typecheck, unit tests, build), `casa` (`npm test` and build in `casa/`, then `supabase/casa/tests/schema_check.sh`: Casa's schema fingerprint and the six SQL harnesses), `worker` (Deno check and tests), `database` (migration chain from empty, pgTAP, lint, Playwright foundation and screenshot lanes). Remote smokes and signed-in online journeys are manual.
