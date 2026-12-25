# Phase 37 report

## Header

- Phase: 37 — containers, the figure, the icon button
- Version: 3.19.0 (média)
- Date: 2026-12-25
- Pull requests: one, with this file in it: "Phase 37: menos caixas (3.19.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 36

- Phase 36 was merged as one pull request, #583, commit `098a04a` of `main`, and production was built from it in one deployment (its state was read on Vercel; the app in production was not opened).
- The surfaces that pages drew by hand are gone (below). The `!` of the primary buttons with long words are left for the button set of phase 38.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| Container family: panel, card, group, well, paper | done | `src/components/surface.tsx`: `Surface`, by `on`; also `forecast`, `today` and `warning`, which are a card in the colours of what they say |
| Waiting, empty and failed of each | done | `Waiting` in `loading.tsx`, `Empty`, `Unread`; 15 of 15 seen |
| A list is a group on the ground | done | `Block` stands on the page itself unless it is told otherwise; the table below |
| Figures a card, a form inside a page a well | done | the forms get their well from `Disclosure`, `Controls` and `Fold` |
| Side information a well, closed by default | in part | a well, yes; nothing that was open was closed (Deviations) |
| No block built by hand in a page | done | 37 class strings that draw a surface in `src/app/` before, 0 after |
| "Registros" is one group of rows (C48) | done | `WordRow`; 40 boxes before, 0 after |
| One `Figure` | done | `src/components/figure.tsx`; `src/app/financas/figures.tsx` is deleted |
| One chip "sem comparação" (C02, the form) | done | `src/components/uncompared.tsx`, `uncomparedWords` with its test |
| One icon button | done | `src/components/icon-button.tsx`; no other round button is written by hand but the tick |
| Version, changelog, `CLAUDE.md`, `DECISIONS.md` | done | `CLAUDE.md` keeps 79 lines |
| Lint, types, `npm test`, build, pgTAP | done | clean; 408 unit tests; 1,471 pgTAP tests in 29 files |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

The count of the class strings, over `src/app/**/*.tsx`, leaving out the three lines of `account.tsx` where "foreseen" is a word and not a class:

