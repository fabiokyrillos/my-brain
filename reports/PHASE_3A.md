# Phase 3A report

## Header

- Phase: 3A — finance, the reading side
- Date: 2026-12-21
- Pull requests: #453 My Brain v2, Phase 3A: finance, the reading side; #454 Phase 3A report: production check and merge commit
- Commit on `main` after the merge of #453: `f2e66fc9206b5c8d3e6a0447f1174cfc7f85c82f` (the merge of #454 adds only this file's update)

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Migration file with exactly the appendix SQL | done | `supabase/migrations/20261221021939_phase3_finance.sql`. Applied to the local stack only, after the three earlier migrations (`supabase start`: "Applying migration 20261221021939_phase3_finance.sql..."). |
| Payment methods in `src/lib/vocab.ts` | done | `PAYMENT_METHODS`: `credit_card` "Cartão", `pix` "PIX", `cash` "Espécie", `boleto_debit` "Boleto/Débito"; also `MONEY_KINDS` (Despesa/Receita). |
| Money formatted in one place | done | `formatMoney()` in `src/lib/finance.ts` (`Intl` pt-BR, BRL; "R$ 1.234,56"). Used by the page and by every tool result. |
| 1. Month at a glance | done | `src/app/financas/page.tsx`, `MonthView`: month selector (‹ ›, default the current month), Gasto and Recebido from `finance_totals(..., 'total', ...)`, Diferença from `difference()` (cents, server code), spending by category from `finance_totals(..., 'category', ...)` with a CSS bar proportional to the largest category. Each category name links to the list filtered by it. |
| 2. Partial months | done | `RECORDS_COMPLETE_UNTIL = "2026-06-30"` in `src/lib/finance.ts`, with the comment that Phase 3B removes it. A month after June 2026 shows "Os registros deste mês estão incompletos: estão completos só até junho de 2026." A month that ends after today also shows "Os totais contam só até hoje." |
| 3. Transactions of the month | done | From `finance_list`, filters for kind, category, payment method and text. Each row: date, description, category, method, amount, and "3 de 10" (or "parcela 3" when the plan's size is unknown). Pages of 40 with "Mais antigos" / "Mais recentes" (see Deviations). With any filter set, the filtered total of each kind is shown from `finance_totals`. |
| 4. Editing one transaction | done | `updateTransaction` / `deleteTransaction` in `src/app/financas/actions.ts`: date, description, amount ("1.234,56" or "1234.56"), category (of the row's kind), payment method (required for an expense, optional for an income); delete with `ConfirmButton`. Updates by row id only; an instalment shows "Muda só esta parcela." |
| 5. Parcelamentos | done | `PlansView`: description, instalment amount, "7 de 10 pagas" or "3 pagas de pelo menos 5", "faltam N (R$ …)", month of the last one. "Mostrar também os encerrados" toggles `p_only_open`. |
| 6. Recorrências | done | `RecurringView`, read-only: name, category, "dia N" or "no cartão", fixed/variable, method, "Inativa". |
| "Finanças" in the navigation | done | `src/components/nav.tsx`; the four links fit at 320 px (padding `px-1`, `sm:px-3`). |
| Page at 390 px and 320 px | done | Chromium at 390×800 and 320×800, all three views, a partial month, the "todas" toggle and Hoje: horizontal overflow 0 px everywhere. Amounts never break across lines. |
| Agent: `finance_totals`, `finance_list`, `installments` on both channels | done | `financeTools()` and handlers in `src/lib/ai/tools.ts`; `tools(categories)` gives the model all eleven tools on app and WhatsApp turns (seen in the mock's request log). `kind: "balance"` returns received, spent and difference (subtracted in code, in cents). A grouped total also returns the overall total from SQL, so the model never adds the groups. |
| Amounts and dates ready to show | done | Every amount is `{ amount, amount_text }`; every date is the existing `{ date, relative }` from `spokenWhen`; months are "junho de 2026"; methods are their pt-BR labels. |
| Prompt: finance sentence replaced; rules | done | `src/lib/ai/prompt.ts`: no arithmetic, amount_text as given, balance, category names only (others go to `query` and the reply says so; no match → name the categories), totals stop at today, future via `installments` / `include_future`, partial note repeated in one line, a stated purchase is an entry only. WhatsApp: plain lines, no table, at most eight lines of figures, offer the rest. |
| Category matched against `categories`, case and accents ignored; listed in the tool description | done | `matchCategory()` with `fold()` (NFD, marks removed, lower case). The names are read once per turn (`readCategories`) and written into `finance_totals`' description. The mock sent "alimentacao" and the handler queried "Alimentação". "Mercado" returned an error with the list of categories; no guess. |
| Partial note when the period reaches past 30 June 2026 | done | `moneyFiltersOf()` adds the note when `to > 2026-06-30`; seen for "2026" and "novembro de 2026", absent for June and May. |
| No reminder to pay an instalment or a card bill | done | The prompt rule stays and now also names the card bill; `isCardInstalment()` also refuses "fatura" with "cartão". |
| A stated purchase is saved as an entry, no transaction | done | No tool writes `transactions`. Locally "Gastei 50 reais no mercado hoje." on WhatsApp → one entry (`source = whatsapp`, `raw_text` as typed), 0 new transactions. |
| SQL tests | done | `supabase/tests/finance_test.sql`, pgTAP, invented rows, 20 checks: a month's total, grouping by category, month and method, the stop at today and `p_include_future`, a refund lowering a total, filters (method, text, category, combined), `finance_list` (kind, order, limit, stop at today), plans of known and unknown size on both sides of today, a finished plan. `npx supabase test db` → `Files=1, Tests=20 … Result: PASS`. Not in CI. |
| `CLAUDE.md` | done | Archive schemas removed from "What this is"; the household-wide finance tables and the money functions under Product rules; `/financas`, `finance.ts`, `supabase/tests/` in Layout; the test command. 70 lines. |
| `DECISIONS.md` | done | Nine lines dated 2026-12-21. |
| Delete the old remote branches and tags | not done | This session cannot delete refs: `gh api -X DELETE repos/…/git/refs/<ref>` → 403 "Write access to this GitHub API path is not permitted through this proxy" for all nine; `git push origin --delete ci/authenticate-ghcr-image-pulls` → remote hung up, the branch is still there. Nothing was deleted. See Follow-ups. |

## Deviations

- Pagination of the month's list is by day, not by offset: `finance_list` has a limit and no offset, and the migration may not change. A page asks for 40 rows, drops the rows of its oldest day (which may be cut) and links "Mais antigos" with `ate=<that day>`. If one day alone fills a page, that day is shown whole (up to the function's cap of 100) and the next page starts the day before. Locally, May with 114 rows (45 of them on one day) came in 4 pages, 114 rows, 114 distinct, equal to the table's count.
- The list and the month's figures both stop at today (the functions' default), so a future month shows no rows; future instalments are in Parcelamentos.
- With a filter set, the page shows the filtered total of each kind (from `finance_totals`). Acceptance step 8 needs a total filtered by method on the page; the prompt did not say where.
- The figures are three rows (label and value) instead of three columns: at 320 px the columns broke "R$ 9.334,25" over two lines.
- The tag `v1-final` named in `CLAUDE.md` does not exist on the remote (`git ls-remote --tags` lists only `phase-2d-complete` and `phase-2e-complete`). The `legacy` branch is there. Not changed.

## Verified, and where

- On the agent's machine, against a local Supabase stack (CLI 3.7.0, the four migrations applied), invented finance data (7 categories, 470 transactions from January 2026 to March 2027, 3 plans, 4 recurring costs, one fictitious member) and a scripted OpenAI mock (`OPENAI_BASE_URL`), with `next build` + `next start`:
  - `npm run lint`, `npm run typecheck`, `npm run build`: exit 0. Routes add `ƒ /financas`.
  - `npx supabase test db`: 20/20 pass (see the checklist). One first run failed on a wrong expected value in the test itself (790, not 740); corrected.
  - Signed out: `GET /financas` → 307 to `/login`. `POST /api/whatsapp/inbound` and `/reminders` without the header → 401.
  - The same June figure in three places: the page's Gasto, the app's conversation (Chromium, through the composer) and the WhatsApp route's answer all carried the same `amount_text` from `finance_totals`.
  - On WhatsApp (route with the door secret, mock model): June total; May with category "alimentacao" → "Alimentação"; income for 2026 with the partial and today notes; "notebook" plan → 7 paid of 10, 3 left, the amount left, next date and "março de 2027", matching Parcelamentos; November 2026 with the partial note; category "Mercado" → no match and the list of categories; text "supermercado" → total with the note to say it searched descriptions, and the refund lowering it; balance → received, spent, difference; group by category → rows with the overall total; method `pix`; `finance_list` with limit 3; a stated purchase → an entry, no transaction.
  - Editing on the page: a June PIX row changed to Espécie → the list shows "Espécie"; the PIX-filtered total fell by that row's amount and the Espécie-filtered total rose by it (13 → 12 and 13 → 14 rows).
  - Screenshots at 390 and 320 px: see the checklist.
- In CI: on #453 head `6e4c47b`, `app` success and `casa` success; squash-merged as `f2e66fc`.
- On production (through the Vercel connector, 2026-12-21 02:41 UTC; this session's network does not reach the domain directly):
  - Deployment `dpl_CmMnMyTiLdPhfXJBqEfEzXrFRNvW`, target production, commit `f2e66fc`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `https://mybrain.maracatutech.com.br/financas` signed out: redirected to the login page (200, `x-matched-path` `/login`, title "Entrar · My Brain").
  - `GET /api/whatsapp/inbound` and `GET /api/whatsapp/reminders`: 405 with an empty body, `x-matched-path` the route itself: both routes are live and the auth proxy does not send them to `/login`.

## Not verified

- The real model's behaviour with the finance tools: whether it picks the right period and filters, keeps to `amount_text`, repeats the partial note in one line, offers the rest on WhatsApp instead of sending more than eight lines, and puts non-category words in `query`. The mock scripts the tool calls; only the acceptance script on the owner's data shows this.
- The page and the tools against the hosted data (about 3,500 rows, 26 categories). No query of any kind was run on the hosted project. Page speed with the real volume was not measured.
- Deleting the old branches and tags (see the checklist).
- On production, the 401 for a `POST` without `x-brain-secret`: the Vercel connector fetches with `GET` only and the domain is not on this session's network allowlist. The same build answered 401 locally. Check from any terminal: `curl -i -X POST https://mybrain.maracatutech.com.br/api/whatsapp/inbound` → `401`, empty body (same for `/api/whatsapp/reminders`).

## Hosted database

Nothing applied. No query of any kind was run on the hosted project. Migration `20261221021939` was applied there by the coordinator before this phase; the repository now holds the same SQL.

## Weight

- This phase: `src/` about +860 / −13 (`finance.ts` 201, `financas/page.tsx` 392, `financas/actions.ts` 42, tools/prompt/agent/vocab/nav +228); the 204-line migration from the appendix; the 152-line SQL test; `CLAUDE.md` and `DECISIONS.md` +20. About 1,240 lines in all, about 1,035 without the given migration.
- Dependencies in `package.json`: 15 (7 + 8); none added.
- Test files: 1 (`supabase/tests/finance_test.sql`).
- Files in `supabase/migrations`: 4.
- CI jobs: 2.

## Anything built that the prompt did not ask for

- The filtered totals above the list (see Deviations), category names on the month view that link to the filtered list, and "Os totais contam só até hoje." for a month that ends after today.
- `finance_totals` grouped also returns the overall total, and returns at most 15 groups with the number left out.
- "Fatura" refused next to "parcela" in `isCardInstalment`.

## Questions for the coordinator

- None blocking. The old branches and tags need someone with push rights to delete them (see Follow-ups).

## Follow-ups for the owner

- Delete the old branches and tags from a terminal with push rights:
  `git push origin --delete ci/authenticate-ghcr-image-pulls claude/blissful-johnson-cu2lug codex/fix-needs-attention-confirmation codex/navigation-performance codex/suggest-new-people design/editorial-calmo-registro life-brain/lb-od7-no-default-sensitivity`
  and `git push origin --delete refs/tags/phase-2d-complete refs/tags/phase-2e-complete`.
- Acceptance script:
  1. Open Finanças on June 2026. Expect: spent, received and the difference, and the categories with their bars.
  2. In the app's conversation: "Quanto gastei em junho de 2026?" Expect: the same figure as the page.
  3. The same question on WhatsApp. Expect: the same figure, in plain text.
  4. "Quanto gastei em Alimentação em maio de 2026?" Expect: the figure of that category on the page for May.
  5. "Quanto recebi em 2026?" Expect: a figure, and one line saying the records are incomplete from July.
  6. Ask how much is left to pay of a purchase you know is still running. Expect: instalments paid, instalments left, the amount left and the month of the last one, matching Parcelamentos.
  7. "Quanto gastei em novembro de 2026?" Expect: a figure with the warning that it is partial.
  8. Edit one transaction's payment method on the page. Expect: the change shows in the list and in a total filtered by that method.
  9. "Gastei 50 reais no mercado hoje." Expect: saved as an entry, with no transaction created.
