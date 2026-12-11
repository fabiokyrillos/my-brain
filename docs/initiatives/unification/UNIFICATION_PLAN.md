# Unification — one product, My Brain

- **Opened:** 2026-12-04, by the owner.
- **Status:** PLAN ACCEPTED IN DIRECTION, in progress (0.2, 0.3 and 0.4 done, 2026-12-04). This document is the governing artifact; `docs/reports/unification/` is its record.
- **How to use it:** work one task at a time, in order, each as its own branch and pull request. A task is written so that it can be handed to a coding agent as a prompt without the conversation that produced this plan. When a task ends, tick it here and add one line to `docs/reports/unification/PROGRESS.md`.

## 1. What this is for

The owner's words, 2026-12-04: My Brain is his **personal assistant and second brain**. He tells it what happens during the day; it files each thing in a structured table; later he finds it by browsing a tab or by asking. That holds for work, for health, and for the household: trips planned, what was spent, the months that closed in the red. "An extension of me, with a better memory."

Today there are two applications that share a database, a sign-in and a palette, and nothing else. Casa Amor Fluxo (`casa/`) holds the household; My Brain (repository root) holds everything else. This initiative makes them one.

## 2. Where things stand (measured 2026-12-04)

| | My Brain | Casa |
| --- | --- | --- |
| Size | ~130k lines, 41 routes, 111 migrations, 11,478 unit tests | ~38k lines, 4 sections, 58 tables |
| Real data | **None.** Every row is test data (owner, 2026-12-04). | 3,515 expenses, 150 incomes, 65 travel tips, 13 destinations, 15 trips, 6 chores. |
| Last real use | Never used in earnest. | Finances last entered 2026-07-10; the owner holds the invoices since then and will enter them. Chores are current. |
| People | One account. | One active household member. Camila has no active access on the hosted project. |

Already built across the two (ADR-195 to ADR-206): Conversar reads and writes the household; Hoje gives notice of it; Casa's schema is in the repository with a fingerprint; reminders reach the push sender.

Three facts shape the plan:

1. **The product is ahead of its content.** Neither application is short of screens. What is missing is the habit of putting things in, and that depends on how cheap it is to do.
2. **The process is heavier than the product needs.** One migration with two functions required edits to nineteen guard files. The guards protect budgets of phases that closed months ago.
3. **Casa's model of the household is better than My Brain's.** Chores with a frequency and a record of who did what, shopping lists, trips with a checklist. My Brain should adopt these, not flatten them into generic tasks.

## 3. Decisions

| # | Decision | Decided by |
| --- | --- | --- |
| D1 | **One product: My Brain.** Casa's screens are rebuilt inside it, domain by domain. The Casa application is switched off at the end, not before. | Owner, 2026-12-04 |
| D2 | **Casa's data does not move.** It stays in the schema `casa`; My Brain reads and writes it through typed functions, as it already does. No bulk copy into `public`. | Proposed |
| D3 | **Two people, two brains, one household.** Each person has an account and a private brain (`public.*`, keyed by `user_id`, as today). Household data (`casa.*`, keyed by `household_id`) is seen by both members. Camila gets an account. | Owner, 2026-12-04 |
| D4 | **Every screen and every answer says whose it is.** "Mine" or "ours". A record is never silently shared, and a household record is never private to one member. | Proposed |
| D5 | **One home per concept** (section 5). | Owner, 2026-12-04, "provided it is done well" |
| D6 | **Capture comes before screens** (section 4). | Proposed |
| D7 | **The process is lightened.** Behaviour tests, row level security tests, the CSP guard and the schema fingerprint stay. Guards that pin migration counts and closed phases' budgets go. | Owner, 2026-12-04 |
| D8 | **Capture by WhatsApp through the owner's n8n**, designed so that a message can never write without the same confirmation the application asks for. | Owner, 2026-12-04 |
| D9 | **My Brain starts clean.** The test rows are removed before real use begins. | Owner said the data is fictitious; removed on his explicit word, 2026-12-10 (task 0.5) |

