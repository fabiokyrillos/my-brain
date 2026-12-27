# Phase 55 report

## Header

- Phase: 55 — "Importar fatura": the review of a statement (loop 3)
- Version: 4.11.0 (média)
- Date: 2026-12-27
- Pull requests: one, with this file in it: "Phase 55: "Importar fatura", the review of a statement (4.11.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| What `applyStatement` receives, equal byte for byte | done | checked below; `actions.ts` and `src/lib/statement.ts` have no change |
| The start: "Escolher arquivo", read at once, dropped on a computer; "Faturas importadas" by month | done | `import-flow.tsx`, `file-input.tsx`, `imports.tsx`, `page.tsx`; the ground `drop` of `Surface` |
| The review on a phone, six parts | done | `review.tsx`, `lines.tsx`; `GroupFold` in `fold.tsx` |
| One line opened, and "Usar também" | done | `line-sheet.tsx`; `takers`, `choose`, `putBack` in `src/lib/statement-review.ts`, with its test |
| The review on a computer: the table and the side column | done | `LinesTable` in `lines.tsx`; `Columns` |
| After "Importar"; the questions before leaving | done | checked below |
| The three text sizes, and a check that finds one with no rule | done | `amount-row.tsx`, `live-form.tsx`, `nav.tsx`; `src/lib/fit.test.ts` |
| To record | done | `DECISIONS.md`, seven lines; `docs/REDESIGN.md`, section 11, items 41 to 44, and section 21; `CLAUDE.md`, 79 lines |
| Lint, types, `npm test`, build | done | clean; 516 unit tests (501 before) |
| pgTAP | done | 1,857 tests in 35 files, on an empty local database; no SQL changed |

## What is sent, and each figure, beside 4.10.0

Both versions were run side by side, on one database, with the same files and the same choices, on a phone and on a computer. What the browser sent to `applyStatement` was read from the request.

| What was compared | Equal | Broken on purpose |
| --- | --- | --- |
| What is sent: the choices of the file; a category changed; a subcategory chosen; one chosen and then another category; a new one; a duplicate ticked; an earlier purchase whole; a line unticked; two cards | 10/10 each | 0/4 each |
| What is sent: a subcategory taken away; all without a category; the files of thirteen and of fifteen columns | 10/10 each | not broken |
| The total of the invoice; none when the file has none | 90/90; 20/20 | not broken |
| The sum and the count of what goes in, as read and after each tick; in the strip too | 110/110; 44/44 | not broken |
| What stays out: each reason with its count and amount | 90/90 | 10/36 |
| How many stay out; how many lines the file has | 110/110 each | not broken |
| Each line: its amount, its instalments, what it matched | 1,615/1,615 | not broken |

The figures as strings, for the nine lines of `fase-54`, the same in both:

| | 4.10.0 | 4.11.0 |
| --- | --- | --- |
| Total of the invoice | R$ 1.824,94 | R$ 1.824,94 |
| Going in | R$ 1.186,22, 9 lines | R$ 1.186,22, 9 linhas |
| Already launched | 5, R$ 540,22 | 5, R$ 540,22 |
| Credits | 2, -R$ 1.950,30 | 2, -R$ 1.950,30 |
| Other lines | 2, R$ 98,50 | 2, R$ 98,50 |

## Checks of this phase

