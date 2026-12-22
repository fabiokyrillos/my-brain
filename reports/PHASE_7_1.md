# Phase 7.1 report

## Header

- Phase: 7.1 — search as you type, one period picker, the page "Análise", and faster pages
- Date: 2026-12-22 (UTC)
- Pull requests: #485 faster pages; #486 search while typing; #487 one period picker and the chart by month; #488 "Análise"; and the one that adds this file, with one repair of size in "Análise"
- Commit on `main` after the merge of #488: `29cec288c15c606d27830c473d646166b7f334eb`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. Functions in `gru1` | done | `vercel.json`. The production deployments of #485 and #488, read back, say `regions: ["gru1"]`; the plan accepted it. |
| 1. Fewer trips to the database | done | `src/lib/session.ts` (one read of the member per request), reads side by side in Finanças, Registros, Lugares, a trip, a city, the conversation. The table is below. |
| 1. Nothing that can show old data | done | No cache between requests, no service worker. React's `cache` ends with the request. |
| 2. Search while typing | done | `src/components/live-form.tsx`, on Registros, Finanças, Lugares, Prato, the tips of a city. |
| 3. Period picker | done | `src/components/period-picker.tsx`; `?mes=` still works; any other period is `inicio` and `fim`. |
| 3. The page for a longer period | done | "Gasto no período", "Recebido e gasto por mês", shares, the first five categories and "Outras". |
| 4. "Análise" | done | `src/app/financas/analise/`, with its `loading.tsx`. |
| 5. The column chart | done | `src/components/column-chart.tsx`: plain HTML and CSS, no dependency. |
| Tests | done | `src/lib/finance.test.ts`: 14 tests. `npm test`: 49 pass. |
| `CLAUDE.md`, `DECISIONS.md` | done | 79 lines; 21 decisions. |

### Trips to the database for one page

"Rounds" are the trips that wait for one another: they are what the person waits for. Counted on the agent's machine, with 60 ms added to each answer of the database.

| Page | Before | After #485 | Now |
| --- | --- | --- | --- |
| Hoje, no conversation | 8 trips, 2 rounds | 7, 2 | 7, 2 |
| Hoje, with a conversation | 10 trips, 4 rounds | 9, 4 | 9, 4 |
| Finanças, one month | 9 trips, 4 rounds | 8, 3 | 10, 3 |
| Finanças, a year | — | — | 11, 3 |
| "Análise" | — | — | 6, 2 |

Finanças gained two trips with the period picker (which months have rows), in a round that already ran. A trip and a city went from 3 rounds to 2.

## Deviations

- **The years are compared only by months complete in both.** The prompt limits the months by "Ano". With "Ano" 2025 and "Comparar com" 2026 that would have set July to December of 2025 against months whose statements are missing.
- **"Análise" names the months without any row** in one of the years ("Sem lançamentos em 2024: …"). With no row at all in the compared months it gives no difference and no percentage.
- **On a phone, more than twelve months go on in a second row of twelve**, on the same scale. Twenty-four pairs in one row would be too thin to press. With large text there are six to a row.
- **The month first selected** on "Período" is the last one already begun, not one still to come.
- **"Outras N categorias"** appears from seven categories on; with six, all six are shown.
- **Registros reads one thing more while searching.** `search_entries` finds whole words only, so part of a word found nothing. In the same round the page also reads the entries that contain the letters, and shows them after the others. Plain SQL under RLS; no function changed.
- **On Android the search does not wait for the end of a composition**: its keyboards compose every word. Elsewhere it waits.
- **"Limpar" replaces the address** instead of adding to the history, so that "Voltar" leaves the page.
- **Rows with large text**: an amount now goes under its title when both do not fit, in every list (`Row`).
- **#487's first CI run failed** in the build: the runner could not fetch the Google Fonts files. The same commit had built on Vercel; the failed job was run once more, unchanged, and passed.

## Verified, and where

