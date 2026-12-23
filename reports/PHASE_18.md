# Phase 18 report

## Header

- Phase: 18 — the trips in tabs with their costs side by side, and a quicker new tip
- Version: 3.1.0 (média)
- Date: 2026-12-23 (UTC)
- Pull requests: #549 "Viagens" in four views, "Custos" and the version; #550 the photos and the categories of a new tip; #551 this file
- Commit on `main` after the merge of #550: `2973dff2`

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| 1. "Próximas", "Feitas", "Custos", "Mapa" in the address; which one opens | done | `src/app/nos/trips.tsx`, `openingView` in `src/lib/trip-views.ts`, with its test |
| 1. A card of "Feitas" with its cost; "Próximas" in two columns on a computer | done | `src/app/nos/trips.tsx`, `src/components/card.tsx` |
| 2. "Custos": rows, two orders, bar, fold, "Ver quais", the two sentences, empty | done | `src/app/nos/all-costs.tsx`; amounts of `trip_spend()`, "a vencer" by `toCome` |
| 3. Photos in the form of a new tip | done | `src/app/nos/new-tip.tsx`, `src/components/send-files.tsx` (`FileButtons`) |
| 3. Leaving while they go asks first | done | `useAskToLeave` in `src/components/leave.ts` |
| 4. Categories: chosen, "Mais usadas", one field that finds or creates; in the form and in the edit dialog | done | `src/app/nos/category-choice.tsx`, `src/lib/tip-form.ts`, with its test |
| Version, changelog, `DECISIONS.md`, `CLAUDE.md` (79 lines) | done | in #549 and #550 |
| Lint, types, `npm test`, build, pgTAP | done | clean; 209 unit tests; 570 pgTAP tests in 15 files |

## The fault to guard against

Production build of the code of #550, against the local Supabase: two invented members and a third account that is not one, invented trips, purchases, tips and photos, Chromium. Ten rounds; amounts, dates, counts and names differ in each. The sums are worked out by the check from what it inserted; "as before" is the build of `main` before this phase (`e6b8c1c6`) on the same data.

| What was done | Result |
| --- | --- |
| "Viagens" with trips now, ahead, without a date and past: each view has the cards of before, none missing or twice; the counts of the map as before | 10/10 |
| None ahead: opens "Feitas"; one without a date alone: opens "Próximas"; no trip at all: the empty sentence of each view | 10/10 |
| "Custos", nine trips with purchases (by date, by hand, instalments to come), four without, purchases of no trip: amount, count and "a vencer" equal to the sums worked out apart and to the tab of each trip | 10/10 |
| Both orders, the bar, the fold, "Ver quais", the two sentences; a row opens its trip on "Custos", and the way back leads to "Custos" | 10/10 |
| A purchase added and taken away: the row and the card of "Feitas" follow, for the other member too | 10/10 |
| A new tip with five photos, one unreadable: one tip, four photos in the order chosen, no caption, "1 foto não foi enviada. Adicione de novo aqui."; the button says each of the five | 10/10 |
| An existing title, and a bad link: nothing saved or sent, the five photos and the categories stay | 10/10 |
| "Guardar" pressed four times within 400 ms: one tip | 10/10 |
| One photo refused on its way: the others are saved, in order | 10/10 |
| A new tip with no photo: its page opens, no notice | 10/10 |
| 83 photos chosen: 80 squares, the sentence of the limit, 80 sent | 10/10 |
| Leaving while they go: a link, "Voltar" and loading again ask; staying, all arrive; leaving, the page asked for opens, the tip and its photos are there | 10/10 |
| Thirty categories in use: the five most used in order; a search with capitals and accents the other way; eight at most; a pill, Enter (never sends the form), "Criar", no second one in other capitals | 10/10 |
| Editing starts with its own; saved are exactly the ones chosen; the city's filter shows the new one, for the other member too | 10/10 |
| The account that is not a member: nothing of the members in the four views, "Custos" or the page of the city with its form | 10/10 |
| The four views, the orders and the folds with the keyboard alone, the focus never lost | 10/10 |
| The categories, the photos and "Guardar" with the keyboard alone, the focus never lost | 10/10 |
| "Viagens": 320, 390 and 1280 px, and 320 and 390 px with text at 200%, amounts of seven figures and a trip name of 60 characters: nothing cut, over another, out of its card or in two lines | 10/10 |
| The form, its photos while chosen and sent, the page after, the edit dialog: the same five sizes, categories of 40 characters, one of a single long word | 10/10 |

- Faults of the app that the checks found, corrected before each merge: "a vencer" broke its amount in two lines; at 320 px with text at 200% the picture and the state of the next trip, and "Adicionar fotos", passed their card (the picture, the state and "Adicionar fotos" were so before this phase); who chose to leave while photos were going stayed, because React held the navigation until the last photo; a long word in "já está escolhida" passed the edge of the page; in the edit dialog, what the search found pushed the field out of sight.
- Checks that failed for reasons of their own, and were corrected: one read another form of the page; one asked the browser for the file picker a moment too late (a page without the app does the same); the pgTAP tests of files counted the invented photos left in the local storage.

## Deviations

- **A trip without a date has "sem data" in "Custos" and no mark**: nobody has said that it is still to come.
- **The way back from a trip leads to its view**, "Próximas" or "Feitas", and from its tab "Custos" to "Custos"; before, there was one page only.
- **With a single trip in "Custos"** there is no order to choose.
- **The label "Buscar ou criar categoria" stands over the field**: inside it, it would be cut at 320 px.
- **At ten categories the form says that they are ten** and offers no more; `saveTip` has always kept ten, and dropped the others without a word.
- **A category already chosen, typed again**, is said to be chosen: neither found nor created.
- **"Voltar" asks only in browsers with the Navigation API that let a page keep it**; elsewhere it leaves without asking. The tip is saved by then, and the photos left go on while the app is open.

## Verified, and where

- On the agent's machine: everything above.
- In CI: lint, type check, unit tests and build, green on #549 and #550 before each merge, made by the script that refuses otherwise.
- On production: nothing was opened.

## Not verified

- Anything on production, and with the owner's data.
- A real phone, its camera ("Tirar foto" is there on a phone and was not used), Safari, Firefox, a screen reader.
- Photos that a phone takes (HEIC, 12 MB): the code that shrinks them is that of the page of a tip, unchanged; the checks used JPEG files of one colour.
- The ten rounds were run on the code of #550 only; #549 was merged after five rounds, and the corrections of size made after them were looked at in the sizes alone.
- At 320 px, and with text at 200%, the words inside the search of the tips of a city ("Título, texto ou categoria") are cut, as before this phase. Left so: that page was not to change.

## Hosted database

Nothing applied.

## Weight

- Lines of code under `src/` (TypeScript and CSS): about 28,200 (27,500 before this phase).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 35 (15 SQL, 20 TypeScript).
- Files in `supabase/migrations`: 19, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

- The picture and the state of the next trip, and every button under 364 px, take a little less room, so that they stay in their card with large text.
- The row with a bar of Finanças (`AmountRow`) moved to `src/components/`, to be used by both.
- On the page of a tip, "não foi enviada" goes when photos are added again.

## Questions for the coordinator

None.

## Follow-ups for the owner

The acceptance script:

1. Open "Nós": "Viagens" has the four views.
2. "Custos": the trips from the most expensive; change to "Mais recente"; press one and its purchases open.
3. "Feitas": each trip with purchases says its cost.
4. In a city, "Nova dica": type part of a category and press it; create a new one; choose three photos; "Guardar". The tip opens with its three photos.