Production build against the local database, invented files, two invented members, a fixed "today" (2026-12-27), 390 × 844 where no other size is said. "Broken on purpose": the result with the thing broken in the checks' own copy, in three sets.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| The start: one main button and its words; the input by its name and by the keyboard; "Lendo…", told as busy; the review comes by itself, at its top, with the focus on the invoice; reading saves nothing | 10/10 each | the words of the list 0/3; "Lendo…" 0/4; the others not broken |
| A file let go on the area of a computer | 10/10 | not broken |
| "Faturas importadas" by the month in which they are due, the latest first | 10/10 | 0/3 |
| Ten refused forms, each with its words of today and the name of the file; the button ready again, with the focus; a right file after it | 100/100, 20/20, 20/20 | the focus 0/20 |
| The same file chosen twice: read again, from its own choices; another file; a refused one | 10/10 each | not broken |
| "Trocar arquivo" and leaving the page: ask with something changed, not with nothing, nor when it was put back | 10/10 each | 0/3 each |
| Imported before, and another card of the same bank and day, in the words of today; no total; nothing new; everything a duplicate; all without a category | 10/10 each | 0/3 for four of them; the others not broken |
| The sheet of a line: what it is; nothing changes while it is open; closed without "Pronto", the line is as it was, and the focus on it | 20/20 each | nothing changes 0/4; the question 0/3 |
| "Usar também": not offered before a category; offered for a name that differs only in capitals, and not for another shop; ticked from the start only when none has a category | 10/10 each | 0/1 for the capitals; 0/2 for the tick |
| It changes those lines, never their ticks; one sentence, with "Desfazer"; undone, only the others go back | 20/20, 10/10, 20/20 | the ticks 0/4; the undo 0/4 |
| On a computer: one button under the line, nothing else changed by itself, no line moves, the focus stays | 10/10 each | no line moves 0/2 |
| What is missing: counted when ticked, wherever it is; "Importar" waits; pressing it opens the closed group and goes to the line; unticked it no longer counts, and the title is "Sem categoria" | 20/20 each, 10/10 for the title | going there 0/3 |
| An error of the saving, being offline, and an answer that was lost: said beside "Importar", the choices stay | 10/10 each | 0/3 for the last two |
| Trying again saves once | 10/10 each | the lost answer 0/3 |
| A new subcategory for two lines: not there before "Importar", there once after it | 30/30 each | once 0/9 |
| After it: how many, the way to the month, the invoice in its month, the focus on what was done | 20/20, 30/30, 30/30 | 0/4 for how many; 0/9 for the focus |
| Undoing it from the list: when, by whom and the file; how many it deletes; they are gone | 30/30 each | the first two 0/4 |
| The whole review by the keyboard on a phone's width, and the focus after each step: the next "Escolher", then "Prontas para entrar" | 10/10 each | 0/3 |
| The whole review by the keyboard on a computer: chosen by typing, "Criar outra…", Escape, "Importar 3 linhas" | 10/10 each | 0/3 for the choice |
| The ring on every control on the way | 20/20 | 0/4 |
| What a screen reader is told: which line went where, how many are missing, how many others changed | 10/10 each | 0/4; 0/2 |
| 390 × 844, the nine lines: two ready lines whole on the first screen; 1,949 px, 2.3 screens | 10/10 each | 0/1 each |
| 1440 × 900: the nine lines and the button without scrolling; the side column stays in sight | 10/10 each | 0/2; not broken |
| 1,440 and 1,280 px: the table; 1,100 and 1,024 px: the invoice above and the strip | 4/4 | 2/4 |
| 300 lines: a tick, twenty at each size | 12 to 32 ms at the size of a phone, 18 to 47 ms on a computer | 163 to 224 ms |
| 320 and 390 px, text at 100% and 200%, five files and the sheet: nothing sideways, nothing cut, no amount in two lines | 20/20, 4/4 | 2/5 and 0/1 at 200% |
| Nothing to press under 44 px on a phone | 10/10 | 0/1 for the tick |
| Contrast of every word, 4.5 to 1 | 4/4 | 2/4 |
| Reduced motion: nothing slides, and a fade is 150 ms at most, but for the veil behind a sheet (question 1) | 20/20 | 0/4 |
| At 200% and 320 px, amounts of nine figures before the cents, on eight pages of Finanças | 8/8 | 4.10.0: 5/8 |
| At 100%, at 320, 390 and 430 px, ten pages: every name of the bar and every amount as in 4.10.0 | 30/30 | 0/3 |

What they showed, or had wrong, and was put right:

- With text at 200% at 320 px, "Escolher" was cut in pieces of two letters, the words of an earlier purchase had a third of the width, and the amount in the head of a line's sheet was in two lines. The check did not see the last one; it was made sharper, seen to fail, and then to pass.
- **One amount more than the three sizes of the brief went off the screen**: in "Análise", "Contra 2025", "R$ 345.679.542,35 a mais" at 200% and 320 px (`fit-` was missing there, also in 4.10.0). One class of `analise/page.tsx` puts it right; at 100% it is as it was.
- The first check of the amounts used R$ 1.234.567,89, which never took the size that did nothing, and so it passed with that size put back. It now uses nine figures before the cents, and 4.10.0 fails it, 5/8.

### The text sizes

The coordinator's reading was confirmed before anything was corrected: the new test failed on exactly these three classes, and on no other.

| Class | Now | At 100%, 320, 390 and 430 px, beside 4.10.0 |
| --- | --- | --- |
| `fit-body/4.6` | `fit-body/5` | the same size |
| `fit-body/5.2` | `fit-body/5.25` | the same size |
| `fit-nav/3.9` | `fit-nav/3.75` | the same size |

### The checks of the phases before

Run whole, phases 39 to 54, on the build of this version. What did not pass at once:

- **Checks that described the old page, and were put right**: phases 39 and 43 expected the "⋯" of an import to open a sheet, and it now opens in place, as the brief says; the check of every flow pressed "Ver prévia". Each was run again and passed.
- **Faults of the run, not of the app**: phases 53 and 54 had the rows of another check, and phase 52 was compared with 4.9.0 in the place of 4.8.0. Run again as each is meant to be, all of them passed.
- **As in the versions before**: phase 41, 36/37 on what a first screen shows ("Compromissos", half a point), and 48/54 twice on the bar of "Lançamentos", which phase 53 changed on purpose.
- **Phase 40, "leave"**, sometimes presses before the page is ready. Measured in turns in both versions: 4 of 30 runs lost in 4.10.0, 1 of 30 here. What it checks held in every run that got there.

