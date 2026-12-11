# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

**This is NOT the Next.js you know.** This repo runs Next.js 16 with breaking API/convention changes from training data (e.g. `src/proxy.ts` replaces `middleware.ts`). Read `node_modules/next/dist/docs/` before changing any framework-level code or convention, and heed deprecation notices.

## Current work — read this first

The active initiative is **Unification**: Casa Amor Fluxo (`casa/`) becomes part of My Brain. The governing plan is `docs/initiatives/unification/UNIFICATION_PLAN.md`; its record is `docs/reports/unification/PROGRESS.md`. Section 7 of the plan is the backlog and section 9 names the next task. Read the plan before starting any task; `docs/STATE.md` says what is true now and `docs/TODO.md` names the next task.

How a task is done:

- **One task, one branch, one pull request.** Tick the task in the plan and add a line to `PROGRESS.md` in the same pull request.
- **Merge without asking, once CI is green** (owner, 2026-12-04: "pode mergear sempre sem me pedir"). Squash-merge your own pull request when every CI job has passed; never merge over a red or unfinished job, and re-run a job that failed for a reason unrelated to the change before deciding.
- **The owner still decides what touches the hosted project or cannot be undone.** Do not apply SQL or a migration to the hosted Supabase project, deploy an Edge Function, change a secret, or delete data without his explicit word for that action. Prepare it, show what it does, and ask.
- **Say what was verified and where.** "Tests pass" is not "seen working on the hosted project". Report each separately, and say plainly what was not checked.
- **Never commit owner data.** No exports, dumps with rows, invoices or screenshots of finances. `casa/public/` is served without a session.

Rules the owner has set for the product, which hold across both applications:

- **The assistant does not do arithmetic.** Every figure it reports comes from a SQL query; the model turns results into sentences.
- **A write needs his confirmation.** The assistant proposes; only his click (or his "yes") writes; a confirmed write can be undone (ADR-199, ADR-202).
- **Never a reminder to pay an instalment.** Instalments are card charges and the card is paid whole. Remarking that a large plan is ending is fine.
- **Household data is shared; a person's brain is private.** Two people (the owner and Camila) will each have an account. A screen or an answer says whether it is "mine" or "ours".
- **Product copy is Portuguese (pt-BR first, en second). Code, comments, commit messages and documentation are English.**

## What this is

My Brain — a personal contextual agent (pré-MVP, Portuguese product copy) built on Next.js App Router, TypeScript, Supabase (Postgres/Auth/Storage), and OpenAI. It captures free-text entries, extracts structured interpretation via AI, confirms tasks/entities selectively, and offers grounded chat, memory, heartbeat reminders, file analysis, and cost tracking. Postgres is the source of truth; RLS is the multitenant trust boundary.

## Commands

```powershell
npm run dev                # start dev server
npm run lint                # ESLint (must be zero errors)
npm run typecheck           # tsc --noEmit (must be zero errors)
npm test                    # vitest run (all unit/component tests)
npm run test:watch          # vitest watch mode
npm run test:coverage       # vitest with v8 coverage
npm run build               # production build
npm run test:e2e            # Playwright, desktop + mobile projects
npm run test:e2e:online      # Playwright against a live env (scripts/online-playwright.mjs)
npx supabase db lint --linked --level warning
```

Run a single Vitest test file: `npx vitest run src/features/capture/actions.test.ts`
Run a single Playwright spec: `npx playwright test e2e/intelligent-capture.spec.ts --project=desktop` (or `--project=mobile`)

Remote/hosted smoke scripts (require a linked Supabase project and real credentials — not part of local dev loop):
```powershell
npm run test:remote                       # full remote Supabase smoke
npm run test:remote:jobs                  # job reliability smoke
npm run test:remote:interpretations       # interpretation revisions smoke
npm run test:remote:entry-processing      # entry-processing smoke
npm run test:remote:product-events        # product-events smoke
```