```sh
grep -rnE 'raised|foreseen|rounded-(card|panel|field)[^"`]*bg-|bg-(card|sunken|well|note|night|sun|[a-z]+-tint)[^"`]*rounded-(card|panel|field)' src/app --include=*.tsx
```

## Boxes before, containers after

Counted on a phone, on the page as drawn: whatever has a ground or an edge of its own, round corners, and is larger than a control. Fields, notices, pictures and tabs are not counted.

| Screen | Boxes in 3.18.0 | Boxes in 3.19.0 | Of which | Lists on the page itself |
|---|---|---|---|---|
| Hoje | 11 | 6 | 5 paper, 1 card | 5 |
| Mês | 8 | 5 | 3 card, 2 well | 3 |
| Lançamentos, lista | 2 | 1 | 1 card | 1 |
| Lançamentos, mês a mês | 3 | 3 | 2 card, 1 well | 0 |
| Lançamentos, agrupado | 3 | 1 | 1 card | 2 |
| Futuro | 4 | 2 | 1 card, 1 well | 2 |
| Análise | 5 | 4 | 2 card, 1 forecast, 1 well | 1 |
| Importar fatura | 1 | 0 | none | 1 |
| Novo lançamento | 0 | 1 | 1 card | 0 |
| Tarefas | 5 | 2 | 1 well, 1 card | 4 |
| Compras | 2 | 0 | none | 2 |
| Datas | 5 | 1 | 1 today | 4 |
| Viagens | 2 | 2 | 2 card | 1 |
| Viagens feitas | 4 | 4 | 4 card | 1 |
| Custos das viagens | 1 | 0 | none | 1 |
| Uma viagem | 2 | 1 | 1 well | 1 |
| Onde já estivemos | 2 | 1 | 1 card | 1 |
| Cidades | 1 | 1 | 1 panel | 1 |
| Uma cidade | 1 | 0 | none | 1 |
| Uma dica | 2 | 1 | 1 card | 1 |
| Lugares | 15 | 15 | 15 card | 1 |
| Quero ir | 6 | 6 | 6 card | 1 |
| Mapa dos lugares | 2 | 1 | 1 well | 1 |
| Um lugar | 6 | 6 | 6 card | 1 |
| Retrospectiva | 18 | 19 | 1 card, 18 paper | 1 |
| Em números | 7 | 1 | 1 card | 6 |
| Registros | 40 | 0 | none | 14 |
| Um registro | 4 | 2 | 1 card, 1 paper | 2 |
| Novo registro | 1 | 0 | none | 1 |
| Lembretes | 3 | 0 | none | 3 |
| Pendências | 3 | 0 | none | 3 |
| Conta e mais | 2 | 0 | none | 2 |
| Para arrumar | 5 | 0 | none | 5 |
| Calendário | 1 | 0 | none | 1 |
| Exportar | 4 | 2 | 2 card | 2 |
| Subcategorias | 10 | 0 | none | 10 |
| Novidades | 6 | 6 | 5 card, 1 well | 0 |
| **All** | **197** | **94** | | |
"Registros" and the lists of "Conta e mais" are where most of it goes. "Novo lançamento" gains one because its amount was not seen as a box by the count before (its label was the box). Where the number stays, the boxes are things known by a picture (places, trips), papers, or versions.

## The fault to guard against

Production build against the local database, two invented members, beside a build of 3.18.0 on the same rows.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| No page draws a surface by hand (the count above) | 1/1 | 0/1 with one box written in "Exportar" |
| On the 37 addresses, every box on the page as drawn is of the family | 37/37 | 36/37 |
| No list lost a row against 3.18.0 ("Novidades" left out: it gained this version) | 36/36 | not run |
| One panel at most on a screen | 37/37 | not run |
| 86 addresses and views at four sizes: whatever is a figure is in a `Figure` | 344/344 | caught on both trips, with the cost written by hand |
| The same: each figure is whole and in one line, also at 320 px with text at 200% | 86/86 each | 84/86 with a figure in a line that shrinks |
| Nine months of "Mês" against 3.18.0: the same figures, labels and values | 9/9, 27/27 | not run |
| A figure has one chip where 3.18.0 said it was not compared, and none where it was | 27/27 | 15/27 without the chip |
| The chip is closed at first, 44 px to the finger; pressed, it names every month that the lines named | 12/12, 12/12; pointer 6/6, keyboard 6/6 | not run |
| A comparison that was made still says all it said | 16/16 | not run |
| Every control that is only an icon has a name, is round and 44 px or more | 151/151 each | 20/151 with circles of 36 px |
| 93 controls that open something, opened one by one: no ground stands on the same ground | 93/93 | 89/93 before the correction |
| Ground, card, well, panel and paper: waiting, empty and failed, on a page made only in the copy that was checked | 15/15; the words at 4.5:1 or more on each | not run |
| Words, headings, links and controls against 3.18.0, 86 addresses at two sizes | the same, but for the chip, the label of a figure in capitals (drawn by the stylesheet), "Novidades" and the moment drawn by chance | |

Always:

| What was done, or seen | Result |
| --- | --- |
| Launch, edit, delete a transaction; tick a chore and undo; import a statement and undo; change several and undo, seen in the database | 90/90 |
| Every address with the keyboard alone: each control reached, named, and with its focus shown | 37/37 each |
| Nine dialogs: open with the keyboard, keep the focus, Escape leaves, focus given back; seven ask about what was typed | 9/9 each, 7/7 |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%: nothing scrolls sideways, no text cut or out of its container | 37/37 each |
| Every text on every address, as drawn, at 4.5:1 or more | 37/37; the lowest is 5.31:1 (`muted` on `well`) |

The marks that are not text were computed from the tokens in phase 36; no token of a colour changed here.

## The pictures

`fase-37`: the same 369 states at the two sizes (738 pictures), none missing, none not taken; no error of the page outside the failure pictures; nothing scrolls sideways. Against `fase-36`, 682 of the 738 have the same words (capitals aside), headings, controls and taps. The other 56:

- 23 show "Mês" (one of them behind the conversation): two controls more (the two chips) and fewer words (the lines that the chips replace).
- 8 are "Novidades", which has this version.
- 8 are of "Retrospectiva", where a moment is drawn by chance; 2 are a new record, whose address is new each time.
- 14 are of "Registros" and of a city: one to three links more are under 40 px high, because a title that took two lines now fits in one. What answers to the finger was measured on both versions: no control reaches less than 40 px.
- 1 is "Compras" with an item bought, taken before the item had left. Timed five times on each version, it leaves in about 100 ms on both.

How long each base screen is, in px of the whole page:

| Screen | Phone | Computer |
| --- | --- | --- |
| Hoje | 2592 to 2358 | 1504 to 1402 |
| Mês | 3200 to 2854 | 1664 to 1562 |
| Lançamentos | 3028 to 2889 | 2934 to 2899 |
| Futuro | 2526 to 2429 | 2192 to 2115 |
| Análise | 2287 to 2244 | 1366 to 1332 |
| Importar fatura | 1712 to 1582 | 1063 to 1029 |
| Tarefas | 2734 to 2598 | 1687 to 1653 |
| Datas | 1932 to 1796 | 1261 to 1193 |
| Viagens, a trip | 917 to 917, 1273 to 1229 | the same |
| Onde já estivemos | 1885 to 1851 | 1399 to 1365 |
| A place | 2928 to 2928 | 2346 to 2346 |
| Registros | 6277 to 5595 | 5480 to 4950 |
| Lembretes | 1426 to 1222 | 1215 to 1113 |
| Pendências | 1369 to 1207 | 1164 to 1062 |
| Conta e mais | 980 to 956 | the same |

**Seen**, at both sizes: a list is a title and its rows on the paper, from edge to edge of the column, and what is left in a white card is a figure, a chart, a trip, a stop, a tip. "Hoje" has no box above the board. In "Mês" the two figures come first, each with its chip. Forms opened in a list stand on a darker ground, apart from the rows under them.

- **Corrected on the way:** the "7" of "Onde já estivemos" had no width and was not seen; the filters of "Registros" and the dishes of a visit stood in a well inside a well (found in the pictures; a check now opens 93 controls and looks for it).
- **Made again:** the states of "Registros" and of a place, after that correction. The first picture of "Quero ir", with its form open, on the phone, had come without the stylesheet: a request that was lost while the pictures were made. The same page was then opened 120 times on each version under load, always with its stylesheet, and the new picture is right.
- **In the tools:** nothing changed.

## Deviations

- **Side information that is open stays open.** The prompt asks for "a well closed by default"; closing "No iPhone", the notes of a trip or the legend of a chart would hide what is seen today and add a tap, which the prompt says not to change. They are wells now, and open.
- **The night panel is in the family and no screen of Finanças uses it.** The one hero of a screen is part of the screens, which are out of this loop. The next city in "Cidades" is the one that has it.
- **The label of a figure is in capitals**, by the stylesheet, as in the specification: the word itself is the same.
- **Notices, the tracks of tabs, pictures and papers are not containers**: each is a component of its own, and is left out of the count.
- **The chip has a reason in one sentence**, which names the months that the lines named. A month that was compared with one of the two keeps the line of that one.

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone.
- The pictures of the states that the last correction does not touch were not made again after it; the checks were, all of them.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 38150 (37,981 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 66 (29 SQL, 37 TypeScript), unchanged; one test more.
- Files in `supabase/migrations`: 34, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. "No iPhone" (Calendário) and the notes of a trip: should they be closed by default, at the price of a tap?

## Follow-ups for the owner

To look at on the phone:

1. "Hoje" and "Registros": whether the lists are easy to tell apart now that they have no box.
2. Finanças, "Mês": press "sem comparação" beside "Gasto no mês" and read the reason.
3. "Casa", "Datas", "Nova data": the form on its darker ground.
4. "Onde já estivemos": the big number of countries, whole.
