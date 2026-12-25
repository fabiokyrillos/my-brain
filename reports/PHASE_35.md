# Phase 35 report

## Header

- Phase: 35 — the faults, and the specification of the redesign in the repository
- Version: 3.17.2 (pequena)
- Date: 2026-12-25
- Pull requests: one, with this file in it: "Phase 35: leituras que falham, e a especificação do redesenho (3.17.2)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 34.1

- Phase 34.1 was merged as one pull request, #581, commit `350c93a` of `main`, and production was built from it in one deployment, with no runtime error since (as the coordinator says; the agent did not look at production). Its migration on the hosted project is the one of its appendix: the coordinator compared them.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The specification in the repository | done | `docs/REDESIGN.md`, the same bytes as `REDESIGN_SPEC.md`; pointer in the "References" line of `CLAUDE.md`, which keeps 79 lines |
| C54 a failed read of the conversations takes no page down | done | `src/app/layout.tsx`, `src/components/shell.tsx`, `src/components/talk-panel.tsx`; the panel says "Não consegui carregar a conversa. Tente de novo." with "Tentar de novo" |
| C57 a read that fails is not "nothing" | done | the three named (`importar/page.tsx`, `mais/subcategorias`, `readCompleteUntil` in `src/lib/finance.ts`), and the others of the list below |
| C44 "Análise" compares the months that exist in both years | done | `sharedMonths` and `monthsSpan` in `src/lib/finance.ts`, with unit tests |
| C55 failure texts, tabs, 404, wrong file, titles of the waiting screens | done | `src/components/page-failed.tsx`, an `error.tsx` for each route, `src/app/not-found.tsx`, `src/app/heads.tsx`, messages of `src/lib/statement.ts` with tests |
| C40, the defect: "Mês a mês" and back keeps the period of the list | done | `listHref` in `src/lib/money-views.ts`, `chosen` in `src/app/financas/filters.ts`, with unit tests |
| Version, changelog, `DECISIONS.md` | done | in the three |
| Lint, types, `npm test`, build, pgTAP | done | clean; 407 unit tests (404 before); 1,471 pgTAP tests in 29 files, on a database made from the whole chain |
| No SQL, no dependency | done | nothing under `supabase/` changed; `package.json` changed only in its version |

## C57: every other read that hid its failure

Corrected: the page now fails with its own sentence, or the block says what it could not read.

| Where | What it said when the read failed |
| --- | --- |
| "Importar fatura" (page, preview and result) | "Nenhuma fatura importada ainda"; the preview could not tell a repeated invoice; the count of the result |
| "Subcategorias", and every form with a category | "Nenhuma categoria tem subcategorias ainda", an empty list |
| "Registros completos" (Mês, Lançamentos, Mês a mês, Análise, Conta e mais) | a date fixed in the code stood in, and comparisons were decided with it |
| The member's own session | "not a member": the page of who has no household |
| "Conta e mais": the reminder of the export and the count of "Para arrumar" | as if there were none |
| "Registros": people, members, the search, a record's reminders and its purchase | as if it had none |
| "Lugares", the cover of a city, a tip, a stop | without them, or "não existe mais" |
| The cards of an answer in the conversation (record, launch, house, trips, places, tips, board) | "desfeito", of something that is there |
| Presses: editing a launch or a record, a photo added to a tip, a cover, a mark | "… não existe mais", or "Escolha a categoria." |
| Presses: deleting a photo of a visit or of a tip | said deleted, with the photo still there |
| Deleting a city | the row went and the files of its cover stayed behind |

Found and left as they are:

| Where | What happens |
| --- | --- |
| Links to the pictures (`src/lib/photos.ts`, `src/lib/tip-photos.ts`) | the stand-in is drawn in the place of the picture, as for a file that is missing; the text beside it stays |
| "A última fatura importada vence em…", the help of "Registros completos" (`lastInvoice`) | the help is not shown |
| "Desfazer" of the house, of places and of a reminder, and the change of who does a chore | answers "Não consegui…", which is true when the read before it failed; in `completeReminder` the reminder may have been completed |
| `PATCH` and `DELETE` of a conversation, when only the read after the write fails | the title is shown as typed; the deletion says that an answer is on its way |
| The assistant's tools and the WhatsApp door | not touched: out of the limits of this loop |

## The fault to guard against

PLACEHOLDER_CHECKS

## The pictures

PLACEHOLDER_PICTURES

## Deviations

- **"Onde mudou" of "Análise" may show nothing.** `finance_totals` adds up a range. When the months compared are not in a row (August, October and November), a total by category of those months alone would need arithmetic in the page. The block says "Os meses comparados não são seguidos, e ainda não sei somar as categorias só deles." The totals of the two years, which come month by month, are shown.
- **A fourth line in the changelog**, for "Mês a mês" and "Lista", which the owner will notice.
- **A few titles that changed place while a page was coming** ("Importar fatura", "Lançar" and "Lembretes" had no way back on the waiting screen) were corrected with the titles.
- **The pictures were made by the steps of `run.mjs` one by one**, in its order: after the database is made again the sign-in service takes some seconds, and the first call of the tools met a 502. Nothing in the tools was changed.

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, and a real slow or failing network: the failures were made at a proxy between the app and the local database.
- What the assistant says when a read of its tools fails: not in this phase.

## Hosted database

Nothing applied, and nothing called.

## Weight

PLACEHOLDER_WEIGHT

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. **Totals by category over a set of months.** "Onde mudou" needs, for two years, the spending by category in chosen months that may not be in a row. Should `finance_totals`, or a function beside it, take a list of months?
2. **`docs/REDESIGN.md` names a folder of the owner's computer** (lines 3 and 175), because it was copied as it is. The repository is public: should the path be taken out?

## Follow-ups for the owner

To look at on the phone:

1. Finanças, "Análise": which months it says that it compares.
2. "Lançamentos": choose a period, go to "Mês a mês", and come back to "Lista".
3. An address that does not exist, such as `/nada`: the message and "Ir para Hoje".
4. "Importar fatura" with a file that is not an invoice, such as a photo.
