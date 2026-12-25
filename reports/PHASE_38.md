# Phase 38 report

## Header

- Phase: 38 — rows, badges, notices, buttons, segments
- Version: 3.20.0 (média)
- Date: 2026-12-25
- Pull requests: one, with this file in it: "Phase 38: linhas, botões e avisos com papel definido (3.20.0)"
- Commit on `main` after the merge: not known when this was written; told to the owner in the conversation

## Left from phase 37

- Phase 37 was merged as one pull request, #584, commit `6614403` of `main`, and production was built from it in one deployment (its state was read on Vercel; the app in production was not opened).
- The question about "No iPhone" and the notes of a trip, closed by default or not, is still open. Nothing was changed there.

## Task checklist

| Task | Status | Evidence |
| --- | --- | --- |
| One row family | done | `Row` in `src/components/block.tsx`: `leads`, `control`, `done`, `pick`; 13 looks of row before, 11 after, over the same 459 rows; `<li>` written by hand in `src/app/`: 35 before, 22 after |
| A pressable row shows it, a static one does not; the row is the target | done | one chevron on 233 of 233, none on 184 of 184; the whole line answers on 233 of 233 |
| Chips and badges by job | done | `src/components/badge.tsx`: 6 px corners, 24 px high, never a pill |
| Notices by meaning | done | `src/components/notice.tsx`: `info`, `warning`, `danger`, `forecast` |
| The banner "Registros completos só até …" is a badge on the period | done | `CompleteMark` in `src/app/financas/complete-until.tsx`; it opens the choice that "Mudar" opened |
| Button set, the tonal one for what was underlined | done | `src/components/button.tsx`; no action is underlined words on 37 addresses |
| A deletion stays armed until pressed again or left (C51) | done | `src/components/confirm-button.tsx` has no timer; it tells a screen reader |
| Segments for the tabs of every area (C34) | done | `src/components/tabs.tsx`: one track with a thumb that slides |
| A form's error stands at its field (C49) | done | `src/components/problems.tsx`, `Checked` in `fields.tsx`, `src/lib/field-problems.ts` with 8 tests |
| Version, changelog, `CLAUDE.md`, `DECISIONS.md` | done | `CLAUDE.md` keeps 79 lines |
| Lint, types, `npm test`, build, pgTAP | done | clean; 416 unit tests; 1,471 pgTAP tests in 29 files |
| No SQL, no dependency | done | nothing under `supabase/`; `package.json` changed only in its version |

## The fault to guard against

Production build against the local database, two invented members. "Broken on purpose" is a copy of the app with that one thing undone.

| What was done, or seen | Result | Broken on purpose |
| --- | --- | --- |
| A row that is pressed ends in one chevron | 233/233 | 75/209 |
| A row that is not pressed has none; a second control in a row keeps 8 px clear | 184/184, 37/37 | not run |
| 24 deletions, on a phone and on a computer: a first press arms and is told to a screen reader | 48/48 | not run |
| The same, after 5 s (20 s for some): still armed | 48/48 | 0/16 with the four seconds back |
| The same: left by a press elsewhere, by Tab, by Esc (which leaves the dialog open): disarmed, and nothing sent in all this | 48/48 each | not run |
| The second press deletes: items, reminders, dates, seen in the database | 10/10 each, half by pointer and half by keyboard | not run |
| 32 forms sent with an error, at two sizes: the first wrong field has the focus and is in view | 64/64 | not run |
| The same: what is wrong is seen under the field | 64/64 | 2/22 |
| The same: a screen reader hears the field's name, that it is invalid, and why | 64/64 | 2/22 without `aria-describedby` |
| The same: the notice above the button stays; once corrected, the field is let go | 64/64 each | not run |
| Segments of every area at 320, 390 and 1280 px, and at 320 and 390 px with text at 200%: none cut, out or scrolling | 44/44 at each size | 3/44 at 320 px with 200% |
| The same: 44 px to the finger, one in use | 44/44 at each size | not run |
| The same: none moves when one is pressed | 26/26 at each size | 25/26 |
| The badge stands where the banner stood and only there; its name says what a press does; 44 px; it opens the same choice | 8/8, 4/4, 4/4, 4/4 | not run |
| Nothing that is only read looks like a pill; each badge has 24 px and 6 px corners | 37/37, 99/99 | not run |
| Tonal buttons: 44 px high, told from their ground | 69/69 each | not run |

What a screen reader hears for a field is, for example: "Valor, inválido, O valor precisa ser um número maior que zero, como 50 ou 1.234,56."; "Nota, de 1 a 5 (opcional), inválido, As notas vão de 1 a 5, com uma casa decimal."

Always:

