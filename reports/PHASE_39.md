# Phase 39 report

## Header

- Phase: 39 — the sheet
- Version: 3.21.0 (média)
- Date: 2026-12-25
- Pull requests: one, with this file in it: "Phase 39: a folha que sobe de baixo (3.21.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 38

- Phase 38 was merged as one pull request, #585, commit `1574c91` of `main`, and production was built from it in one deployment (its state was read on Vercel; the app in production was not opened).
- Its question, whether "Mais opções" of an import and of a purchase in instalments should open in a sheet: they do, as the menu of any row.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| One sheet on the native `<dialog>`, with every rule of before | done | `src/components/sheet.tsx`, `dialog.tsx`; the contract below, item by item |
| Enters and leaves with motion, a grabber that drags, a close button | done | `src/components/drag.ts`; `goAway` in `dialog.tsx` |
| Two heights | done | `src/lib/sheet-heights.ts`, with 5 tests: half and 92% |
| A foot above the keyboard | done | `useInView` in `drag.ts`, used by the conversation too |
| From 1024 px a box in the middle; the conversation keeps its panel at the right | done | `globals.css`, `[data-over]` |
| The conversation, the place on the map, the photos and the edit dialog move onto it; the conversation's grabber drags | done | `talk-panel.tsx`, `place-sheet.tsx`, `photos.tsx`, `tip-photos.tsx`, `edit-dialog.tsx` |
| What opens inside a list or pushes it down opens in a sheet: new note, task, date, trip, stop, booking, checklist item, city, tip, visit, place, moment, recurring cost; the period; the filters; the menu of a row | done | `Opener` in `sheet.tsx`, `opens` and `menu` in `block.tsx`; `src/components/disclosure.tsx` is gone |
| A new transaction opens over the current screen, and `/financas/novo` stays an address with the same form (C24, C26, part of C40) | done | `src/app/financas/launcher.tsx`, `novo/read.ts` |
| Forms of more than six fields: the common ones first, the button in the foot | done | new transaction, new visit, new place |
| "Voltar" closes the sheet and not the page | done | `src/components/over.ts` |
| Version, changelog, `CLAUDE.md`, `DECISIONS.md` | done | `CLAUDE.md` keeps 79 lines |
| Lint, types, `npm test`, build, pgTAP | done | clean; 421 unit tests; 1,471 pgTAP tests in 29 files |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

## The contract of the dialogs

What a dialog did before this phase, and still does.

| Rule | Result |
| --- | --- |
| The focus begins on the first field, or on "Fechar" when there is none to write in | 10/10 |
| The focus stays inside, and goes back to what opened it, after each way out | 9/9 inside; 220/220 back |
| Escape, "Fechar", "Cancelar" and a press outside leave it | 44/44 each |
| With something changed they ask first; "Continuar" keeps what was written and the place of the sheet | 27/27 each; 162/162 |
| "Descartar" leaves it, and the page stays | 27/27 |
| Closed by the browser itself with something changed, it comes back with the question | 10/10 |
| A press dragged out of a field is no press outside; "cancel" of a file field is not of the dialog | 5/5, 10/10 |
| A link in it asks first when something was changed | 10/10 |
| A save closes it with no question, once, and what was saved is on the page | 10/10 each |
| What is refused stays open and says why at its field | 10/10 |
| One over another: one way out takes only the one in front | 10/10 |
| The page under it does not scroll; Ctrl + J does nothing | 10/10 each |

## The fault to guard against

Production build against the local database, two invented members. 44 sheets, on every page that has one.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| 390 x 844: each opens at its height, at the foot, over the width | 44/44 | not run |
| A finger on the bar: dragged to the other height, and back | 44/44 each | not run |
| The bar pressed does the same as the drag | 44/44 | not run |
| Dragged away; "Fechar"; Escape; a press outside: it leaves, the page and its address stay | 44/44 each | not run |
| "Voltar" of the browser: the same | 44/44 | 0/6: the page was left |
| 27 with something written: each of the five ways, and "Voltar" twice, asks | 27/27 each | 0/6 |
| A keyboard of the screen simulated (three sizes of what is in view), 28 sheets and the conversation: the sheet ends where the keyboard begins | 87/87 | 0/21 |
| The same: its button is above the keyboard | 87/87 | 0/21 |
| The same: the field in use is in view | 87/87 (49/87 before it was corrected) | 18/21 |
| 1280 and 1024 px: a box in the middle, not dragged, no bar; a press outside closes it and gives the focus back | 88/88 each | not run |
| Filters: they answer with the sheet open; closed, what was chosen stays; one "Voltar" is the page before, and forward the filtered list | 10/10 each | not run |
| Period, a link in a sheet, a save that opens a page, four sheets opened and closed: one "Voltar" is always the page before | 10/10 each | not run |
| "Lançar" over the four tabs of Finanças: refused with nothing filled, launched once, the page stays, "Desfazer" takes it back, "Ver" goes to its month | 10/10, 6/6, 4/4 | not run |
| "Duplicar" and "Lançar agora" open it filled; in another tab it is the page | 10/10 each | not run |
| The form that could not be read says so, and "Tentar de novo" reads it | 1/1 each | not run |
| The conversation: dragged away, a short drag springs back, "Voltar" and Escape put it away, the draft is kept | 10/10 each | not run |
| The place on the map: a short drag springs back, a long one puts it away, the pin has the focus | 10/10 each | not run |
| 320 and 390 px, and both with text at 200%: nothing out of the sheet, "Fechar" and the foot in view, 100 px or more for the fields | 44/44 each | not run |
| Reduced motion: the sheet is there at once and leaves at once | 14/14 each | not run |

