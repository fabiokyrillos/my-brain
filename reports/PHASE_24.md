# Phase 24 report

## Header

- Phase: 24 — The year in figures
- Version: 3.7.0 (média)
- Date: 2026-12-24 (UTC)
- Pull requests: #565 the version, `vercel.json`, the migration with its tests, the two parts of "Retrospectiva" with the totals and "Os meses"; #566 the five lists and what they open; the third one, with this file, the conversation
- Commits on `main` after the merges: #565 `1f01105`, #566 `570a161`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. "Momentos" and "Em números" under the year, the part in the address with the year | done | `YearChoice` in `src/app/nos/year.tsx`; `readYearPart`, `yearHref` in `src/lib/year-review.ts` |
| 1. The years offered: a moment or a transaction, and the current one | done | `offeredYears`, `yearsOf` |
| 2. The two tiles, the sentence of the year before, "Os meses" | done | `src/app/nos/year-figures.tsx`; the words, `wordsOf` |
| 2. "Para onde foi", "Onde vocês mais compraram", "As maiores compras", "De quem veio", "As viagens" | done | the same; what each row opens, `wayOf`, `tripsOf` |
| 2. The foot, the year with nothing, a block with no row left out, two columns on a computer | done | `untilWords`, `nothingWords`, `blocksOf`; `Columns` |
| 3. The tool `year_review`, its line in the prompt, the link to "Em números" of the year | done | `src/lib/ai/tools.ts`, `prompt.ts`, `agent.ts`; `src/lib/conversation.ts`; `yearOf` |
| 4. Vercel builds only `main` | done | `vercel.json`, `git.deploymentEnabled`; what was seen, below |
| The migration, as given, with pgTAP tests in a file of their own | done | `20261224142116_phase24_year_review.sql`, `supabase/tests/year_review_test.sql` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 279 unit tests, 12 of them new; 837 pgTAP tests in 21 files, 40 of them new |

## Vercel

| When | What was seen |
| --- | --- |
| First push of the branch, `f1ea4ad`, with the rule | More than two minutes later: no status, no deployment of that commit in GitHub or in Vercel's own list. The rule was right the first time |
| Merge of #565, `1f01105` | Status "Vercel": success, "Deployment has completed" |
| Push of the second part, `b2a1424` | No status |
| Merge of #566, `570a161` | Status "Vercel": success, "Deployment has completed" |
| Push and merge of the third one | After this file was written: told to the owner in the conversation, as one more merge only to write it here would be one more deployment |

GitHub asked for no Vercel check to merge. No deployment was rate limited. No setting of Vercel or of GitHub was changed.

## The fault to guard against

Production build against the local Supabase: two invented members and a third account that is not one, invented transactions, trips and moments, Chromium. Ten rounds, each with years of its own, half at 390 px and half at 1280 px. What is right is worked out by the check from the raw rows, with nothing of the app nor of `year_review()`. "As before" is beside a build of the commit before the phase, on the same database. The model that talks is scripted; its tools are the real ones.