## The page, before and after

The nine lines of `fase-54`, the review, in px:

| | 4.10.0 | 4.11.0 |
| --- | --- | --- |
| 390 × 844 | 5,723 | 1,949 |
| 1440 × 900 | 4,083 | 1,052 |

## What the pictures showed

Taken from the pushed branch, into `fase-55`, before the merge, and compared with `fase-54`: 763 pictures for 740. No state is missing, none is `NOT TAKEN`, no page error outside the pictures of a failure, nothing runs sideways, and 699 states are the same in their words, headings, height and things to press.

- **What differs outside this page**: "Novidades", by its new version; the draws of "Retrospectiva"; two ids that are made at random; two pictures on a phone where the ticked row had already gone; and "Nova nota" on a computer, which `fase-54` had taken too soon.
- **The states of this page keep their names.** `arquivo-escolhido` is now the page while it reads the file. New ones: `conferir-por-que`, `linha-aberta`, `linha-pronta-aberta` (phone), `usar-tambem`, `tudo-escolhido`, `dois-cartoes`, `sem-total`, `nada-novo`, `sem-nenhuma-categoria`, `300-linhas`, `sair-sem-salvar` and `erro-ao-gravar`. `lib/captures.mjs` was changed for them, in its folder.
- **Looked at, at both sizes**: the start, the review, a line open, everything chosen, and after "Importar". They are those of the drawing.
- **The run stopped once**, before its last round, at a deadlock of the local database while the household was made again. That round was taken after it, on the same build. One picture of "Conta e mais" was taken again: it said "não consegui contar", as the gateway of the local stack now and then answers 502. In 480 more openings of the page in each version, 4.10.0 lost two counts and this one lost one.

## Deviations

- **The category in the sheet of a line is the list of "Lançar"**, as the brief says; the drawing has pills.
- **A sheet closed with a choice changed asks "Descartar as alterações?"**, as every dialog of the app does. "Descartar" leaves the line as it was.
- **The table needs a page of 64rem.** At a window of 1,280 px or more it is there; at 1,100 px it would leave the description too narrow, so the invoice goes above the lines and the strip of the phone is used.
- **An import whose answer was lost is not simply sent again.** The database would take it twice. Trying again reads the file first; if the invoice is there from then on, the page says "Importação feita. Só não consegui contar os lançamentos."
- **"Ver por quê" is there also for a file without the total**: 4.10.0 said nothing of what stays out of such a file.
- **"Sem categoria (“…” não existe)"**, the first option of the old list, is gone. What the file says is under the name of the line, and at the top of its sheet.
- **A file of more than 300 KB is refused before it is sent**, in the same words.
- **"Análise" has one class changed**, though the brief leaves the other pages out: it is the amount said above.

## Verified, and where

- On the agent's machine: everything above, in Chrome.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone, and a real screen reader: what one is told was read from the page.
- The window of files of a phone, and a file dragged from a real folder: the checks gave the file to the page.
- Safari and Firefox.
- A real statement of the owner.

## Hosted database

Nothing applied, and nothing read.

## Weight

| | 4.10.0 | 4.11.0 |
| --- | --- | --- |
| Lines under `src/` | 44,400 | 45,360 |
| Dependencies | 18 (9 + 9) | 18 (9 + 9) |
| Test files | 81 | 83 (35 SQL, 48 TypeScript) |
| Unit tests | 501 | 516 |
| Migrations | 41 | 41 |
| CI jobs | 1 | 1 |
| "Importar fatura": JavaScript | 248.5 KB | 255.8 KB |
| "Importar fatura": reads of the database | 19 | 19 |

## Anything built that the prompt did not ask for

The reading of the file again after an import with no answer, said under "Deviations": without it, "trying again saves once" does not hold.

## Questions for the coordinator

1. With reduced motion, the dark veil behind every sheet of the app fades in 360 ms, where the rule is 150 ms at most. It does not move, and 4.10.0 has it too. One line of `globals.css` would put it right, on every page. In which phase?

## Follow-ups for the owner

On the phone, with the next statement:

1. In Finanças, "Importar fatura", choose the file: the review comes by itself, and nothing is saved yet.
2. Press "Escolher" in a line without a category, choose one, "Pronto". If the shop is there more than once, it offers to use it in the others.
3. Press a ready line to change its category; press its tick to leave it out.
4. In "Faturas importadas", the "⋯" of a row says when and by whom it was imported, and undoes it.
