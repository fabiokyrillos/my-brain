# Phase 25 report

## Header

- Phase: 25 — A limit for a category, and the costs that changed their price
- Version: 3.8.0 (média)
- Date: 2026-12-24 (UTC)
- Pull requests: one, with this file in it: "Phase 25: a limit for a category, and the costs that changed their price (3.8.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation, for phase 26 to write down. Of phase 24, its report could not say the last one: #567, `c1a54e2`, status "Vercel": success, "Deployment has completed"

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The SQL, as given, with pgTAP tests in a file of its own | done | `20261224154205_phase25_limits_changes.sql`, compared by a program with the text of the prompt: the same, character for character; `supabase/tests/limits_changes_test.sql` |
| 1. "Tetos do mês" above "Por categoria": the rows, the bar, the line under it, the three kinds of month, what a row opens | done | `src/app/financas/limits.tsx`; the words, `limitWords` in `src/lib/limits.ts`; `AmountRow` with `of` and `bar`, `Used` |
| 1. "Definir" and the dialog "Tetos por categoria"; the block with no limit | done | `limit-fields.tsx`, `saveLimits` in `actions.ts`, `changedLimits`; `none` of `Block` |
| 2. "Todo mês": the line of the head, the last line of a row, the order, the dialog | done | `src/app/financas/futuro/recurring.tsx`; `priceWords`, `differenceWords`, `changedCount`, `changedFirst` in `src/lib/recurring.ts` |
| 3. The tools `limits_overview` and `recurring_changes`, their lines in the prompt, the two links | done | `src/lib/ai/tools.ts`, `prompt.ts`, `agent.ts`; `src/lib/conversation.ts` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines), with the rule of one pull request for a phase | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 291 unit tests, 12 of them new; 907 pgTAP tests in 22 files, 70 of them new |

## The fault to guard against

Production build against the local Supabase: two invented members and a third account that is not one, invented categories, transactions and recurring costs, Chromium. Ten rounds, each with amounts of its own, half at 390 px and half at 1280 px. What is right is worked out by the check, in cents, from the raw rows, with nothing of the app nor of the two functions. "As before" is beside a build of the commit before the phase, on the same database. The model that talks is scripted; its tools are the real ones.

| What was done | Result |
| --- | --- |
| 1. Five limits (not reached; reached to the cent; passed, by one cent in three rounds; taken past by an instalment still to come; nothing spent): the amounts, the sentence, the order; the bar of the passed ones full and in the colour of the warning, with the icon, and that of the others as long as it should be | 10/10 |
| 2. The same limits in November and in January | 10/10 |
| 3. "Definir": one set, one changed, one emptied, three at once, nine figures; zero, a negative amount, letters and three other texts that are no amount refused in the field with the app's words, and a negative one by the action too; every other limit and every other row the same before and after; two presses, one request | 10/10 |
| 4. Untouched, "Cancelar" and Escape close it; with a field changed both ask; "Continuar editando" keeps what was typed, "Descartar" saves nothing | 10/10 |
| 5. The limit of one member seen and changed by the other. With the dialog open for both at once, each saving a category of its own, both stay | 10/10 |
| 6. A category made inactive: its row stays, with the same figures. One deleted: no row, no error. One deleted while the dialog was open: "Uma dessas categorias não existe mais, e nenhum teto foi salvo. Abra de novo." | 10/10 |
| 7. Every row of the three months pressed, 150 in all: "Lançamentos" has exactly the transactions of that category and month, and they add up to `spent` and `to_come` | 10/10 |
| 8. Recurring costs, one of each kind asked for, with capitals and spaces in the descriptions: the two that changed are marked and first, the head counts two, the others carry nothing and stand in the order of before; the dialog of every one | 10/10 |
| 9. Refunds with the description of four of them: the same marks | 10/10 |
| 10. "Todo mês" with no change, beside the app of before: the same HTML, and the same words in the whole page | 10/10 |
| 11. The conversation: what is left of a limit, which were passed in November, which costs went up. The figures are those worked out apart; the links open "Mês" of that month and "Futuro" | 10/10 |
| 12. The account that is not a member: no block, no dialog; the request of a member's save sent again by it: "Não consegui salvar os tetos.", nothing saved; by the API, nothing read, saved or deleted | 10/10 |
| 13. The keyboard alone: "Definir", three fields, "Salvar", the focus back on "Definir"; every row of the limits, and the marked ones of "Todo mês"; "Passou" and "subiu" are words in what a screen reader is given | 10/10 |
| 14. 320, 390 and 1280 px, and 320 and 390 px with text at 200%, categories of 40 characters (words, and one word), amounts of nine figures, a cost of 60 in one word: the block in three months, the dialog at three places of its scroll, "Todo mês", the dialog of a cost | 10/10: nothing cut, over another or out of its card, no amount in two lines |

An inactive category that has a limit: its row stays in "Tetos do mês", and the dialog has it as "… (inativa)", so that its limit can be taken away. Once it is, the category is in neither.

What the size check asked for, all with text at 200% in 320 px: the difference in the dialog of a cost had an amount in two lines; the sentence under a limit, "Já lançado: R$ …" and the arrow after an amount of nine figures in "Todo mês" passed the edge of the text. Corrected, and measured again in all ten rounds. The measure was proved against four faults planted on purpose.

Checks that failed for a reason of their own, corrected and run again for all ten rounds: the page was read before it was whole; what is to come in "Lançamentos" is in a fold, which the reader did not open; and the rows were read in the moment between the dialog closing and the new figures coming, 7 to 47 ms, which every save of the app has (0 to 29 ms for a recurring cost, in the build of before).

With no limit at all (apart, once at three sizes): "Nenhum teto definido." and "Definir" in one line; "Por categoria" is 100 px lower than before the phase, the height of that line in its block.

## Deviations

- **An inactive category that has a limit is in the dialog too.** The prompt asks for the active ones; its limit could not be taken away otherwise.
- **The dialog saves only the fields that say another amount than when it was opened**, so that what the other member saved meanwhile stays.
- **A row opens "Lançamentos" with what is to come where that page has it**: in the current month, in "Ver os N lançamentos por vir".
- **A limit reached to the cent says "Faltam R$ 0,00"**, as the function does not count it as passed.
- **An answer about prices links to "Futuro" only when it read no month or year too**; otherwise the link is theirs, as before.
- **The line of a changed price takes the whole width of its row**, under the amount too.
- **With no limit, the title "Tetos do mês" is only for a screen reader**, so that the block is one line.
- **In "Todo mês" an amount of more than 13 characters is smaller with large text**, by the rule the lists with bars already had. Nothing changes for shorter ones.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data. That the SQL is on the hosted project is what the phase says; it was not looked at.
- The real model: it was scripted, so what is checked is the tool and what is done with its answer, not whether the model chooses it for a question.
- A real phone, Safari, Firefox, a screen reader: names and order were read from the page in Chromium.
- "Today" is the day of the check, 24 December, in the browser checks; the pgTAP tests have a day of their own in May 2031.
- Whether production was built: known only after the merge.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 31,700 (31,300 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 49 (22 SQL, 27 TypeScript); one of each is new.
- Files in `supabase/migrations`: 25, one of them new.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says.

## Questions for the coordinator

None.

## Follow-ups for the owner

The acceptance script:

1. "Finanças", "Mês", "Definir": give a limit to two categories, "Salvar".
2. The block shows each one with what was spent and what is left. Press one: its transactions of the month.
3. Go to another month and back.
4. "Futuro", "Todo mês": the costs that changed their price come first, with from what to what.
5. Ask the conversation how much is left of a limit.