D7 is about process, not about protection. Row level security, the anonymous role's lack of privileges and secrets handling are not relaxed: the database holds the household's finances.

## 4. What "capture before screens" means

A second brain is worth what is in it. There are two ways to spend the next weeks:

- **Screens first:** rebuild Casa's finance dashboard inside My Brain. The result is a better window onto data that stopped in July.
- **Capture first:** make it take ten seconds to tell My Brain "paid 50 at the market", to forward an invoice, to say "took the car to the workshop". The result is data.

Capture first means the earliest work goes to the ways information gets in: a WhatsApp message, a voice note, a photographed receipt, an invoice file. The windows come next, onto data that is by then current. Concretely, phase 1 is input and phases 2 to 4 are screens.

It also answers a practical need: the owner has five months of card invoices to enter. Importing them is the first real job the unified product does.

## 5. One home per concept

| Concept | Today in Casa | Today in My Brain | Home after unification |
| --- | --- | --- | --- |
| Birthdays and anniversaries | `important_dates` (4 rows: two birthdays, wedding, dating) | `people.birthday_*`, reminders | **My Brain.** Birthdays on the person; anniversaries as yearly reminders. `important_dates` is read until phase 3, then retired. |
| Chores | `organization` + `organization_records` (frequency, who, when) | Tasks, reminder series | **Casa's model, shown in My Brain.** A chore is not a task: it recurs by the day it was last done and records who did it. My Brain's Today and Tasks show chores due; completing one writes a record. |
| Shopping | `shopping_lists`, `shopping_list_items` | none | **Casa's model, shown in My Brain.** |
| Notes between the two | `shared_notes` (the "mural") | Entries (private) | **Household notes**, a shared list in My Brain. Private entries stay private. |
| Money | `expenses`, `incomes`, `budgets`, `recurring_costs` | none (cost ledger is AI spend, unrelated) | **Casa's tables, shown in My Brain** as the Finance area. |
| Trips | `destination_visits`, `destinations`, `tips`, `trip_checklist_items` | `events` (empty) | **Casa's tables** for the trip itself; a trip also appears on My Brain's calendar as a period. |
| Places visited | `experience_places`, `experience_visits` | none | **Casa's tables, shown in My Brain.** |
| What happened today | none | `entries` and their interpretation | **My Brain.** An entry about the household ("changed the bed sheets") becomes a proposal to write the household record, as Conversar already does. |

## 6. Architecture after unification

- **One application** (Next.js, the repository root). `casa/` is deleted in phase 5.
- **Two schemas, as now.** `public` and `private` are a person's brain, through My Brain's migration chain. `casa` is the household, through `casa/supabase/casa/schema` (moved to `supabase/casa/` in phase 5) and its fingerprint.
- **Household access from My Brain** goes through a typed layer, `src/features/household/`, that calls functions in `casa` under the caller's session (`SECURITY INVOKER`, Casa's row level security). No service role in a product path.
- **Navigation** shrinks from 41 routes to six areas: Today, Talk, Records, Agenda, Household (Finance, Home, Trips), People.
- **Writes from the assistant** keep the contract of ADR-199: a proposal, the owner's confirmation, one idempotent function, undo.

## 7. Phases and tasks

Estimates assume the pace of the first week of December 2026 and are estimates.

### Phase 0 — Ground (about 3 days)

