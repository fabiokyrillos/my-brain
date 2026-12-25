# Phase 34 report

## Header

- Phase: 34 — what leaves the account
- Version: 3.17.0 (média)
- Date: 2026-12-25
- Pull requests: one, with this file in it: "Phase 34: o que sai da conta (3.17.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 32.1

- Phase 32.1 was merged as one pull request, #579, commit `edb3126` of `main`, and production was built from it, in one deployment. Its migration on the hosted project is the one of its appendix: the coordinator compared them.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 0. What was left from phase 32.1 | done | the section above |
| The SQL of the appendix, as given | done | `supabase/migrations/20261225141117_phase34_account_month.sql`, compared byte by byte with the appendix |
| 1. The block on "Mês" | done | `src/lib/account.ts` (its words), `src/app/financas/account.tsx`, `page.tsx`, `loading.tsx` |
| 2. The conversation and WhatsApp | done | the tool `account_month` in `src/lib/ai/tools.ts`, and `prompt.ts` |
| pgTAP | done | `supabase/tests/account_month_test.sql`, 84 tests |
| Unit tests | done | `src/lib/account.test.ts`, 7 tests |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` | done | in the four; `CLAUDE.md` still has 79 lines |
| Lint, types, `npm test`, build, pgTAP | done | clean; 402 unit tests (395 before); 1,443 pgTAP tests in 29 files, on a database made from the whole chain |
| No other SQL, no dependency | done | one file in `supabase/migrations/`; `package.json` changed only in its version |

## How the pgTAP file does not depend on the day it runs

- The past is in 2001, what is ahead in 2091 and 2092, the current month by `finance_today()`, and the averages of the costs in the months just before today.
- **Seen:** the file as it is, run at 630 moments with the clock of the whole local database moved (`now()` itself, on that database only): 305 days, which have the 31 days of the month and the 7 of the week, a leap February and turns of the year; one hour of each day, and six hours of those at the edges of a month, on both sides of midnight in Recife and in UTC. All 84 passed at each of the 630.

## How the assistant tells the two questions apart

- The description of the tool says that it is what is paid and not what was bought, and names `finance_totals` for the other. The prompt has the pairs: "quanto gastei em <mês>?" is what was bought; "quanto sai da conta", "quanto vou pagar de fatura mês que vem?" and "quanto sobrou na conta" are what is paid; one is never answered with the figures of the other, nor the two put together. "Quanto sobrou", without the account, is still the balance of `finance_totals`.
- **What was tried:** with a scripted model, that each question, once the tool is chosen, is answered with the right figures and no other, in the app and through the door. **That the real model chooses the right tool was not seen**: there is no OpenAI key on the agent's machine, so no real model call was made in this phase. Step 4 of the acceptance script is the first one; "quanto gastei em dezembro?" is worth asking beside it.

## The fault to guard against

Production build against the local database, two invented members and an account that is not one; ten rounds, each with its own rows and its own day, from 2027 to 2032 (31 January, 29 February, 1 March, 30 April, 28 February and others; from 00:20 to 23:40), with the clocks of the database, of the server and of the browser moved to it. What was expected was worked out from the rows by the check's own SQL and its own words, with none of the app's code and not with `account_month`; the whole text of the block was compared line by line, in order.

| What was done, or seen | Result |
| --- | --- |
| Past month with all its statements: title, figure, rows in order, cards, "venceu", methods, foot | 10/10 |
| Each row of what was paid with no card opens "Lançamentos" with the same total and the same number of transactions (a past and the current month); no other row opens anything | 10/10 |
| Past month with a bank that lacks one and one that lacks all, and with two that lack all, also when the nearest month with any is three months away: the notice, "(1 de 2)", the way to "Importar fatura" | 10/10 |
| Past month with no statement at all: its sentence | 10/10 |
| A statement with no total: its words, the line under the rows, not in the figure | 10/10 |
| Current month with one of two: certain, forecast, the two-figure sentence, the lighter rows, "Sobra do que já é certo" | 10/10 |
| Then the others imported: the forecast of the bank leaves, the figure is the real one | 10/10 |
| Months to come (three): title, mark, three headings, a cost already launched not counted twice, no foot | 10/10 |
| The day of the closing and the day after it: 1,000 more on the first moves only the month it is due, on the second only the month after. A closing on day 31 was met in months of 28, 29 and 30 days | 10/10 |
| A purchase by hand with no bank: "Outras compras no cartão" while a statement is to come, in no figure once all came | 10/10 |
| Every figure of the block is one of the function's answer, letter by letter | 10/10 |
| "Gasto no mês", "Recebido", "Diferença" and all the rest of the page: the same, line by line, as in the build of 3.16.1 | 10/10 |
| The three questions, in the app and through the WhatsApp door: the figures of the function and no other; and all that the tool gives, against the rows | 10/10 |
| "Quanto gastei em …?": what was bought, which is another figure | 10/10 |
| Anon and the account that is not a member: no block, no answer, the function refuses; `account_month` is asked only with the publishable key and a member's session | 10/10 |
| The read refused, in a past, the current and a month to come: the title, the words, the rest of the page as in 3.16.1 | 10/10 |
| The read held for 0.9 s: the page waits in its own way, the head and the tabs do not move, and nothing moves once it came | 10/10 |
| Keyboard alone: each row that opens something is reached, named by its method, and Enter opens the list (tried on the first); "Importar fatura" is reached | 10/10 |
| Screen reader (the accessibility tree): "Previsto" is read right after the title, or after "Ainda previsto"; the notice is read as text | 10/10 |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%, in eight states and in the failure: nothing cut, over another or out of its card, with figures of ten digits before the comma in a past and in the current month | 10/10 |
| No row changes by opening the page; asking writes only the conversation, with no reminder and no proposal | 10/10 |
| Control: the function broken on purpose in four places (the day of the closing, a statement due on the 1st, the three months, today) | seen each time |

What the checks found in the app, all with text at 200% on a narrow phone, and corrected: "Importar fatura" in the notice, "sem o total da fatura", and the longer amount of the two-figure sentence passed the edge.

What they found in the checks: three of the four breaks of the control went unseen at first, because no row stood on those edges; rows were added and the ten rounds of everything were run again on the final build. The table has those.

## Deviations

- **The title has the year when the month is of another year**, by the rule of the prompt: in step 2 of the acceptance script, seen in December 2026, it is "Previsto para sair em janeiro de 2027".
- **`Notice`, a shared component, changed**: its action may take two lines, and its sides stop growing with the text at 5% of the window. At the normal size of text, from 320 px on, it is as it was.
- **When the read fails for a month to come there is no mark** beside the title: there is no forecast to mark.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- The answers of the real model, as said above.
- The block on a real phone, and with a real screen reader.
- The figures against the owner's statements: no row of the owner's was read.
- That the function on the hosted project is the one of the appendix: the prompt says that the owner applied it, and it was not looked at.

## Hosted database

Nothing applied, and nothing called. The SQL of the appendix was applied by the owner before the phase began, on 2026-12-25.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 37,210 (36,790 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 66 (29 SQL, 37 TypeScript; 64 before).
- Files in `supabase/migrations`: 33 (32 before).
- CI jobs: 1.

## Anything built that the prompt did not ask for

- An answer made of `account_month` has the chip that leads to its month in "Mês", as every answer of one whole month has.

## Questions for the coordinator

1. **A card that was given up.** For a month that is not over, the function looks back to a bank's last statement without limit. A bank whose card was cancelled keeps "lacking" its statement for ever, so "Outras compras no cartão" and "Custos de todo mês no cartão" stay in the forecast even when every card in use has its statement. Should it stop after some months?
2. **The invoices of a month to come have no figure together.** The function gives each bank, the other purchases and the costs on a card one by one, so to "quanto vou pagar de fatura mês que vem?" the assistant says them one by one and never a sum. If one figure is wanted, it has to come from the function.
3. **The closing day is that of the latest statement.** A card that closes on day 31, whose latest statement closed on 28 February or on 30 April, is taken as one that closes on day 28 or 30 until the next statement comes: a purchase in the days between is foreseen one month late.

## Follow-ups for the owner

The acceptance script:

1. Finanças, "Mês", dezembro: "Sai da conta em dezembro" with the statements and what was paid with no card; compare each statement with its PDF.
2. Go to janeiro: "Previsto para sair em janeiro de 2027", with the mark.
3. Go back to a month of the first half of the year: the notice of the statement that is missing.
4. In the conversation: "quanto sai da conta em janeiro?". Beside it, "quanto gastei em dezembro?" should still say what was bought.
