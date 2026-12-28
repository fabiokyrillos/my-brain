# Phase 56 report

## Header

- Phase: 56 — "Lançamentos" on a computer (loop 3)
- Version: 4.12.0 (média)
- Date: 2026-12-27
- Pull requests: one, with this file in it: "Phase 56: "Lançamentos" on a computer, a place to work (4.12.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| The SQL of the phase, byte for byte, and its pgTAP | done | `supabase/migrations/20261227223035_phase56_list_heads.sql` compared with the appendix by a program: equal; `list_order_test.sql` |
| The tools in one row; "Filtrar" under its button; the same top in the three views | done | `lancamentos/page.tsx`, `live-form.tsx` |
| The totals in one line | done | `lancamentos/totals-line.tsx`; compared below |
| The table: five columns, 36 px, the heads in view | done | `src/app/financas/table.tsx`, `line.ts` |
| Every head sorts | done | `HEADS` in `money-views.ts`, with its test; `LIST_ORDERS` in `vocab.ts` |
| One transaction beside the list, from 1280 px | done | `edit-pane.tsx`, `pane.ts`; the dialog and the panel share `EditFoot` of `edit-dialog.tsx` |
| The keyboard | done | `table.tsx`, `live-form.tsx` |
| Three corrections: the conversation under the bar, the veil without motion, the ring of the invoice | done | `globals.css`, `focus-ring.tsx` |
| To record | done | `DECISIONS.md`, six lines; `docs/REDESIGN.md`, section 11, items 45 to 48, section 13, item 6, and section 22; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | done | clean; 518 unit tests (516 before) |
| pgTAP | done | 1,886 tests in 35 files (1,857 before), on an empty local database |

## Checks of this phase

Production build against the local database, invented rows, two invented members, a fixed "today" (2026-12-27), 1440 × 900 where no other size is said. 4.11.0 ran beside it, on the same database. "Broken on purpose": the result with the thing broken in the checks' own copy, in three sets.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| Twenty lists and views: every figure and word of 4.11.0 has a place at the top, and each amount is the same string, in sight | 20/20 each | 2/13 and 3/13 |
| The four orders of before: the first page is that of 4.11.0, line by line | 20/20 | not broken |
| The six new orders, against an order made by the check; page after page, every transaction once | 18/18 each | not broken |
| The first press is A to Z, the second Z to A; the head says so; the same after a reload, after leaving and coming back, with a filter and in the selection; the next page keeps it | 10/10 each; 36/36 | 0/2 for the first; 1/2 for four of the others |
| What the panel sends, beside what the dialog of 4.11.0 sends, byte for byte, for fourteen changes | 14/14 | 11/14 |
| Five transactions changed in a row and the panel never closed; the focus on the first field; the open line told; the line shows it; "Salvo" and its undo | 50/50 each | 0/5 for the focus and the open line |
| The same line saved three times, seven ways (plain, with a subcategory, by card, an income, another category, another subcategory, after a refusal): the fields say what is saved, only what was changed changes, and closing asks nothing | 60/60 each; 10/10 after a refusal | before the correction: 5/30 for what changed, 14/30 for the fields |
| "Desfazer" puts every value back, and the panel shows it | 10/10 each | 0/2 each |
| A line that a save or "Excluir" takes off the list, five ways: the panel closes, says so, and the focus is on the line in its place, or on the list when none is left | 10/10 each | 0/1 for seven of them |
| Something changed and not saved: another line, the next, "Fechar", "Cancelar", Escape, an order, a view, a month, a filter, the search, another tab, "Conversa", "Duplicar": it asks; staying keeps what was typed and the address; discarding saves nothing; with nothing changed it does not ask | 10/10 for each way and each answer | 0/2 each |
| The server refuses: said in the panel, what was typed stays, and then it saves | 10/10 each | 1/2 |
| Offline: said in the panel and in the dialog, on a computer and on a phone, and what was typed stays | 14/14, 10/10 | 0/14; 4.11.0 says nothing |
| The conversation: in the place of the panel, one at a time; back with what was typed; an answer that comes meanwhile takes nothing from the panel and is told as not seen | 5/5 each; 1/1 | 0/1 |
| The heads in view under the bar, with nothing over them, while the list passes | 20/20 | 0/4 |
| 1024, 1100, 1279, 1280, 1366, 1440 and 1920 px, alone, with the panel and with the conversation: nothing sideways, five columns, every line of 36 px, the page never under 640 px, the panel from 1280 on | 21/21 each | 0/18 for the columns and the lines |
| "/", ↑, ↓, Home, End, Enter, Space, Escape; one stop of Tab; what has the focus is in sight and not behind the heads; in a field, and with Ctrl, the keys are not the page's | 10/10 each | 0/2 for four of them; 0/1 for "/" |
| 1024, 1100, 1200 and 1279 px, three pages: "Conversa" stays in reach and closes what it opened | 12/12 | 0/4 |
| Reduced motion: the veil takes 150 ms at most, on six pages; nothing else is longer | 6/6; 1/1 | 3/6 |
| The invoice has the focus after its file was read; the ring only by the keyboard | 10/10 each, four ways | 0/2 for two of them |
| Every control has a name; no id twice; contrast of 4.5 to 1 | 6/6 each | 2/6 for the contrast |
| Text at 200%, five widths, with the form open: nothing sideways, the lines there, "Salvar" in sight | 10/10 each | not broken |
| No line moves or fades when a list opens | 10/10 | 0/10 |
| Reads of the database of ten addresses: never more than 4.11.0 | 10/10 | not broken |
| 390 px, and a touch screen of 1180 px: eighteen states of "Lançamentos" beside 4.11.0, point by point | 42/42 pictures at each size | 7/17, when the window was taken for that of a computer |

