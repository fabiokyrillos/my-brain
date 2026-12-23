# Phase 13.1 report

## Header

- Phase: 13.1 — Two cards of one bank, due on the same day
- Version: 2.24.1 (pequena)
- Date: 2026-12-23 (UTC)
- Pull requests: #534 two cards of one bank, due on the same day; and the one that brought this file
- Commit on `main` after the merge of #534: `91cf9e32`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. A statement told by its bank, its due date and its cards; those of an import are read from its transactions | done | `earlierImport` and `cardsOf` in `src/lib/statement.ts`, `readImported` in `src/lib/finance.ts` |
| 1. The warning only with a card in common, or when one of the two has none | done | `previewStatement` in `src/app/financas/importar/actions.ts` |
| 1. The calm sentence when no card is in common | done | `otherInvoice` in `src/lib/statement.ts`; plain text in `import-flow.tsx`, not a `Notice` |
| 1. The cards in the head of the check | done | `import-flow.tsx` |
| 1. The cards in the list of imports | done | `src/app/financas/importar/page.tsx`; also in the name of each "⋯", which was the same for the two |
| 2. The rows of the check at 320 px with text at 200% | done | `Line` in `import-flow.tsx` |
| Version and changelog | done | 2.24.1, in #534 |
| Lint, types, `npm test`, build | done | clean; 152 pass (4 new) |

## The fault to guard against

Production build against the local Supabase, one invented member, invented statements, Chromium. Ten rounds; banks, cards, amounts and dates differ in each.

| Row | What was done | Result |
| --- | --- | --- |
| 1 | Two statements of one bank and one due date, no card in common (one to three cards each): the first says nothing; the second shows the sentence, word for word, with the right cards, and no warning; both heads name their cards; both are in the list, each with its cards and its total | 10/10 |
| 2 | The same file chosen again: the warning, and all its rows under "Parece já lançado" | 10/10 |
| 3 | A file of three cards, one of them of an import of that bank and due date: the warning | 10/10 |
| 4 | A file with no card, against an import with cards and against one with none; and a file with a card against an import with none: the warning in the three | 10/10 |
| 5 | The second import of row 1 undone: its transactions are gone; the first has the same count and sum in the database, and its cards, total and count in the list | 10/10 |
| 6 | 320 px with text at 200%, and 390 px at 100%, with the calm sentence and with the warning: no line past the edge of its block or of the screen, no text over another, no description under five letters a line | 10/10 |

- Control of row 6: with the old markup of the rows put back in the page, the same check fails (a line for each letter, two amounts past the edge, the page 43 px wider than the screen).
- At 100%, in 320, 360, 390 and 1280 px, every line of the rows is where the old markup puts it, to the pixel.
- An import of 1,201 transactions (30 purchases of 40 instalments and one row of another card): both cards and the right count in the list.
- A third card of the same bank and day: "Outras 2 faturas do … já foram importadas, dos cartões de final …".
- The first run of row 6 failed in 8 of 10: the limit of five letters a line also caught the list of imports, which is not in the row. That limit now measures only the rows of the check; the edges and the overlaps are still measured on the whole page. See the question below.

## Deviations

- **Two or more earlier imports of other cards**: the sentence is in the plural and counts them; with one card in the other import it reads "do cartão de final …", and with several in this one "Esta é dos finais …".
- **When the earlier imports cannot be read**, the check is refused with "Não consegui comparar o arquivo com os lançamentos. Tente de novo.". Before, it said nothing, as if there were none.
- **The changelog** has a third line, about large text.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, green on #534.
- On production, signed out: after #534 the deployment of `91cf9e32` succeeded; `/login` and the manifest 200; `/`, `/financas` and `/financas/importar` 307 to `/login`; the files sent to the browser hold 2.24.1.

## Not verified

- A real statement, and the owner's two cards: whether the CSV of each card carries its last four digits was not seen. A file without them still gets the warning, as asked.
- Anything signed in on production; a real phone, Safari, Firefox, a real screen reader.
- pgTAP was not run: no SQL changed.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 25,000.
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 28 (12 SQL, 16 TypeScript).
- Files in `supabase/migrations`: 16.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None, besides the plural of the sentence.

## Questions for the coordinator

- **The list of imports at 320 px with text at 200%**: the "⋯" takes a third of the row, so its words have four or five letters a line. Nothing is cut or covered. It was so before, and comes from the shared row (`Row` with `opens`), so other lists have it too. Should it be corrected there?

## Follow-ups for the owner

The acceptance script:

1. In "Importar fatura", the list shows each import with the final of its cards.
2. Choose the CSV of a statement already imported: the warning comes.
3. Choose the CSV of the other card of the same bank and month: no warning, and a sentence says that the other one is of other cards.
