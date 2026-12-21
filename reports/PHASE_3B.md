# Phase 3B report

## Header

- Phase: 3B — finance, entering money
- Date: 2026-12-21
- Pull requests: #455 My Brain v2, Phase 3B: finance, entering money; #456 Phase 3B report: production check and merge commit
- Commit on `main` after the merge of #455: `1e3291e723172dd93c97f834cf6ae573cd602527` (the merge of #456 adds only this file's update)

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Migration file with exactly the appendix SQL | done | `supabase/migrations/20261221052416_phase3b_entry_import.sql`. Applied to the local stack only (`supabase start`: "Applying migration 20261221052416_phase3b_entry_import.sql..."). |
| `fatura_*.csv` in `.gitignore` | done | `.gitignore`, last line. No statement file is committed; the test file used locally lives outside the repository. |
| 1. The file: parser and checks | done | `src/lib/statement.ts` (no imports, no dependency). Rejects the whole file, in Portuguese, naming the first problem and its line: a header that is not exactly the 13 columns, a wrong column count, a date or amount that does not parse, a varying bank or due date, only one instalment field set, an instalment out of range, a payment method other than `credit_card`, a card that is not four digits, an action other than `import`/`skip`, an empty description on an `import` row, text over its length, over 300 KB or 500 rows. Standard quoting (comma inside quotes, doubled quote, newline inside quotes), CRLF and a BOM are read. |
| 1. The four kinds | done | `kindOf()`: amount < 0 → credit; amount > 0 and instalment > 1 → earlier instalment (whatever `action` says); amount > 0, `import`, no instalment or instalment 1 → purchase; anything else → ignored. An amount of 0.00 marked `import` is ignored. |
| 1. The page `/financas/importar` | done | `src/app/financas/importar/` (`page.tsx`, `actions.ts`, `import-flow.tsx`); "Importar fatura" link on Finanças. Signed out → 307 to `/login`. |
| 1.1 Choose the file | done | `previewStatement`: parses, calls `statement_import_check` once with the purchases and the earlier instalments, writes nothing. |
| 1.2 The preview | done | Bank, due date, row count; the "importada antes, em …" warning from `statement_imports` (same bank and due date). Para lançar (ticked, category select, "em N vezes, até <mês>"), Parece já lançado (unticked, with the matched transaction), Parcelas de compras anteriores (found: one quiet line; missing: warning and the unticked "Lançar a compra inteira (N vezes desde …)"), Ignorados (credits and skipped rows with their reason, collapsed). An unmatched category leaves the select empty and blocks "Importar" until chosen. Ticked count and sum (sum in cents, display only). |
| 1.3 Confirm | done | `applyStatement` re-checks every field (dates, amount > 0 with two decimals, category id of kind `expense`, text lengths, card, instalments 2–48, at most 500 rows), calls `statement_import_apply`, and shows the number of transactions read back from the database with a link to the month. |
| 1.4 Importações | done | The last 12 imports, newest first: when, by whom, bank, due date, number of transactions, file name; "Desfazer importação" behind `ConfirmButton` ("Toque de novo: apaga N lançamentos"), which deletes the `statement_imports` row. |
| 1.5 Plain text, 390 px and 320 px | done | Every file field is rendered as React text (no HTML). Preview, Importações, month, Parcelamentos, Recorrências, Novo lançamento and Hoje: horizontal overflow 0 px at 390 and 320 (Chromium). |
| 2. `add_transaction` tool on both channels | done | `src/lib/ai/tools.ts`: arguments `kind`, `date`, `description`, `amount`, `category`, `payment_method`, `installments`, `amount_is_total`, `bank` (the four banks), `counterparty`; `source` from the channel. Result: description, category, method label (with the bank), date in words, `amount_text`; for instalments the count, each `amount_text`, the first when it differs, the total (summed in code in cents) and the last month; and `saved_line`, the one line to repeat. |
| 2. Rules in handler and prompt | done | No method on an expense → error telling the model to ask "Foi no cartão, PIX, espécie ou boleto/débito?" and nothing saved; method words mapped in the schema and the prompt; category matched with `matchCategory`, never invented, with the household's habits in the tool description (a habit naming a missing category is dropped in code); `finance_list` by shop allowed first; instalments only on a card expense, `amount_is_total` required with instalments; the stated-purchase sentence in the prompt replaced; a purchase plus something else saves both. |
| 2. Undo | done | `messages.data.transactions` and `.plans`; chips "Lançado: …" / "Parcelado: … 6× … até …" with "Desfazer" (`undoTransaction`, `undoPlan` → `delete_installment_plan`); `undo_last` removes them too; correction = `undo_last` then `add_transaction` in one turn. |
| 2. WhatsApp document line | done | `ONLY_TEXT` in `src/app/api/whatsapp/inbound/route.ts`: "Por enquanto eu entendo só texto e mensagens de voz; a fatura do cartão se importa no app, em Finanças." |
| 3. Novo lançamento | done | `/financas/novo` (`page.tsx`, `new-form.tsx`), `createTransaction` in `src/app/financas/actions.ts` → `addTransaction()` in `finance.ts` → `add_transaction`. Kind, date (today), description, amount, category, method; for a card expense bank (`BANKS` in `vocab.ts`) and "Parcelado" with "valor da parcela" / "valor total"; income: "De quem". Prefilled from `tipo`, `data`, `descricao`, `valor`, `categoria`, `forma`, `banco`. A refused send keeps what was typed. |
| 3. Recorrências | done | "Lançar" on each active cost (form prefilled with name, category, method); a switch (`role="switch"`) for active or not (`setRecurringActive`). |
| 3. Parcelamentos | done | "Apagar parcelamento" behind `ConfirmButton` ("Toque de novo: apaga N parcelas", N = paid + remaining) → `delete_installment_plan`. "Já comprometido nos próximos meses": `finance_totals` by `month`, from tomorrow to the same day next year, `p_include_future` true (`committed()` in `finance.ts`). |
| 3. Editing one transaction | done | The Phase 3A form also edits `bank` on a card expense (the four banks plus the row's own, if a statement brought another name), and shows read-only "Na fatura: …" and "Importado da fatura <banco> com vencimento em … (<arquivo>)". The bank is cleared when the method stops being the card. |
| `RECORDS_COMPLETE_UNTIL` stays; comment and decision corrected | done | `src/lib/finance.ts` comment and the `DECISIONS.md` line now say it is removed when the owner says the records are caught up. |
| SQL tests | done | `supabase/tests/entry_import_test.sql`, pgTAP, invented rows, 27 checks (see Verified). `npx supabase test db` → `Files=2, Tests=47 … Result: PASS`. |
| Parser and sorting tests | done | `src/lib/statement.test.ts`, Node's built-in runner with type stripping (Node 22.23, no new dependency); `npm test` → 12 tests, 12 pass. Added to CI's `app` job. |
| `CLAUDE.md` | done | Write functions and the two never-imported kinds under Product rules; `/financas/novo`, `/financas/importar`, `statement.ts` in Layout; `npm test`. 73 lines. |
| `DECISIONS.md` | done | One line corrected, eight added. |

## Deviations

- `finance.ts` no longer imports `server-only`: the preview's ticked sum is computed in the browser and the product rule says money is written by `formatMoney` in that file. It holds no secret; every read goes through the caller's client.
- `tsconfig.json` gains `allowImportingTsExtensions` (with the existing `noEmit`), so the test imports `./statement.ts` the way Node's type stripping needs.
- `package.json` gains `"test": "node --test src/lib/*.test.ts"`, and CI's `app` job runs it (still two jobs).
- The parser also refuses a `payment_method` other than `credit_card`, an `action` other than `import`/`skip`, a card that is not four digits, an instalment number above its total or a total above 48. An instalment "1 de 1" is read as a single purchase. An amount of 0.00 is "ignored", since the four rules do not place it.
- The apply's month link points to the month of the latest purchase date among the imported rows.
- The tool result carries `saved_line`, built in code, and the prompt asks for "Lancei: " plus that line, so the one-line confirmation never depends on the model assembling figures.
- `undo_last` and the chips remove a plan through `delete_installment_plan`, which also deletes instalments dated in the past.
- Weight: about 2,050 lines with the given 227-line migration, about 1,820 without it, above the 1,100–1,700 estimate and under 2,300 (see Weight). The import page alone is about 630 lines (preview with four groups, client state for ticks and categories, re-validation on the server).

## Verified, and where

- On the agent's machine, against a local Supabase stack (CLI, the five migrations applied), invented data (one fictitious member, nine invented categories, a few invented transactions and two recurring costs), an invented statement file outside the repository (9 rows: a duplicate, three new purchases one with a quoted comma, an instalment 1 of 3, an instalment 3 of 5 already on record at 0.30 difference, an instalment 4 of 10 not on record, a credit, a skipped fee, a purchase whose category is not in the table), a scripted OpenAI mock (`OPENAI_BASE_URL`, scratch only), `next build` + `next start`, Chromium through Playwright:
  - `npm run lint`, `npm run typecheck`, `npm test` (12/12), `npm run build`: exit 0. Routes add `ƒ /financas/importar` and `ƒ /financas/novo`.
  - `npx supabase test db`: 47/47 (20 from Phase 3A, 27 new): one row with description trimmed and source kept; 100.00 in 3 by total from 31 January → 31 Jan, 28 Feb, 31 Mar, 33.34 + 33.33 + 33.33, sum 100.00, one plan of size 3, the bank on each; 6 × 25.00 from 29 February 2024; refusals (zero, negative, category of the other kind, instalments on PIX, an income in instalments, 49 instalments, empty description); `delete_installment_plan` returns 6 and leaves nothing; `statement_import_check` new / duplicate / instalment found at 0.00 and at exactly 1.00 / missing at 1.01 and with nothing there / PIX not a card match / a purchase needs the exact amount; `statement_import_apply` with a single row and a 4-instalment purchase reaching 2027, all `file`, `credit_card` and the bank, plan tied to the import, card and text kept, empty card null; an apply failing on its second row leaves no transaction and no import; deleting the import deletes its rows and plan; a signed-in non-member sees no transaction, `add_transaction` refused, cannot insert an import (42501).
  - Signed out: `GET /financas/importar` → 307 to `/login`; `POST /api/whatsapp/inbound` and `/reminders` without the header → 401.
  - Import page: a file whose bank changes on line 4 → "Arquivo recusado. Linha 4: o banco muda de …". The good file → Para lançar (4), Parece já lançado (1, with the matched row), the found instalment as a quiet line, the missing one with its warning and box, Ignorados (2); "4 linhas marcadas · R$ 575,37"; "Importar" disabled with "Escolha a categoria de 1 linha marcada" until the unmatched row got one. Import → "6 lançamentos gravados" (three single rows plus three instalments to January 2027). The same file again → the "já foi importada antes" warning, Para lançar (0), Parece já lançado (5). "Desfazer importação" → "Toque de novo: apaga 6 lançamentos" → the list empty, and the table back to its six seed rows. Import again with "Lançar a compra inteira" ticked → 16 rows: the 10-instalment purchase from its August date to May 2027, its plan tied to the import.
  - Tampered apply (request body changed in flight): a negative amount, an income category id, 49 instalments → each "Os dados da prévia não conferem"; nothing written.
  - Finanças: an imported row's edit form shows "Na fatura: …" and the import; its bank changed to Itaú and saved. "Já comprometido": January 2027 R$ 319,00 (three plans), then R$ 99,00 to May 2027. Recorrências: the switch turned a cost off and on; "Lançar" opened the form with name, category (Casa) and method (Boleto/Débito). Novo lançamento: 100,00 on the card in 3 by total → 33.34, 33.33, 33.33 on 21 Dec, 21 Jan, 21 Feb, source `app`; a bad amount → the message, with the description kept; an income with "De quem" saved. "Apagar parcelamento" → "Toque de novo: apaga 3 parcelas" → gone.
  - WhatsApp route (door secret, Evolution payload, mock model): "Gastei 50 no mercado." → the payment-method question; "pix" → "Lancei: mercado, R$ 50,00, Alimentação, PIX, hoje." (category sent as "alimentacao"); "Desfazer" → removed; a voice note (mock transcription "Paguei 120 de luz no boleto hoje.") → "Lancei: luz, R$ 120,00, Casa, Boleto/Débito, hoje."; "Desfazer" → removed; card then "era no pix" → undo and a new PIX row in one turn; a category "Pets" → the tool's error with the list, nothing saved, then the purchase and an entry saved from the same message; instalments on PIX → refused; "Quanto gastei em dezembro de 2026?" → the figure with the partial note; a document → the new one-line answer. Rows on WhatsApp carry `source = whatsapp`.
  - App conversation (Chromium, composer): "Comprei um tênis de 600 em 6 vezes no cartão." → "Lancei: tênis, R$ 600,00 em 6 vezes de R$ 100,00, até maio de 2027, Compras, Cartão, hoje." and the chip "Parcelado: tênis · 6× R$ 100,00 · até maio de 2027"; "Desfazer" on the chip → "Parcelamento desfeito.", 0 rows and 0 plans left.
  - The model received twelve tools on every call; the `add_transaction` description listed the categories and the eight habit lines.
- In CI: on #455 head `fa7c444`, `app` success (lint, typecheck, `npm test`, build) and `casa` success; squash-merged as `1e3291e`.
- On production (2026-12-21, about 05:50 UTC):
  - Through the Vercel connector: deployment `dpl_E45Y4WMtDZ9RBfGHchXG9kYQLbq4`, target production, commit `1e3291e`, state `READY`, aliased to `mybrain.maracatutech.com.br`.
  - `https://mybrain.maracatutech.com.br/financas/importar` signed out: sent to the login page (200, `x-matched-path` `/login`, title "Entrar · My Brain").
  - `GET /api/whatsapp/inbound` and `/api/whatsapp/reminders` through the connector: 405, empty body, `x-matched-path` the route itself.
  - `curl -X POST` without `x-brain-secret` from this session (the domain was added to the session's allowed hosts on the owner's approval): `/api/whatsapp/inbound` → 401, 0 bytes; `/api/whatsapp/reminders` → 401, 0 bytes.
  - Nothing was imported, saved or signed in to on production.

## Not verified

- The real model's behaviour with `add_transaction`: whether it asks for the method instead of guessing, picks categories by the habits, passes `amount_is_total` correctly, repeats `saved_line`, and does an undo plus a new save on a correction. The mock scripts the tool calls; only the acceptance script shows this.
- A real statement file from the owner's tool. The parser was tested against invented files written to the documented format only.
- Real voice transcription (mocked locally).
- Anything against the hosted data. No query of any kind was run on the hosted project.

## Hosted database

Nothing applied. No query of any kind was run on the hosted project. Migration `20261221052416` was applied there by the coordinator before this phase; the repository now holds the same SQL.

## Weight

- This phase: `src/` about +1,525 / −30 (new: `statement.ts` 216, `financas/importar/` 626, `financas/novo/` 188; changed: `tools.ts` +160, `financas/page.tsx` +100, `financas/actions.ts` +88, `finance.ts` +75, `conversation.tsx` +55, others +45); tests 271 (`statement.test.ts` 114, `entry_import_test.sql` 157); the 227-line migration from the appendix; `CLAUDE.md`, `DECISIONS.md`, CI, config about +20. About 2,050 lines in all, about 1,820 without the given migration.
- Dependencies in `package.json`: 15 (7 + 8); none added.
- Test files: 3 (`supabase/tests/finance_test.sql`, `supabase/tests/entry_import_test.sql`, `src/lib/statement.test.ts`).
- Files in `supabase/migrations`: 5.
- CI jobs: 2 (`app` now also runs `npm test`).

## Anything built that the prompt did not ask for

- `npm test` in CI.
- `saved_line` in the tool result.
- The file name shown under each import and in the edit form.
- An income's "De quem" field on the form.

## Questions for the coordinator

- None blocking.

## Follow-ups for the owner

- Acceptance script:
  1. Finanças, "Importar fatura", choose a statement file. Expect: the preview with what will be launched, what looks already launched, the earlier instalments and the ignored rows; nothing saved yet.
  2. Confirm. Expect: the number of transactions written, and the rows in their months, marked Cartão with the bank.
  3. A purchase that was instalment 1 of N in the file. Expect: it is in Parcelamentos with N instalments and the right last month.
  4. Choose the same file again. Expect: the warning that it was imported before, and every purchase under "Parece já lançado".
  5. "Desfazer importação". Expect: its transactions and plans are gone, and the month's total is back to what it was.
  6. Import it again, ticking "Lançar a compra inteira" on one earlier instalment that is not in the records. Expect: the whole purchase in Parcelamentos, from its date.
  7. On WhatsApp, a voice note: "Paguei 120 de luz no boleto hoje." Expect: one line with description, amount, category, Boleto/Débito and the date; the row on the page.
  8. "Desfazer". Expect: the row is gone.
  9. "Gastei 50 no mercado." Expect: one question about the payment method; after "pix", the saved line.
  10. In the app's conversation: "Comprei um tênis de 600 em 6 vezes no cartão." Expect: six instalments, the amount of each, the month of the last one; "Desfazer" under the reply removes all six.
  11. "Novo lançamento" with a card purchase in 3 instalments by total. Expect: three rows, the cents on the first.
  12. Recorrências, "Lançar" on one cost. Expect: the form prefilled.
  13. Parcelamentos, "Apagar parcelamento" on the test purchase of step 11. Expect: its three rows gone.
  14. "Quanto gastei em dezembro de 2026?" on WhatsApp. Expect: the page's figure, with the note that the records are partial.