What they showed, or had wrong, and was put right:

- **A form that got no answer from the server said nothing**, on every screen, since phase 38: offline, "Salvar" stopped turning and no line came. It says "Não consegui falar com o servidor…" again, in the panel, in the dialogs and on a phone. This is one line of `notice-form.tsx`, outside this page.
- **The lines of the table slid up when the list opened**: they had the name of the line "Salvo." (`data-line`), which has that motion. The comparison of pictures found it; the name is another now, and a check finds it.
- **After a save, the panel showed the first category of the list and no subcategory, and a second "Salvar" on the same line saved that**, without a word: a transaction of "Lazer" went to "Assinaturas". A form is emptied after its action, and the two selects went to their first option. The checks had passed over it, as they saved each line once; it was seen in the picture of "Salvo", when the pictures were compared, before the pull request. The two selects now start from what is saved, and a check saves the same line three times, in seven ways. The dialog never had it, as it closes after a save.
- The correction of the ring took it, at first, from who begins with the keyboard on what already has the focus. A check of phase 42 found it; the first key now gives it back.
- With the panel open, the line of the totals took two lines at 1440 px. The way to what is to come has a shorter label where there is little room.

### The checks of the phases before

Run whole, phases 39 to 55, on the build of this version. What did not pass at once:

- **A fault of this version, put right**: the ring of phase 42, said above. Its check was run again and passed.
- **Checks that described the old page, and were put right**: phase 39 opened a transaction as a dialog at 1280 px, where it is the panel now, and wanted the filters in the middle of the window; phase 43 looked for the figures in their card. Each was run again and passed.
- **Faults of the run, not of the app**: the checks of phases 54 and 55 began without the folders that they need, and two waits ended too soon (phase 41, a new note; phase 53, the shape while waiting). Run again, all of them passed.
- **As in the versions before**: phase 41, 36/37 on what a first screen shows ("Compromissos", half a point), and 48/54 twice on the bar of "Lançamentos" of a phone, which phase 53 changed on purpose.

## The page, before and after

A month of 131 transactions, at 1440 × 900 with no filter: 19 whole lines on the first screen (the brief asks 18).

## What the pictures showed

773 states at the two sizes, `fase-56` beside `fase-55` (763), compared point by point with the number of the version left out. No state was missing, no page went sideways, and no page had an error but where the read is refused on purpose.

- **On a phone, no picture of "Lançamentos" changed.** On a computer all the states of the page did, as asked.
- **They found the fault of the second "Salvar"**, told above. The states of "Lançamentos" were taken again after the correction; the others are of the commit before it, which differs only in that field.
- Elsewhere, what differs is the ring that the invoice no longer shows, the text of "Novidades", and what changes with each run: hours, a drawn moment, a secret link, the order of rows made in the same day.
- In the tools, kept out of the repository: five new states (three of the new orders; on a computer, the panel with "Criar outra…" and with the list scrolled), and the one with what is to come open, which phase 55 could not take because one transaction alone has no number in its label.

## Deviations

- **"Desfazer" of a save in the panel** sends again, by the same action, what the form had before. The brief asks for it and there was no undo of an edit. The dialog stays without one, as it was.
- **"Conversa" with the panel open closes it and shows the conversation**, with one press. While the panel covers it, an answer that comes counts as not seen.
- **"Duplicar" in the panel, with nothing changed, opens the copy in its sheet, over the panel, which stays.**
- **With text at 200%** five columns do not fit beside the rail: the lines of a phone are there, and they open the dialog.
- **The filters are the dialog of before**, placed under "Filtrar", with nothing dimmed: a press outside closes them, and does nothing else.
- **"Forma" leaves out "Banco "**: "Cartão · Aurora" for "Banco Aurora", as in the drawing. The whole name is in the form.
- **"Ver os 3 por vir"** is what is seen where there is little room; a screen reader has the whole label.
- **The ring of the keyboard** is now also absent, on any page, when a file was let go or nothing was pressed yet; in the second case the first key gives it back.
- **Every form is touched by the correction of the line of no answer**, though the brief is of one page.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge. pgTAP is not in CI.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone or iPad, and a real screen reader: what one is told was read from the page.
- Safari and Firefox. Firefox uses "/" for its own quick search; here the page takes it, only outside a field.
- That the function in the hosted database is the one of the file: the brief says that it was applied, and nothing was read from there.

## Hosted database

Nothing applied, and nothing read. The migration was already there.

## Weight

| | 4.11.0 | 4.12.0 |
| --- | --- | --- |
| Lines under `src/` | 45,357 | 46,159 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 83 | 83 (35 SQL, 48 TypeScript) |
| Unit tests | 516 | 518 |
| Migrations | 41 | 42 |
| CI jobs | 1 | 1 |
| "Lançamentos": JavaScript | 352.4 KB | 358.3 KB |
| "Lançamentos": reads of the database | 25 | 25 |

## Anything built that the prompt did not ask for

The line of no answer in every form, said above.

## Questions for the coordinator

1. The amounts beside the lines of a chart (what is usual, in "Análise") also have the name `data-line`, and so slide up when the chart opens. It was so before this phase and the brief leaves "Análise" as it is. One word puts it right. In which phase?
2. The dialog of a transaction has no "Desfazer" after a save, and the panel has. Should the dialog have it too?

## Follow-ups for the owner

On the computer, in Finanças, "Lançamentos":

1. Press a line: it opens at the right. Change something, "Salvar", and go on to the next with the arrow at the top.
2. Press the title of a column to sort by it, and again for the other way.
3. "/" goes to the search; the arrows walk the list; Enter opens; Esc closes.