CI (`.github/workflows/ci.yml`) runs four parallel jobs (ADR-038, ADR-196, ADR-204):
- `app` — `npm ci`, `lint`, `typecheck`, `test`, `build`.
- `casa` — in `casa/`: `npm ci`, `npm test`, `npm run build`, then `supabase/casa/tests/schema_check.sh` on a bare Postgres: Casa's schema baseline and the brain functions built from nothing, compared with `schema/expected.txt`, and the six SQL harnesses.
- `worker` — `deno check` on both deployed Edge Function entrypoints, then `deno test` over every directory under `supabase/functions/`, with no `--allow-*` flags so it can never reach a network.
- `database` — a local Supabase stack, `supabase db reset` (the whole migration chain applied from an empty database), the full pgTAP suite, `supabase db lint --schema public,private`, then `e2e/foundation.spec.ts` against the production build on desktop and Pixel 7, and the signed-in screenshot lane `e2e/visual-regression.spec.ts` (ADR-159; baselines are redrawn only through the hand-dispatched `visual-baselines.yml`).

The `database` job's "Install the browsers" step and its image pulls sometimes hang or hit a registry rate limit, unrelated to the change: cancel and re-run the failed job before reading anything into it.

Remote smokes and the authenticated online journeys stay manual. There is no lint/format-on-save autofixer configured — fix reported errors directly.

Local setup requires Node 22+, a linked Supabase project, and `.env.local` (copy from `.env.example`). Docker is only needed for the local Supabase suite. Never put the service-role key, heartbeat secret, or OpenAI key in a `NEXT_PUBLIC_*` variable.

## Architecture

### Layout

