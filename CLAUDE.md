# CLAUDE.md

@AGENTS.md

This repository runs Next.js 16: read `node_modules/next/dist/docs/` before framework-level code (`src/proxy.ts` replaces `middleware.ts`).

## What this is

My Brain is a second brain for two people: the owner and his wife. The database is the product; the web app and WhatsApp are thin doors to it. Supabase (Postgres, Auth, Storage) holds everything; `public` is the product schema and `casa` is the old Casa app's data, waiting to be dropped by the coordinator, and nothing here reads it.

## Product rules

- The assistant does no arithmetic: every figure comes from SQL.
- What the person states is saved at once and can be undone. A write the assistant infers needs the person's confirmation.
- Never a reminder to pay a card instalment.
- Every record is "mine" (`private`) or "ours" (`household`). The exceptions are money (`categories`, `transactions`, `installment_plans`, `recurring_costs`), the house (`chores`, `chore_completions`, `shopping_items`, `important_dates`), moments and places (`moments`, `places`, `place_visits`, `visit_items`, `visit_photos`), and trips (`cities`, `trips`, `trip_stops`, `trip_bookings`, `trip_checklist_items`, `visited_marks`, `city_tips`, `tip_photos`; `countries` is a read-only list), and the board (`board_notes`): they belong to the household, with no owner and no visibility, and every member reads and writes every row.
- Money is written only through `add_transaction` (form, conversation) and `statement_import_apply` (card statement); application code never inserts into `transactions` or `installment_plans`. Deleting a `statement_imports` row undoes its import; `delete_installment_plan` deletes a whole purchase in instalments.
- A statement's later instalments and its credits are never imported: instalment 1 launches every month of a purchase.
- Money figures come only from `finance_totals`, `finance_list` and `installment_overview`. Totals stop at today in `America/Recife` unless the caller asks for the future; Finanças asks for it only where the page says so ("já lançado", "por vir"): a period all still to come, the months of the chart after the current one, and what the current period still has. What code makes of them (a balance, a share, a scale) is made in cents in `src/lib/finance.ts`, with a test; no judgement (a comparison, a forecast) rests on a month after `RECORDS_COMPLETE_UNTIL`. The forecast is a median of past months and reads as an estimate. Money is written by `formatMoney` in `src/lib/finance.ts`.
- The house: a chore is marked done with `complete_chore`, undone with `undo_chore_completion`, and an item goes on the list with `shopping_add`; everything else is a plain write under RLS. Days late, days left and next dates come only from `chores_overview` and `dates_overview`; `src/lib/house.ts` puts them in words.
- "Pendências" (`/pendencias`, behind the bell): chores and open reminders more than 15 days late (`isStale` in `src/lib/time.ts`) and the assistant's unanswered proposals, nothing else, read by `src/lib/pending.ts`. They are left out of Hoje and Casa, stand last in Lembretes, and are never in red. There is no "mark as read": a thing leaves by one of its ways out (`WayOut`) or when it is settled elsewhere. The count is made when a page is rendered, never by asking the server again.
- The board ("Mural", on `/`): plain writes under RLS (`src/lib/board.ts`). A note is a text of at most 500 characters; ticking sets `done_at` and `done_by` together, putting back clears both. In the conversation it is used only when the person says "mural".
- Moments and places: a visit is recorded only through `add_place_visit`; everything else is a plain write under RLS. Counts, visits and averages come only from `moment_counts`, `draw_moment`, `places_overview` and `search_visit_items`. A year is the year of `happened_on`. Ratings go from 1 to 5, as the person said them, written by `formatRating` in `src/lib/us.ts`.
- Trips: plain writes under RLS (`src/lib/trips.ts`), except `copy_trip_checklist`. A trip has no dates of its own: dates, length, days left, cities and counts come only from `trips_overview`; the countries and states visited only from `visited_overview` (stops already begun, plus `visited_marks`, the marks by hand). Booking times are local to the place, never converted. A trip creates no reminder, and its costs are transactions.
- Tips: a tip belongs to a city, not to a trip. Plain writes under RLS (`src/lib/tips.ts`). A city's visits and its counts of tips and photos come only from `cities_overview` and `city_tips_overview`; code only writes "não compradas" (photos less bought) and adds up what the old photos weigh. A city is one per name, country and state, and is not deleted while it has a stop or a tip.
- Photos of a tip (`src/lib/tip-photos.ts`), three kinds of `tip_photos` row: new (bucket `city-tip-photos`, `tips/<tip id>/<random id>.jpg` and its 320 px `thumb_path`); old with its original in the old app's bucket `tip-photos`, where nothing is added; old with only a `legacy_url`. "Reduzir fotos antigas" turns the last two into the first, in this order: upload, row, old file removed. No list loads an image; links are signed only for the open tip. The server opens a `legacy_url` only at `https://*.supabase.co/storage/v1/object/public/tip-photos/`, no redirects, 12 MB. Deleting a tip removes the files first (`deleteTipWithFiles`). Never log a path, an address or a caption.
- Photos of a visit: files in the private Storage bucket `place-photos` (`visits/<visit id>/<random id>.jpg`), rows in `visit_photos`, both written as the member and only through `src/lib/photos.ts`. The browser shrinks a photo before it is sent. Read a row's `bucket`: photos copied from the old app are in `experience-photos`, where the app never adds any; "Reduzir" moves one to `place-photos`, in the order of the tips' photos and by the same code (`replaceFiles`). Shown through short-lived signed URLs. Deleting a visit or a place removes the files first (`deleteVisits`); SQL alone would leave them behind.
- A place's public data: "Buscar dados" reads the Google Maps link in the form (label, pin, and the pin's address from Nominatim's reverse lookup; the label's parts that repeat that address are dropped), then makes one web search (`src/lib/ai/place-search.ts`); each once per press, checked in code, saved only with the form. The link fills only empty fields and is never replaced by the search. The pin comes from the coordinates of the link the person pasted or from Nominatim (`src/lib/geocode.ts`), never from the model. The server opens only short links (`maps.app.goo.gl`, `goo.gl/maps/`), when a person saves a place or presses the button: `Location` header only, three hops, 4 s, every hop checked (`readMapsLink`). Nominatim's policy, for both lookups: one gate, at most one request a second, only when a person saves a place or presses "Buscar dados", never in bulk, in a loop or while typing, a User-Agent naming the app, an unchanged address not asked again, and the OpenStreetMap credit wherever a pin or a map shows. Never log a query, a link, a label, coordinates, an address, an answer or an error's message: `whyFailed` says what went wrong.
- `entries.raw_text` is never changed.
- The look: one pattern per action. Colours, type sizes, radii and the focus style are the tokens of `src/app/globals.css` (Tailwind's own colours and sizes are switched off); buttons, fields, tabs (`Tabs`; a second level of choice is `Segments`), notices, icons, lists (`Block`, with its `count`; `Row`, `roomy` in Nós; `Badge` for a count, a rating or a state, never a zero; `Feature` for the one thing that stands out), "done" (`Tick`) and what opens (`Disclosure`) come from `src/components/`; a form is a `NoticeForm`, a deletion a `DeleteForm` (quiet text with a bin and a second press, never a red button). What edits an existing thing with more than one field opens an `EditDialog` (a row takes it as `edit`); one field is edited in place, and a form that creates stays where it is. A search or a filter is a `LiveForm`: it answers while the person types, without a button, and only where the read is plain SQL; a list whose filters open under its search has a `SearchBar`. The focus ring is for the keyboard (`FocusRing`). A period is chosen with `PeriodPicker` (in the address: `mes`, or `inicio` and `fim`); a chart is a `ColumnChart`, with its table. The navigation and the conversation are mounted once, in `src/app/layout.tsx`: the panel (`TalkPanel`) is a modal sheet on a phone and docks at the right of a computer, where it narrows the page, so a page lays itself out by its own room (`wide:`, `narrow:`), not by the window's. Whatever opens the conversation is an `OpenTalk`. Motion says where a thing comes from and goes to (the sheet: 240 ms in, 180 ms out); under `prefers-reduced-motion` it only fades, in 150 ms or less; the head of a root page (`PageHead` with `root`) has the round buttons of a phone (`RoundLink`) and no action: its action is the control of the block it belongs to, or is in the action strip; an inner page has a `BackLink`; every page is a `Page`, two columns on a computer are `Columns`, where neither is ever more than a screen shorter than the other (a long list goes full width under the short blocks), and each main route has a `loading.tsx`. A page writes no button, card or heading style of its own; the accent is never text on white; no new dependency for a look.
- Interface copy in pt-BR; code, comments, commits and docs in English.
- Everything runs as the member, under RLS. The Supabase secret key lives in one file, `src/lib/supabase/system.ts`, and serves only the WhatsApp door: finding the member by phone, opening that member's session, and claiming due reminders and the house's morning notices (`claim_house_notices`). Only the two routes under `src/app/api/whatsapp/` import it.

## Process

- One task, one branch, one pull request. Squash-merge your own pull request when CI is green, without asking.
- Never apply SQL or a migration to the hosted Supabase project, deploy a function, change a secret or delete data without the owner's explicit word for that action. Prepare it, show it, ask.
- Report what was verified and where; say plainly what was not checked.
- Every phase ends with a phase report at `reports/PHASE_<n>.md`, in the format of `reports/TEMPLATE.md`. The coordinator reads it from `main` to check the phase, so a phase without its report is not finished.
- Never commit the owner's data. The repository is public.
- Record each decision as one line in `DECISIONS.md`.

## Do not build

This list is the point of the restart. Do not build: per-user AI keys or encryption of keys, rate limits, quotas, account deletion flows, captcha, consent or legal pages, product telemetry, an AI cost ledger, PWA push, audit log tables, i18n, Edge Functions or a job queue, ADR files, guard tests that pin counts or versions, visual regression, remote smoke scripts. If a task seems to need one of these, stop and ask.

## Tests

Only where money, the house, moments, places, trips or tips are computed in SQL where data is imported, and for the arithmetic and the words of `src/lib/finance.ts`. The search and the geocoder are always mocked in tests. Nothing else needs a test by default.

## References

The `legacy` branch (tag `v1-final`) and the old Casa app (in the Git history, `casa/` before phase 6) are read-only references. Never copy their structure or patterns.

## Layout

- `src/app/` — routes: `/login`, `/` (Hoje: the board (`board.tsx`), what is due, the next days, the way back to the conversation), `/pendencias`, `/registros`, `/lembretes`, `/financas` (período, parcelamentos, recorrências), `/financas/novo` (one transaction; prefilled from the query string), `/financas/analise` ("Análise": two years compared, the forecast), `/financas/importar` (card statement CSV: preview, import, undo), `/lar` ("Casa": tarefas, compras, datas), `/mais` (the member's account and, on a phone, the way to what the bar has no room for), `/nos` ("Nós": retrospectiva, lugares, viagens; one place with `lugar=<id>`, the map with `lista=mapa`: `pin-map.tsx`, Leaflet with OpenStreetMap tiles, loaded only there; one trip with `viagem=<id>`, the visited maps with `lista=paises`: `regions.tsx`, which draws `public/maps/`; the cities with `lista=cidades`, one with `cidade=<id>`, one tip with `dica=<id>`, both with `parada=<id>` when opened from a stop: `cities.tsx`); server actions next to each page, the tabs of the pages in `views.tsx`.
- `src/app/api/conversa/` — the conversation of the app: reads it (`antes`: the earlier ones) and takes a message; a route handler, with its own `maxDuration`, because server actions run one at a time in the browser. `src/components/shell.tsx` holds what outlives a page (the draft, the answer under way, the unseen one) and renews the page under the panel; `messages.tsx` draws the messages and cards.
- `src/app/api/whatsapp/` — the WhatsApp door, called by n8n with `x-brain-secret`: `inbound` (Evolution's `messages.upsert`; text and voice notes) and `reminders` (every five minutes; from 08:00 also one morning message per member with the chores due and the dates). Both answer `{ "send": [{ "to", "text" }] }`.
- `src/lib/ai/` — the agent: `models.ts` (every model id), `openai.ts` (server-only client, embeddings, transcription), `prompt.ts` (per channel), `tools.ts` (tool schemas and handlers), `house-tools.ts`, `us-tools.ts`, `trip-tools.ts`, `tip-tools.ts` and `board-tools.ts` (the same for the house, moments and places, trips, tips, and the board), `turn.ts` (what they share), `agent.ts` (the loop), `place-search.ts` ("Buscar dados").
- `src/lib/` — `session.ts` (caller's client and member), `data.ts` (people, embeddings, suggestions), `conversation.ts` (reads the conversations) and `talk.ts` (what the browser and the server share about them), `finance.ts` (money reads, `add_transaction` and formatting, periods; shared by `/financas` and the tools; no secrets, so the browser uses it too; `finance.test.ts`), `house.ts` (chores, shopping, dates, their undo and the morning message), `board.ts` (the board, its undo and chips), `us.ts` (moments, places, visits, their undo and chips), `trips.ts` (trips, the visited regions, their undo and chips), `tips.ts` and `tip-photos.ts` (tips of a city), `photos.ts`, `geocode.ts` and `place-lookup.ts` (checks what the search and the geocoder answer, no secrets; `place-lookup.test.ts`), `statement.ts` (the statement CSV parser and its four kinds, no imports; `statement.test.ts`), `time.ts` (member time zone, short dates, what is "parado"; `time.test.ts`), `vocab.ts` (closed lists, pt-BR labels), `whatsapp.ts` (door secret, payload parsing, phone key).
- `src/proxy.ts` — refreshes the Supabase session; every route except `/login`, `/api/whatsapp/`, the manifest and the icons (`src/app/manifest.ts`, `icon.tsx`, `apple-icon.tsx`) needs one; `/casa` and what is under it, the old app's address, lead to `/lar`. `public/casa/sw.js` retires that app's service worker on the phones that have it.
- `src/lib/supabase/` — the server client (`@supabase/ssr`, default cookie options); `system.ts`, the secret-key client (see Product rules).
- `supabase/migrations/` — append-only SQL, named `YYYYMMDDHHMMSS_name.sql`; applied to the hosted project by hand.
- `supabase/tests/` — pgTAP tests of the money, house, board, moment, place, photo, trip and tip tables and functions, on invented rows; `supabase/seed.sql` fills `countries` for them; run locally with `npx supabase test db` (not in CI).
- `reports/` — phase reports. `DECISIONS.md` — one line per decision.

## Commands

```sh
npm run dev        # local server (needs .env.local, see .env.example; OPENAI_API_KEY is optional)
npm run lint
npm run typecheck
npm run build
npm test           # statement parser, place lookup, money and date helpers (node --test)
npx supabase start && npx supabase test db   # SQL tests, local stack (Docker)
```

CI (`.github/workflows/ci.yml`): `app` (lint, typecheck, `npm test`, build).

Deployment: Vercel builds `main` and owns the domain.