| What was done, or seen | Result |
| --- | --- |
| Launch, edit, delete a transaction; tick a chore and undo; import a statement and undo; change several and undo, seen in the database | 90/90 |
| Every address with the keyboard alone: each control reached, named, and with its focus shown | 37/37 each |
| Nine dialogs: open with the keyboard, keep the focus, Escape leaves, focus given back; seven ask about what was typed | 9/9 each, 7/7 |
| 320, 390 and 1280 px, and 320 and 390 px with text at 200%: nothing scrolls sideways, no text cut or out of its container | 37/37 each |
| Every text on every address, as drawn, at 4.5:1 or more | 37/37 |
| Containers, figures, icon buttons (the checks of phase 37) and the answer to a press (phase 36) | pass, but for three lines that compare with a version that no longer stands beside (Deviations) |

No token of a colour changed. The new pairs, computed from the tokens: `ink` on `well` 12.5:1, `danger` on `well` 5.5:1, `danger` on `sunken` 6.4:1.

## The pictures

`fase-38`: the same 369 states at the two sizes (738 pictures), none missing, none not taken; no error of the page outside the failure pictures; nothing scrolls sideways. Against `fase-37`:

- **Words:** 93 pictures. Those of Finanças lose two words, the banner's. Three failure states gain the sentence at the field (sign-in, a wrong file, a new transaction). "Novidades" has this version. One is a paper drawn by chance from the jar; one is "Página não encontrada" on a computer, whose two pictures show the same words.
- **Headings:** the same, but for "Novidades" and the moments drawn by chance.
- **Things to press:** the same, but for "Compras" with an item bought, taken while the item was leaving.
- **Height:** "Mês" 2854 to 2806 and "Lançamentos" 2889 to 2857 on a phone; "Pendências" 1207 to 1353, as its actions are buttons with room between them; "Um lugar" 2928 to 2980.
- **Links under 40 px:** one fewer on every page of a computer ("Sair"). "Conta e mais" has eight more by this count, which measures the title and not the line: the line, 52 px, is what answers.
- **Loading:** within 200 ms, in both directions; about 9 kB more of script.

**Seen**, at both sizes: tabs are one track with a night thumb; the period has its badge under it; what opens has a chevron and what does not has none; in "Novo lançamento" with errors, each field is in red with its sentence, and the notice above "Lançar" names them.

- **Corrected on the way:** two chevrons in "Em números" and in Análise; small buttons that touched when they wrapped, in "Pendências" and others; with text at 200% on a phone of 320 px, the badge of the period went past the edge, the count covered the bell, and the words of the checklist left the card of a trip.
- **In the tools:** the state "registros-completos" presses "Registros completos até", in the place of "Mudar até que mês".

## Deviations

- **Segments have equal widths only where the words fit.** "Lançamentos" is wider than its share on a phone of 390 px; with large text the track takes more lines. Cutting the word or scrolling sideways was the alternative.
- **11 looks of row are left**, counted by height, room and alignment: with a lead, an amount, a bar or a picture they are the variants of one family. The 22 `<li>` still by hand are legends, papers, photographs, steps and the like.
- **The table of transactions on a computer has no chevron on each line**: it is a table, with its own heads.
- **Cards known by a picture (trips, cities, places) have no chevron**: they are cards and not rows.
- **"Futuro" has no badge**: it has no period control and had no banner.
- **"sem comparação" and the filters in use are still pills**, as they are pressed.
- **"E-mail ou senha incorretos." is said at the password**, as the app does not say which of the two is wrong.
- **One sentence changed**: a date that does not exist is "Confira a data: ela está incompleta ou não existe.", as the field now has to say it by itself.
- **Three comparisons of the checks of phases 36 and 37 were not made again**: they compare with 3.17.2 and 3.18.0, and only 3.19.0 stood beside this version.

## Verified, and where

- On the agent's machine: everything above, on a production build against a local database, with two invented members.
- In CI: lint, type check, unit tests and build, on the pull request, before its merge.
- On production: nothing was opened, called or saved.

## Not verified

- A real iPhone.
- A real screen reader: what it hears was read from the names, descriptions and live regions of the page.

## Hosted database

Nothing applied, and nothing called.

## Weight

- Lines of code under `src/` (TypeScript and CSS): 38,535 (38,150 before).
- Dependencies in `package.json`: 18 (9 + 9), unchanged.
- Test files: 67 (29 SQL, 38 TypeScript), one more.
- Files in `supabase/migrations`: 34, unchanged.
- CI jobs: 1.

## Anything built that the prompt did not ask for

None.

## Questions for the coordinator

1. "Mais opções" of an import and of a purchase in instalments still opens in place. Phase 39 decides what opens in a sheet; should these two be among them?

## Follow-ups for the owner

To look at on the phone:

1. Finanças, "Mês": the badge under the month; press it and see that it opens the same choice.
2. Any deletion: press "Excluir" once, wait, and press elsewhere; then press it twice.
3. "Lançar" with the fields empty: each one says what is missing.
4. The tabs of Finanças and of Nós: whether the four words are easy to hit.