- **On the agent's machine**: a production build, Chromium, a Postgres 16 with the repository's own migrations, invented rows. PostgREST and the sign-in were stand-ins written for this check, not Supabase's own.
  - **The search**, at 320, 390 and 1280 px: 60 checks at each width. Typing, erasing, the focus and the caret, the address, "Limpar", "Voltar" leaving the page at once, no loading screen. An older answer never replaces a newer one.
  - **The period**, at the three widths: 44 checks at each. A month of another year, a whole year, the last twelve months, two dates, refused ones (what was typed stays), Escape, the keyboard alone, filters and tabs keeping the period, the chart by touch and by keyboard, the total of the table equal to the figure of the page.
  - **"Análise"**, at the three widths: 24 checks at each. Two whole years, a year cut by `RECORDS_COMPLETE_UNTIL`, a year with nothing, a year to come, the same year in both fields, an address that is no year. By eye: a deficit, and too few months to forecast.
  - **Text at 200%**: Período and "Análise" at 320 and 390 px, and with the browser's own setting at 390 and 1280: no sideways scroll.
  - **One save repeated ten times** on Compras, under a `loading.tsx`: shown without a reload 10 of 10.
  - Lint, type check, `npm test` and the build.
- **In CI**: `app` green on each of the four before its merge. The checks of the Netlify site `casa-amor-fluxo` fail on every pull request, as before.
- **On production** (after #488), signed out: `dpl_7Dpu27iA5CNKx1Ue68zCQ5UVLequ`, commit `29cec28`, `READY`, `gru1`. `/login` and the manifest: 200. `/`, `/financas`, `/financas/analise`, `/registros`: 307 to `/login`. `POST` without the secret to both WhatsApp routes: 401, 0 bytes.

## Not verified

- **Nothing signed in on production**: how much sooner the pages show there was not measured, and the owner's figures were not seen.
- **No real phone, no browser but Chromium, no screen reader.** The Android and accent behaviour of the search was tried with simulated events. On a phone "Análise" shows its blocks in the order of the prompt by CSS; a screen reader may read "Previsão" and "Já comprometido em parcelas" before the chart.
- **Against Supabase's own PostgREST and sign-in**, nothing of this phase.
- `npx supabase test db` was not run: no SQL changed.

## Hosted database

Nothing applied.

## Weight

- `src/` in this phase: 1,819 lines added, 442 removed.
- Lines of code at the root, excluding lockfiles, maps and documents: about 18,900 (17,500 before).
- Dependencies in `package.json`: 17 (8 + 9); none added.
- Test files: 11 (8 SQL, 3 TypeScript).
- Files in `supabase/migrations`: 11.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- None beyond the deviations above.

## Questions for the coordinator

- **Without JavaScript no page shows its content**: it stays on "Carregando…". The build of Phase 7 does the same, because of its `loading.tsx` files. So the search button for that case is in the page and is never seen. Is that acceptable for this app?

## Follow-ups for the owner

1. When the missing statements are imported, `RECORDS_COMPLETE_UNTIL` in `src/lib/finance.ts` has to be moved by hand; until then "Análise" and "Previsão" stop where it says.
2. Turn off the Netlify site `casa-amor-fluxo`, whose checks fail on every pull request.
3. Go through this on your phone:
   1. Move between Hoje, Finanças, Casa and Nós: the data shows sooner than before.
   2. Registros: type part of a word and stop: the list changes by itself. Erase: everything is back. "Voltar" leaves the page instead of undoing letters.
   3. Finanças: press the month. Press another year, then a month: that month opens.
   4. Press the month again, then "<ano> inteiro": the figures, the chart month by month, the categories and the list are of the whole year. Press a pair of columns: its numbers, and "Abrir <mês>".
   5. A period of your own with "De" and "Até".
   6. "Análise": the two years, the notice about incomplete records, what was left, the chart, "Onde mudou", "Previsão", "Já comprometido em parcelas". Change "Comparar com".
   7. The same on the computer.
