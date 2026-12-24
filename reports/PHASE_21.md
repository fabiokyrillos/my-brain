# Phase 21 report

## Header

- Phase: 21 — The purchases of a trip, by what they were spent on
- Version: 3.4.0 (média)
- Date: 2026-12-23 (UTC)
- Pull requests: #558 the version and the filter; the second one, with this file, what the checks of size asked for
- Commit on `main` after the merge of #558: `4860277e`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. The rows of "Com o quê" can be pressed, with the line under them | done | `src/app/nos/costs.tsx`, `src/components/amount-row.tsx` |
| 1. The chosen row, the chip, "N de M", the list of one subcategory | done | `src/app/nos/costs.tsx`, `src/components/filter-chip.tsx`, `src/lib/trip-costs.ts` with its test |
| 1. The list comes into view, with the focus on its heading | done | `src/app/nos/one-subcategory.tsx` |
| 1. The address: "Voltar", a reload, a subcategory the trip does not have | done | `tripPage` in `src/app/nos/trips.tsx`, `chosenRow` in `src/lib/trip-costs.ts` |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in the four |
| Lint, types, `npm test`, build, pgTAP | done | clean; 250 unit tests, 7 of them new; 694 pgTAP tests in 17 files |

## The fault to guard against

Production build against the local Supabase: two invented members and a third account that is not one, invented trips and transactions, Chromium. Ten rounds, each with trips and subcategories of its own, half at 390 px and half at 1280 px. What is expected is worked out by the check from the raw rows, with nothing of the app's code.

| What was done | Result |
| --- | --- |
| A trip with purchases by its dates, by hand and in instalments, of four subcategories and some with none: each row pressed in turn: exactly its purchases, in the order of before; their number is the first beside the title and that of the row; their amounts, added apart, are that of the row | 10/10 |
| "Sem subcategoria" pressed: exactly the purchases with none | 10/10 |
| Instalments of two subcategories (the first instalment with none): under the one `trip_breakdown` gives, and no other | 10/10 |
| The "x" of the chip, and a second press on the row: every purchase, in the order of before, the line back, the page not moved; another row pressed: only its own | 10/10 |
| After a press: the block in view, the focus on its heading | 10/10 |
| "Voltar" after a press: all; after a second row: the first one; a reload: the same row | 10/10 |
| An address with a subcategory the trip does not have, with one deleted since, and with a text that is none: all, no chip, no error | 10/10 |
| The tab left and opened again: nothing remembered | 10/10 |
| The last purchase by hand of the chosen row taken out: all, the row gone, the focus kept; "Desfazer": the purchase and its row back | 10/10 |
| One added with a row chosen: in the list if it is of that row, and not if it is of another; one taken out of a row that has others, and one in instalments: the page stays on the row; the cost and the rows are those of the database | 10/10 |
| A trip with one row, and one with nothing classified: nothing to press, as before | 10/10 |
| "Custo da viagem" the same with a row chosen; "Viagens" › "Custos" and the card of "Feitas": the cost of the whole trip | 10/10 |
| Phase 20 in the trip ("Com o quê", the subcategory of each purchase) and in "Lançamentos" (its chips, now the shared one, the filter, "Agrupado", the keyboard) | 10/10 |
| The account that is not a member, with the address of a chosen row: nothing seen | 10/10 |
| With the keyboard alone: a row chosen, the list reached, the filter taken away by the chip and by the row; the chosen row is the current one, and a status says it with "N de M" | 10/10 |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%, a subcategory of 40 characters (words, and one word), a purchase of 60 and amounts of seven figures: the rows, the chosen one, the chip, "N de M", the list | nothing cut, over another, out of its card, no amount in two lines; measured once for each size, as it does not vary |

What the size check still names, and was left as it is: the line of tabs of a trip scrolls sideways by design. With text at 200% on a phone, "N de M" is under the title and not at its side, as "N compras" was.

Faults that the checks found, corrected: the name of a purchase of 60 characters ended in "…" from 360 px on (second pull request); and, before the first pull request, taking the subcategory out of the address when its last purchase left took "Desfazer" away with it.

Checks that failed for a reason of their own, corrected and run again whole: the script read the amount of one instalment as that of the purchase; its SQL held the pages it was driving, which looked like presses that did nothing (one press alone shows its purchases in about 0.1 s); and the check of Phase 20 ran beside one that was deleting the subcategories it had picked.

## Deviations

- **The name of a purchase is no longer cut with "…"**: the brief asks for the rows "as today" and also for nothing cut with a purchase of 60 characters; the second won, with a row chosen or not.
- **After the last purchase of the chosen row leaves, the address still names it.** So "Desfazer", or another purchase of it added right after, brings the row back chosen.
- **With one row left in "Com o quê", an address that names it shows all, with no chip**: they are the same purchases.
- **Two subcategories of one name, of two categories, are one row**, as `trip_breakdown` groups by name; covered by a unit test only.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, green on #558 before its merge, made by a script that refuses otherwise.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data.
- A real phone, Safari, Firefox, a screen reader: what is announced was read from the accessibility tree of Chromium.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 30,000 (29,800 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 42 (17 SQL, 25 TypeScript), unchanged.
- Files in `supabase/migrations`: 21, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

None.

## Follow-ups for the owner

The acceptance script:

1. Open a trip, "Custos". Press a row of "Com o quê": only its purchases are listed, with how many of the total.
2. Press "Sem subcategoria": what is still to classify in that trip.
3. Press the "x" of the chip: every purchase again.