Always:

| What was done, or seen | Result |
| --- | --- |
| Every check above again in one run, on the branch as it was pushed for the pictures | passed, but for one round of "Ver" that read an empty page (see "A fault") |
| After "Ver" became a link: the checks of "Lançar", three times, and the flows below | passed |
| Launch, edit, delete a transaction; tick a chore and undo; import a statement and undo; change several and undo, seen in the database | 10/10 each |
| Every address with the keyboard alone: each control reached, named, and with its focus shown | 37/37 each |
| Nine dialogs with the keyboard | 9/9 each, 7/7 ask |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%: nothing scrolls sideways, no text cut or out of its container | 37/37 each |
| Every text on every address, as drawn, at 4.5:1 or more | 37/37 (the lowest is 5.31:1) |
| The checks of phase 38 (rows, deletions, errors, segments, badges, tonal buttons) | pass, but for the fault below |

No token of a colour changed. The bar of a sheet is `control` on `card`, 4.4:1.

## A fault that was found, and is older than this phase

On a computer, the first press on "Lançamentos" right after the server starts can leave the page in its waiting state for more than nine seconds. The same check, run eight times on each version, failed six times on this one and seven on 3.20.0. 150 presses on a server already warm had none. Its cause is not known yet; phase 40 is about waiting and takes it up.

Seen beside it: when the app opens a page that was not asked for before, there is no waiting state to show, and the content can be empty for half a second. "Ver" had this and is now a link, which asks for its page as soon as it is seen: 0 of 12 with a pause of two seconds before the press. Pressed within the first second, from "Análise", it still happened in 3 of 8. The same belongs to phase 40.

## The pictures

`fase-39`: the same 369 states at the two sizes (738 pictures), none missing, none not taken; no error of the page outside the failure pictures; nothing scrolls sideways. Against `fase-38`, 470 pictures are the same in everything that is measured. The others:

- **What opens in a sheet** is now measured as the sheet and no longer as the page with a form in it: words, headings and heights of those states are those of the sheet. The page under it keeps its own.
- **Phone, dialogs of before:** one more thing to press, the bar; the height is that of the sheet (776 px of 844).
- **Words of normal states:** one or two more on pages with "Nova nota", "Nova tarefa", "Nova data" and the like. The words were always there; the count passed over them while the control was a `<summary>`.
- **The checklist of a trip:** three things fewer to press and up to 60 px less, as its new item is in a sheet.
- **"Novidades"** has this version; the papers drawn by chance from the jar differ, as always.
- **Loading:** the largest paint within 300 ms, in both directions, with as many reads as before; about 10 kB more of script on every page.

**Seen**, at both sizes, the base screens and every sheet: the sheet stands at the foot over a darkened page, with its bar, its name and "Fechar"; the primary button is as wide as the phone in its foot; on a computer the same is a box in the middle, with two fields on a line.

- **Corrected on the way:** the page was darkened twice when "Editar" opened from a menu; two buttons of a menu touched; the sheet of a new recurring cost was called only "Nova".
- **In the tools:** the state "repetir" of a new transaction chose the first list of the form, which now is the category; it now names "Repetir todo mês até". Its picture, and two that were taken while the app was still saving, were made again.
- **After the pictures** only "Ver", in the line of what was launched, changed: it became a link. No picture has it.

## Deviations

- **A place on the map is not a modal sheet**: it is dragged away like the others, and the map beside it goes on answering, as before.
- **Heights are fixed at half and 92%**, also for a menu with one button. A height that followed what is inside would change under the finger.
- **What stays in place**: folds with more of the same, the last line of "Compras" and of "Subcategorias" (`AddRow`), "Novo registro" (it has files) and "Importar fatura" (it has a review): the specification makes the last two flows of their own. The jar and "Rever o ano" keep covering the whole app.
- **After launching from the sheet the person stays where they were**, with "Ver" to go to the month; from `/financas/novo` it goes to the list, as before.
- **"Lançar" is caught as a press on its link, not as an intercepted route of Next**: every sheet then has one rule for "Voltar", and the address is a page also in another tab.
- **The order of the fields of a new transaction, visit and place changed**, as the phase asks; what they ask, save and say did not.
- **New words**: "Filtros", "Editar nota", "Editar item", "Editar subcategoria", "Novo item", "Nova recorrência" (the name of that sheet), "Na lista: …", "Ver", "Aumentar a janela", "Diminuir a janela", "Não consegui abrir o formulário agora."; the empty checklist says "Escreva o primeiro em “Novo item”."; a menu has the name of its row.
- **Corrected on the way**: "Lançar" of `/financas/novo` stood on a white band on a computer.
- **Known limits**: a page loaded again with a sheet open leaves one step of "Voltar" that does nothing; Chrome may skip an entry of the history that no touch preceded.

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone: the keyboard was simulated through `visualViewport`, and the finger through the touch events of Chrome.
- The swipe from the edge of an iPhone, which is "Voltar", with a sheet open.
- A real screen reader.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 39,239 (38,535 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 68 (29 SQL, 39 TypeScript), one more.
- Files in `supabase/migrations`: 34, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. A menu with one or two buttons opens at half the screen, as the specification says. Should a menu have a height of its own, that of what it holds?

## Follow-ups for the owner

To look at on the phone:

1. "Lançar", with the keyboard open: the button "Lançar" stands above it, and the field in use is seen.
2. Any sheet: drag it by the bar, down a little, and all the way.
3. The swipe from the left edge with a sheet open: it closes the sheet, and the page stays.
4. Filters of "Lançamentos": choose two, close, and go back once.
5. The conversation: drag it down, open it again, and see that what was being written is there.