- [ ] **0.1 Push on the owner's device.** Owner: turn notifications off and on in My Brain on each device; create a reminder a few minutes before the next full hour; the push should arrive about two minutes past the hour. If it does not, read `notification_deliveries` for the reason. Closes ADR-206's open proof.
- [x] **0.2 Lighten the process (ADR).** Remove the guard tests that pin the number of migrations or a closed phase's budget (`src/lib/closeout/*-declarations.test.ts`, `*-guard.test.ts` where the assertion is a count or a head version) and the traceability generators of closed phases. Keep: behaviour tests, pgTAP, the CSP guard, docs taxonomy, the Casa fingerprint. Replace the head-version pins with one test that the migration files are strictly ordered and named. Done when a new migration needs no edit outside its own files and the living docs. Rewrite the root `CLAUDE.md` in the same change so that it describes the lighter process: the sections on phases, budgets and the loop handoff go, the working agreement at its top stays.
- [x] **0.3 Short living docs.** `STATE.md` and `TODO.md` open with a paragraph-long line per change and keep hundreds of "Previously" lines. Move the history to `docs/reports/shared/STATE_HISTORY.md` and keep `STATE.md` to what is true now (one screen) and `TODO.md` to this plan's next task plus a short backlog.
- [x] **0.4 Camila's account and membership.** Find how sign-up is gated (`docs/initiatives/signup-hardening`), create or invite her account, add her to the household (`casa.household_members`; one invite row already exists), and verify with her session that she reads household data and none of the owner's private rows. Decide whose OpenAI key her assistant uses (BYOK or the owner's). Done when both people can sign in and see the same household. *Done 2026-12-04:* the owner created the account through the Auth administration (sign-up stays closed), Camila accepted the existing invite in Casa, and her assistant uses a key from the owner's OpenAI account stored in her own BYOK row (owner's decision), so her AI cost is recorded under her `user_id`. Isolation proved with both real sessions (PROGRESS).
- [x] **0.5 Clean start for My Brain.** List what would be deleted (entries, tasks, memories, reminders, conversations of the owner's account that predate real use) and what stays (account, preferences, consent, household). Delete only on the owner's explicit confirmation of that list. Not reversible. *Done 2026-12-10:* the owner approved the list and his `audit_logs`; the deletion ran on the hosted project and `casa` was identical before and after (PROGRESS). His telemetry, AI-cost ledger and life-area contexts stay. Deleting the test account `a2f8e4e7…` is the owner's, in the Auth administration (TODO).

### Phase 1 — Capture (about 1 week)

- [ ] **1.1 Invoice and statement import in My Brain.** Upload a card invoice or bank statement (CSV first, then PDF) in Conversar. The file is parsed, each line gets a category from the household's own history, duplicates against existing expenses are flagged, and the owner confirms the batch before anything is written. Reuse what Casa has (`casa/supabase/functions/import-csv`, `analyze-csv`, the duplicates screen) as the specification. Undo removes the batch. **First use: the invoices from July to December 2026.** Until this ships, Casa's own import screen still works and can be used.
  - [x] **CSV part** (ADR-209, 2026-12-11). The owner sends a CSV he filled in Casa's template (expenses or income; no bank statements, owner 2026-12-11); Conversar proposes the batch with categories and duplicates from `casa.brain_import_preview`, and `casa.brain_apply_write` writes it whole on his click, undone whole by `casa.brain_undo_write`. Its SQL (`casa/supabase/casa/brain_import.sql`, the `import_batch` kind in `brain_writes.sql`) is applied to the hosted project only on the owner's word.
  - [ ] **PDF part.** Open.
- [ ] **1.2 WhatsApp capture through n8n: the contract.** Write the design before any code: n8n receives the message and calls one My Brain endpoint with a shared secret; the endpoint maps the sender's number to an account from an allowlist of two numbers; the WhatsApp message id is the idempotency key; text goes through the same routing as the composer (question, record, household statement); a household write returns a proposal and is applied only when the owner answers yes to that proposal; an unknown number gets no answer and no row. Voice notes are transcribed; images and PDFs become attachments. Done when the design is an ADR the owner has read.
- [ ] **1.3 WhatsApp capture: the endpoint and the n8n workflow.** Build 1.2. Prove on the owner's phone: a record, a question about the household, an expense confirmed, an expense refused, a duplicate delivery of the same message.
- [ ] **1.4 Voice and photo in the app.** The composer's microphone records and transcribes; a photo of a receipt proposes an expense. Same proposal contract.
- [ ] **1.5 The daily close.** "Encerrar o dia" on Hoje asks what is missing from today and offers the household's open items. One place where the day gets filed.

### Phase 2 — Finance inside My Brain (1 to 2 weeks)

- [ ] **2.1 Month view.** Spent, received, balance, by category, with the months in the red marked. Read-only, from functions in `casa`. Every figure computed in SQL.
- [ ] **2.2 Transactions.** List, search, filter, edit, delete, with undo. Mine or ours is not a question here: money is the household's.
- [ ] **2.3 Instalment plans and recurring costs.** What is running, what ends when. Never a reminder to pay an instalment.
- [ ] **2.4 Budgets and the year.** Budget per category, the comparison Casa calls "comparativo", the forecast if it earns its place.
- [ ] **2.5 Retire Casa's finance section.** Its routes redirect to My Brain's.

### Phase 3 — Home inside My Brain (about 1 week)

- [ ] **3.1 Chores** on Today and in a Home area: due, overdue, done by whom; completing one from the list, from Conversar or from WhatsApp.
- [ ] **3.2 Shopping list** as a screen: add, check, clear; shared between the two members in real time or on refresh.
- [ ] **3.3 Dates move to My Brain.** The two birthdays go to the people records; wedding and dating anniversaries become yearly reminders. `important_dates` is no longer read. A migration of four rows, checked by hand.
- [ ] **3.4 Household notes** replace the mural.
- [ ] **3.5 Household notices as push.** A notice type of its own in the sender, with text composed there from `casa`. Owner's choices of 2026-12-04: important date (the day before and on the day), trip coming (seven days before and the day before), overdue chores as one weekly summary on Monday; 09:00 local; never an instalment.
- [ ] **3.6 Meal plan** only if either person asks for it. It has no rows today.

### Phase 4 — Trips and places (1 to 2 weeks)

- [ ] **4.1 Trips:** upcoming and past, each with its checklist; a trip shows on the calendar as a period.
- [ ] **4.2 Destinations and tips:** browse, add from a link or a message, photos from the private bucket by signed URL.
- [ ] **4.3 Maps and achievements:** countries and states visited.
- [ ] **4.4 Places visited** ("experiências"): places, visits, ratings.
- [ ] **4.5 Trip budget and trip shopping** if used by then.

### Phase 5 — One front door (about 3 days)

- [ ] **5.1 Navigation of six areas.** Remove or fold the routes nobody reaches.
- [ ] **5.2 Switch Casa off.** Remove the rewrite and the CSP exception for `/casa`, delete `casa/` after moving `casa/supabase/casa` to `supabase/casa`, retire the Netlify site and the `faca.` domain (owner), keep a redirect for a while.
- [ ] **5.3 Closing report** in `docs/reports/unification/`.

## 8. Risks

- **Rebuilding 38k lines of screens is the bulk of the work.** Phases 2 to 4 are where the estimate is weakest. Each ends with something usable, so stopping after any of them leaves a working product with Casa still reachable for the rest.
- **A second user changes what "private" means in practice.** D4 exists for this. Task 0.4 proves isolation with Camila's real session before anything else is built for her.
- **WhatsApp is an input from outside the application.** The allowlist, the secret and the confirmation step in 1.2 are the whole defence; nothing written by a message alone.
- **Imports can double-count.** Duplicate detection and batch undo in 1.1 are required, not optional.

## 9. The next thing to do

**Task 0.1** (owner, on the phone). **1.1**: the CSV part is in the repository (ADR-209); next, applying its SQL to the hosted project on the owner's word and importing July to December 2026, then the PDF part. 0.2 to 0.5 are done.