- `src/app/[locale]/...` — Next.js App Router routes, split into `app/*` (authenticated product: capture, inbox, today, tasks, waiting, projects, people, reminders, reviews, chat, memories, files, notifications, history, jobs, questions, costs, settings) and `auth/*` (login, register, recover, reset, callback). Locale is `pt-BR` or `en`.
- `src/features/<domain>/` — vertical slices (agent, auth, capture, chat, daily-cycle, interpretations, operations, product-analytics, profile, pwa, reviews, shell, tasks). Each feature colocates its Server Actions (`actions.ts`), Zod schemas (`schema.ts`), components, and same-directory `*.test.ts(x)` files.
- `src/lib/` — cross-cutting infrastructure: `ai/` (provider abstraction, extraction/chat schemas, model routing, cost calculation), `agent/` (heartbeat), `auth/` (`require-user`), `supabase/` (client/server factories, generated `database.types.ts`, `result.ts` error-wrapping helpers), plus `env.ts`, `pagination.ts`, `preferences.ts`.
- `src/proxy.ts` — the Next.js 16 replacement for `middleware.ts`. Handles Supabase session refresh and locale/auth route redirects.
- `src/i18n/messages.ts` — a hand-rolled typed message record (pt-BR/en) read through `getMessages(locale)`, consumed by three `src/features/shell/` files. It is **not** a next-intl catalog, and next-intl is not a dependency (ADR-036 removed it — it had zero imports). The canonical mechanism for new copy is a typed feature `copy.ts` module in the `src/features/daily-cycle/copy.ts` shape; see `docs/ENGINEERING_STANDARDS.md`.
- `casa/` — **Casa Amor Fluxo**, the household application (Vite + React SPA, deployed by Netlify with base directory `casa`, served under `/casa/` and reached from My Brain's domain through a rewrite; one sign-in, shared by cookie). Kept here since ADR-196 so one change can touch both, and being rebuilt inside My Brain by the Unification plan. It has its own `package.json`, lockfile, lint, tests and `CLAUDE.md`; read `casa/CLAUDE.md` before working in it. This application's typecheck, ESLint, Tailwind scan and Vitest do not read it, and the engineering standards below do not apply inside it.
- `casa/supabase/casa/` — the household's database, schema `casa` of the same hosted project, **outside** the migration chain in `supabase/migrations/`. `schema/` holds a data-free baseline, the grants and a fingerprint (`verify.sql`, `expected.txt`; read `schema/README.md` before changing anything). `brain_queries.sql`, `brain_home.sql`, `brain_house.sql`, `brain_writes.sql` and `brain_import.sql` are the functions My Brain calls (ADR-195, 198 to 203, 209); `tests/` are their harnesses. They are applied to the hosted project by hand, and a change counts as applied only when `verify.sql` there equals `expected.txt`.
- `src/features/household/` and `src/features/chat/household-*.ts` — My Brain's side of the household: the Hoje panel, the proposal card and its Server Action, the planner contract (`src/lib/ai/household-query-schema.ts`), and the CSV import (`import/`, ADR-209).
- `supabase/migrations/` — append-only SQL migrations (source of DB truth), named `YYYYMMDDNNNN_snake_case.sql` where `NNNN` is the next position in the chain; `supabase/functions/` — Edge Functions (`process-jobs`, `send-push`, `delete-account`, `heartbeat`); `supabase/tests/` — pgTAP tests.
- `docs/` — living documentation; start at `docs/README.md`. The `docs/` root holds only the **living canon**: `STATE.md` (what is true now, one screen), `TODO.md` (the next task and a short backlog), `DECISIONS.md` (append-only ADRs), `CHANGELOG.md`, `ENGINEERING_STANDARDS.md` (mandatory engineering contract), `ARCHITECTURE.md`, `DATABASE.md`, `AI_AGENT.md`, `SECURITY.md`, plus the whole-product `PRD.md` and `IMPLEMENTATION_PLAN.md`.
- `docs/initiatives/<name>/` — **governing artifacts** (PRD, plan, closing report) for one initiative; `docs/reports/<name>/` — its **record**, under the same directory name. A new initiative creates both before its first file; nothing new goes at either root, and `src/lib/closeout/docs-taxonomy-guard.test.ts` and `reports-taxonomy-guard.test.ts` fail CI if it does. Closed phases' material stays there as history and is not maintained.

### Core flows

**Capture → interpretation (asynchronous since Phase 2X Slice 2X.5)**: the `captureEntry` Server Action authenticates and atomically persists `entries.original_content` plus a minimal `interpret_entry` job via `capture_entry_async`, then returns immediately — no redirect, no synchronous AI call. It builds a `CaptureReceipt` and, inside a `next/server` `after()` callback (so it never adds latency to the response), nudges the deployed worker and records best-effort product events; an unattended `pg_cron`/`pg_net` drain is the correctness backstop if that nudge fails. The worker (`supabase/functions/process-jobs/entry.ts`) reloads the entry and calls the OpenAI Responses API with Structured Outputs for a schema covering concepts, entities, candidate tasks, pending questions, and confidence, then validates the parsed output against `supabase/functions/_shared/extraction-validation.ts` before persisting via a transactional RPC (interpretation, entities, event date, audit row). It does **not** call `AIProvider.extractEntry`: `src/lib/ai` cannot be imported from Deno (the `server-only` guard throws), so the worker has its own implementation of the prompt, the response schema and the validation. `src/lib/ai/extraction-schema.ts` remains the source of truth for the contract, and `src/lib/ai/extraction-parity.test.ts` fails the build if the two ever disagree. Embedding generation is separate and non-blocking — an embedding failure never destroys the interpretation. The UI shows interpretation + original + candidate tasks once the worker finishes; only user-confirmed tasks are materialized via an idempotent RPC that links people/projects/contexts and records an undo-compensation entry. `reprocessEntry` follows the same enqueue-and-return shape via `enqueue_entry_reprocessing`. Claims (`claim_entry_interpretation_job`, `claim_next_entry_interpretation_job`) are `service_role`-only, lease-based, and use `FOR UPDATE SKIP LOCKED`.

**AI portability**: `AIProvider` (in `src/lib/ai/`) exposes `extractEntry`, `embedText`, `answerFromKnowledge`; the OpenAI implementation is the only current backend. Authorization, confirmation, RLS, and undo logic live outside the provider, never inside it. Model routing is per-operation (`agent_preferences`: chat, extraction, review, file, background, embedding); every successful call logs request id, tokens, and a price snapshot to the append-only `ai_usage_events` ledger before any dependent domain write.

**Chat**: query → embedding → pgvector RPC retrieves the user's own records/memories → sources enter the prompt as untrusted data (never instructions) → structured response can only cite provided IDs → nonexistent IDs are stripped deterministically.

**Heartbeat**: deterministic, no LLM. Runs hourly via `pg_cron` → `run_all_heartbeats()`; computes per-user local day/timezone/locale, quiet hours, daily cap, 24h cooldown; per-user lock; one user's failure doesn't block the batch.

**Jobs**: `jobs` table with status/attempts/next-attempt/priority/idempotency, shared by `process_attachment` and `interpret_entry` job types, both routed through the same `process-jobs` Edge Function (lease-based claim, bounded retry/backoff, reaper for expired leases). Uploads enqueue and invoke `process-jobs` directly (signed URL, separate interpretation); entry jobs are additionally drained unattended by a per-minute `pg_cron`/`pg_net` tick, since attachments have no such generic consumer yet.

### Database conventions (see `docs/DATABASE.md` and `ENGINEERING_STANDARDS.md`)

- Every user-owned table has non-null `user_id`, forced RLS, and least-privilege grants; `created_at` is ingestion time, `occurred_at` is fact time.
- Relationship rows prove ownership via composite FKs `(user_id, id)`; polymorphic relations (`entry_entities`, `entity_attachments`, `entity_tags`) validate ownership by trigger — a relationship's own `user_id` is never sufficient proof alone.
- Append-only tables (audit, ledger, interpretation versions, `product_events`, `ai_usage_events`) are never mutated directly by `authenticated` or even `service_role` where a dedicated RPC exists — write only through the documented RPC (e.g. `record_product_event`, `record_product_event_for_user`).
- Migrations are append-only — never edit a migration already applied to a shared environment. Schema changes require regenerating `src/lib/supabase/database.types.ts` and updating affected data-access code in the same change.
- `SECURITY DEFINER` functions must set an explicit safe `search_path`, validate caller/owner, and use least-privilege grants.

## Engineering standards (`docs/ENGINEERING_STANDARDS.md` — mandatory, read before nontrivial work)

This is the binding contract for all new/touched code; highlights that most affect day-to-day work:

- Strict TypeScript; no unjustified `any` (prefer `unknown`/schemas/generics/domain types).
- Keep domain rules out of React components — components coordinate rendering/interaction only.
- Use the typed Supabase data-access layer for non-trivial queries; don't duplicate query assembly across pages.
- Sensitive mutations are never plain client writes — authorization lives in the backend/database (Server Actions, validated RPCs, leased workers).
- Validate every untrusted boundary (forms, model output, webhook payloads, route input, worker payloads, env config) with Zod or an equivalent explicit parser.
- User content and file content are untrusted data — never treat them as instructions.
- Every automatic action is auditable (actor, source, reason, target, time, resulting state); every reversible automatic action needs a real, tested undo; every irreversible action needs explicit confirmation.
- AI-produced domain writes go through a strict validated schema; every AI decision records model, operation, confidence, prompt/strategy version, origin; ambiguity becomes a pending question, never an invention.
- Jobs: idempotency key enforced by the DB, leased claims with expiry, bounded backoff, one failure never blocks a batch, stale workers can't overwrite newer work.
- i18n: user-facing copy goes through the i18n system, not scattered locale ternaries; locale switches preserve route/nav state.
- Definition of Done includes: test-first for new behavior, zero lint/type errors, unit + integration/DB behavioral tests, relevant Playwright journeys (desktop+mobile, both locales when copy/locale-affecting), migrations applied/linted, production build passes, and `STATE.md`/`CHANGELOG.md`/`TODO.md` updated (`DECISIONS.md` for architectural decisions).
- Commits are small, thematic, and don't mix cleanup/formatting/deps with feature changes.

## Guards (ADR-207)

The tests protect behaviour, row level security (pgTAP), the CSP, the docs taxonomy, Casa's schema fingerprint and the migration chain's order and naming (`src/lib/closeout/migration-chain-order.test.ts`). Nothing pins the number of migrations, the chain head, a phase's migration budget, or the wording of `STATE.md` and `TODO.md`. **A new migration needs no edit outside its own files** (the migration, its pgTAP test, regenerated `database.types.ts` when the schema changes) **and the living docs.** If a test fails only because a migration was added, that test is a pin: remove the pin rather than move it. Do not add a guard that would need editing on every migration.

The other tests in `src/lib/closeout/` guard real invariants (a single writer per table, no second write path, privacy enumeration, grants). A new user-owned table still has to be added where they enumerate tables; run the whole suite before the first push.

## Working with docs

`docs/STATE.md` is what is true now, on one screen: correct a line in place when a change makes it false, and never prepend a dated entry. Don't infer status from code alone: a contract can exist without a live consumer. `docs/TODO.md` names the plan's next task and a short list outside the plan. History before 2026-12-04 is in `docs/reports/shared/STATE_HISTORY.md` and is not edited. `docs/DECISIONS.md` is an append-only ADR log: add to it, don't rewrite history.