| What was done | Result |
| --- | --- |
| 1. A year with expenses and incomes every month, purchases in instalments that end in the next year, six payers, seven trips (two without purchases, one begun the year before), transactions still to come: the two tiles and their counts, the sentence of the year before, "Os meses", the five of each list in order, the instalments and first day of each purchase, the count and amount of "As viagens" and of each trip. The same for five other years of each round | 10/10 |
| 2. Ties (categories of one total, descriptions bought as often, payers, purchases): the same page at every load | 10/10 |
| 3. Descriptions that differ by capitals and spaces: one row, with the spelling used most | 10/10 |
| 4. The current year with something in every month: December, the lightest, is not "Mês mais leve" (five rounds). With one month so far: no "Mês mais leve" (the other five) | 10/10 |
| 5. A past year: counted to its end, no sentence of today. A year with a moment and no transaction: "Nenhum lançamento em …". A year with transactions and no moment: offered, and its "Momentos" is that of an empty year | 10/10 |
| 6. Every row pressed, 305 in all: a month, a day, a category and a payer open exactly the transactions of the row, with its count and its amount; a description and a purchase have theirs among those shown, instalments to come too; a trip opens its "Custos" with the same amount; "Voltar" returns to "Em números" of the same year | 10/10 |
| 7. "Momentos" beside the app of before, four years in each round: the same page, to the letter, but for the two lines of choice above it; "Rever o ano", the jar and the form open with the same words | 10/10 |
| 8. A year in letters, far away, too long or none, an unknown part: the current year or "Momentos", no error in the browser or from the server | 10/10 |
| 9. The member who launched nothing sees the same figures; the account that is not a member sees none, by the address and by the conversation | 10/10 |
| 10. The conversation, with a year and with none: the figures given to the model are those worked out apart; its link opens "Em números" of that year. A year with nothing says so; one not begun is refused; the link of a month is as before; two years give none. WhatsApp (once): the figures, no link | 10/10 |
| 11. The keyboard alone, at 1280 and 390 px: the year and the part changed, the focus staying there; every row reached in the order of the page, one of each block opened; every block and list has its name | 2/2 widths |
| 12. 320, 390 and 1280 px, and 320 and 390 px with text at 200%, amounts of nine figures, a description and a trip of 60 characters in one word, a payer of 40 | nothing cut, over another or out of its card, no amount in two lines; measured once for each size, as it does not vary |

What the size check asked for: with text at 200% in 320 px, the arrow after a long amount and the amount beside "As viagens" passed the edge of their block; corrected and measured again. "Momentos" was out of sight in its line of choice at that size, and the two parts now stand one under the other there.

Checks that failed for a reason of their own, corrected and run again for all ten rounds: the reader of "Lançamentos" counted what a closed fold holds, and did not expect the "+" and the payer of an income, the year of a date in a period of two years, nor the mark "por vir".

## Deviations

- **Three pull requests became two and a last one with all the rest.** The owner asked, during the phase, for a single one merged once, because of the daily limit of deployments. #565 and #566 were already merged, so what was left went into one.
- **A total with no transaction has no tile**, as in "Lançamentos" since 3.2.0: a year with only expenses shows only "Gasto no ano".
- **What comes in is written with "+"**, as in the rest of Finanças, in its colour.
- **A purchase opens from its first day to that of its last instalment.** The function does not give that day; it is read from `installment_overview`. What is still to come stands in the fold that "Lançamentos" has for it, "Ver os N lançamentos por vir".
- **The trip of a row is found by its name, its first day, its cost and its purchases**, as the function gives no id.
- **The focus stays on the segment pressed**, as it already did on tabs. It holds for every `Segments` of the app.
- **A long amount is smaller with large text** (`amountSize`): the size check asked for it. In `AmountRow` it holds for the other pages too, for amounts of more than 13 characters; nothing changes for shorter ones.
- **The conversation refuses a year not begun, or a far one**, where the page shows the current one: an answer about another year than the one asked for would mislead.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, green on #565 and #566 before their merges.
- On Vercel: read only, the statuses and the list of deployments.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data. That the migration is on the hosted project is what the phase says; it was not looked at.
- The real model: it was scripted, so what is checked is the tool and what is done with its answer, not whether the model chooses it for a question.
- Photos: the local stack ran without Storage. Neither part of "Retrospectiva" has any.
- A real phone, Safari, Firefox, a screen reader: names and order were read from the page in Chromium.
- "Today" is the day of the check, 24 December: the current year was tried with transactions in every month and in one month only, not on another date.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 31,300 (30,800 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 47 (21 SQL, 26 TypeScript); one of each is new.
- Files in `supabase/migrations`: 24, one of them new.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, but for what "Deviations" says.

## Questions for the coordinator

- Is one pull request for each phase, merged once at the end, the rule from now on? The owner asked for it for this phase; the prompts of the last ones ask for three.

## Follow-ups for the owner

The acceptance script:

1. "Nós", "Retrospectiva", "Em números": the year in figures.
2. Press "Mês mais caro": "Lançamentos" opens on that month; "Voltar" returns.
3. Press a trip: its "Custos".
4. Change the year.
5. Ask the conversation for the summary of the year.
